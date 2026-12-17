import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, getSettings, saveSettings, DEFAULT_SETTINGS } from '../db';
import { asyncHandler, HttpError } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { listAuditLogs, logAudit } from '../audit';
import {
  generateClassCode,
  generateSchoolCode,
  isValidCode,
  normalizeCode,
  type ClassRow,
  type SchoolRow,
} from '../schools';
import { normalizeMembers, splitMembers, type GroupRow } from '../groups';
import type { UserRow } from '../types';

export const adminSystemRouter = Router();

adminSystemRouter.use(requireAuth, requireRole('superadmin'));

adminSystemRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.json({ settings: getSettings() });
  }),
);

const settingsSchema = z.object({
  school_name: z.string().trim().min(2).max(160).optional(),
  module_title: z.string().trim().min(2).max(200).optional(),
  academic_year: z.string().trim().min(4).max(20).optional(),
  teacher_name: z.string().trim().max(160).optional(),
  allow_student_registration: z.enum(['true', 'false']).optional(),
  maintenance_mode: z.enum(['true', 'false']).optional(),
});

adminSystemRouter.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const patch = settingsSchema.parse(req.body);
    const entries = Object.entries(patch).filter(
      ([key, value]) => value !== undefined && key in DEFAULT_SETTINGS,
    ) as [string, string][];

    if (entries.length === 0) throw new HttpError(400, 'Tidak ada pengaturan yang dikirim.');

    const settings = saveSettings(Object.fromEntries(entries));
    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.update_settings',
      detail: entries.map(([key]) => key).join(', '),
    });

    res.json({ settings, message: 'Pengaturan berhasil disimpan.' });
  }),
);

adminSystemRouter.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    res.json({ logs: listAuditLogs(Number.isFinite(limit) ? limit : 50) });
  }),
);

interface ClassListRow extends ClassRow {
  school_name: string;
  teacher_name: string | null;
  student_count: number;
  group_count: number;
}

interface GroupListRow extends GroupRow {
  school_name: string;
  class_name: string;
  student_count: number;
}

function listClasses(): ClassListRow[] {
  return db
    .prepare(
      `SELECT c.*, s.name AS school_name, t.name AS teacher_name,
              (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id AND u.role = 'siswa') AS student_count,
              (SELECT COUNT(*) FROM groups g WHERE g.class_id = c.id) AS group_count
       FROM classes c
       JOIN schools s ON s.id = c.school_id
       LEFT JOIN users t ON t.id = c.teacher_id
       ORDER BY s.name, c.name`,
    )
    .all() as ClassListRow[];
}

function serializeClass(row: ClassListRow) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    schoolId: row.school_id,
    schoolName: row.school_name,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    studentCount: row.student_count,
    groupCount: row.group_count,
    createdAt: row.created_at,
  };
}

function listGroups(): GroupListRow[] {
  return db
    .prepare(
      `SELECT g.*, s.name AS school_name, c.name AS class_name,
              (SELECT COUNT(*) FROM users u
               WHERE u.role = 'siswa' AND u.class_id = g.class_id
                 AND LOWER(COALESCE(u.group_name, '')) = LOWER(g.name)) AS student_count
       FROM groups g
       JOIN schools s ON s.id = g.school_id
       JOIN classes c ON c.id = g.class_id
       ORDER BY s.name, c.name, g.name`,
    )
    .all() as GroupListRow[];
}

function serializeGroup(row: GroupListRow) {
  const members = splitMembers(row.members);
  return {
    id: row.id,
    name: row.name,
    members,
    memberCount: members.length,
    studentCount: row.student_count,
    classId: row.class_id,
    className: row.class_name,
    schoolId: row.school_id,
    schoolName: row.school_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getSchoolOrThrow(schoolId: string): SchoolRow {
  const school = db.prepare('SELECT * FROM schools WHERE id = ?').get(schoolId) as
    | SchoolRow
    | undefined;
  if (!school) throw new HttpError(422, 'Sekolah tidak ditemukan.');
  return school;
}

function getClassOrThrow(classId: string): ClassRow {
  const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(classId) as
    | ClassRow
    | undefined;
  if (!cls) throw new HttpError(422, 'Kelas tidak ditemukan.');
  return cls;
}

function validateTeacherForSchool(teacherId: string, schoolId: string): void {
  const teacher = db
    .prepare('SELECT id, role, school_id FROM users WHERE id = ?')
    .get(teacherId) as { id: string; role: string; school_id: string | null } | undefined;
  if (!teacher || teacher.role !== 'guru') {
    throw new HttpError(422, 'Guru pengampu tidak ditemukan.');
  }
  if (teacher.school_id && teacher.school_id !== schoolId) {
    throw new HttpError(422, 'Guru pengampu tidak berasal dari sekolah yang dipilih.');
  }
}

adminSystemRouter.get(
  '/classes',
  asyncHandler(async (_req, res) => {
    res.json({ classes: listClasses().map(serializeClass) });
  }),
);

const createClassSchema = z.object({
  schoolId: z.string().trim().min(1, 'Sekolah wajib dipilih.'),
  name: z.string().trim().min(2, 'Nama kelas minimal 2 karakter.').max(60),
  code: z.string().trim().max(24).optional().default(''),
  teacherId: z.string().trim().max(80).optional().default(''),
});

adminSystemRouter.post(
  '/classes',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = createClassSchema.parse(req.body);
    getSchoolOrThrow(payload.schoolId);

    const duplicate = db
      .prepare('SELECT id FROM classes WHERE school_id = ? AND LOWER(name) = LOWER(?)')
      .get(payload.schoolId, payload.name) as { id: string } | undefined;
    if (duplicate) {
      throw new HttpError(409, 'Kelas dengan nama tersebut sudah ada di sekolah ini.');
    }

    let code: string;
    if (payload.code) {
      code = normalizeCode(payload.code);
      if (!isValidCode(code)) {
        throw new HttpError(
          400,
          'Kode kelas hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).',
        );
      }
      if (db.prepare('SELECT 1 FROM classes WHERE code = ?').get(code)) {
        throw new HttpError(409, 'Kode kelas sudah dipakai kelas lain.');
      }
    } else {
      code = generateClassCode();
    }

    if (payload.teacherId) validateTeacherForSchool(payload.teacherId, payload.schoolId);

    const id = randomUUID();
    db.prepare(
      `INSERT INTO classes (id, school_id, name, code, teacher_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      payload.schoolId,
      payload.name,
      code,
      payload.teacherId || null,
      new Date().toISOString(),
    );

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.create_class',
      target: payload.name,
      detail: `Kode kelas: ${code}`,
    });

    const created = listClasses().find((row) => row.id === id) as ClassListRow;
    res.status(201).json({ class: serializeClass(created) });
  }),
);

const updateClassSchema = z.object({
  schoolId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(60).optional(),
  code: z.string().trim().max(24).optional(),
  teacherId: z.string().trim().max(80).optional(),
});

adminSystemRouter.patch(
  '/classes/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = updateClassSchema.parse(req.body);
    const target = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id) as
      | ClassRow
      | undefined;
    if (!target) throw new HttpError(404, 'Kelas tidak ditemukan.');

    const nextSchoolId = payload.schoolId ?? target.school_id;
    if (payload.schoolId !== undefined) getSchoolOrThrow(payload.schoolId);
    const nextName = payload.name ?? target.name;

    if (payload.name !== undefined || nextSchoolId !== target.school_id) {
      const duplicate = db
        .prepare(
          'SELECT id FROM classes WHERE school_id = ? AND LOWER(name) = LOWER(?) AND id <> ?',
        )
        .get(nextSchoolId, nextName, target.id) as { id: string } | undefined;
      if (duplicate) throw new HttpError(409, 'Nama kelas sudah dipakai di sekolah tersebut.');
    }

    const changes: Record<string, unknown> = {};
    if (payload.name !== undefined) changes.name = payload.name;
    if (payload.schoolId !== undefined) changes.school_id = payload.schoolId;
    if (payload.code !== undefined) {
      const code = normalizeCode(payload.code);
      if (!isValidCode(code)) {
        throw new HttpError(
          400,
          'Kode kelas hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).',
        );
      }
      const duplicateCode = db
        .prepare('SELECT 1 FROM classes WHERE code = ? AND id <> ?')
        .get(code, target.id);
      if (duplicateCode) throw new HttpError(409, 'Kode kelas sudah dipakai kelas lain.');
      changes.code = code;
    }
    if (payload.teacherId !== undefined) {
      if (payload.teacherId) {
        validateTeacherForSchool(payload.teacherId, nextSchoolId);
        changes.teacher_id = payload.teacherId;
      } else {
        changes.teacher_id = null;
      }
    } else if (nextSchoolId !== target.school_id && target.teacher_id) {
      const teacher = db
        .prepare('SELECT school_id FROM users WHERE id = ?')
        .get(target.teacher_id) as { school_id: string | null } | undefined;
      if (teacher?.school_id && teacher.school_id !== nextSchoolId) {
        changes.teacher_id = null;
      }
    }

    const entries = Object.entries(changes);
    if (entries.length === 0) throw new HttpError(400, 'Tidak ada perubahan yang dikirim.');

    db.prepare(
      `UPDATE classes SET ${entries.map(([key]) => `${key} = ?`).join(', ')} WHERE id = ?`,
    ).run(...entries.map(([, value]) => value), target.id);

    if (payload.name !== undefined) {
      db.prepare('UPDATE users SET class_name = ? WHERE class_id = ?').run(
        payload.name,
        target.id,
      );
    }
    if (payload.schoolId !== undefined && payload.schoolId !== target.school_id) {
      db.prepare("UPDATE users SET school_id = ? WHERE class_id = ?").run(
        payload.schoolId,
        target.id,
      );
      db.prepare('UPDATE groups SET school_id = ? WHERE class_id = ?').run(
        payload.schoolId,
        target.id,
      );
    }

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.update_class',
      target: target.name,
      detail: entries.map(([key]) => key).join(', '),
    });

    const updated = listClasses().find((row) => row.id === target.id) as ClassListRow;
    res.json({ class: serializeClass(updated) });
  }),
);

adminSystemRouter.delete(
  '/classes/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const target = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id) as
      | ClassRow
      | undefined;
    if (!target) throw new HttpError(404, 'Kelas tidak ditemukan.');

    const students = db
      .prepare("SELECT COUNT(*) AS total FROM users WHERE class_id = ? AND role = 'siswa'")
      .get(target.id) as { total: number };
    if (students.total > 0) {
      throw new HttpError(
        400,
        'Kelas masih memiliki siswa sehingga tidak dapat dihapus. Pindahkan siswa terlebih dahulu.',
      );
    }

    db.prepare('DELETE FROM groups WHERE class_id = ?').run(target.id);
    db.prepare('DELETE FROM classes WHERE id = ?').run(target.id);

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.delete_class',
      target: target.name,
      detail: `Kode kelas: ${target.code}`,
    });
    res.json({ message: 'Kelas berhasil dihapus.' });
  }),
);

adminSystemRouter.get(
  '/groups',
  asyncHandler(async (_req, res) => {
    res.json({ groups: listGroups().map(serializeGroup) });
  }),
);

const createGroupSchema = z.object({
  classId: z.string().trim().min(1, 'Kelas wajib dipilih.'),
  name: z.string().trim().min(2, 'Nama kelompok minimal 2 karakter.').max(120),
  members: z.string().trim().max(1000).optional().default(''),
});

adminSystemRouter.post(
  '/groups',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = createGroupSchema.parse(req.body);
    const cls = getClassOrThrow(payload.classId);

    const duplicate = db
      .prepare('SELECT id FROM groups WHERE class_id = ? AND LOWER(name) = LOWER(?)')
      .get(cls.id, payload.name) as { id: string } | undefined;
    if (duplicate) {
      throw new HttpError(409, 'Kelompok dengan nama tersebut sudah ada di kelas ini.');
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO groups (id, school_id, class_id, name, members, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, cls.school_id, cls.id, payload.name, normalizeMembers(payload.members), now, now);

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.create_group',
      target: payload.name,
      detail: `Kelas: ${cls.name}`,
    });

    const created = listGroups().find((row) => row.id === id) as GroupListRow;
    res.status(201).json({ group: serializeGroup(created) });
  }),
);

const updateGroupSchema = z.object({
  classId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  members: z.string().trim().max(1000).optional(),
});

adminSystemRouter.patch(
  '/groups/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = updateGroupSchema.parse(req.body);
    const target = db.prepare('SELECT * FROM groups WHERE id = ?').get(req.params.id) as
      | GroupRow
      | undefined;
    if (!target) throw new HttpError(404, 'Kelompok tidak ditemukan.');

    const nextClassId = payload.classId ?? target.class_id;
    let nextSchoolId = target.school_id;
    if (payload.classId !== undefined && payload.classId !== target.class_id) {
      const linked = db
        .prepare(
          `SELECT COUNT(*) AS total FROM users
           WHERE role = 'siswa' AND class_id = ? AND LOWER(COALESCE(group_name, '')) = LOWER(?)`,
        )
        .get(target.class_id, target.name) as { total: number };
      if (linked.total > 0) {
        throw new HttpError(
          400,
          'Kelompok masih memiliki siswa. Pindahkan siswa terlebih dahulu sebelum memindahkan kelompok.',
        );
      }
      const cls = getClassOrThrow(payload.classId);
      nextSchoolId = cls.school_id;
    }

    const nextName = payload.name ?? target.name;
    if (payload.name !== undefined || nextClassId !== target.class_id) {
      const duplicate = db
        .prepare(
          'SELECT id FROM groups WHERE class_id = ? AND LOWER(name) = LOWER(?) AND id <> ?',
        )
        .get(nextClassId, nextName, target.id) as { id: string } | undefined;
      if (duplicate) throw new HttpError(409, 'Nama kelompok sudah dipakai di kelas tersebut.');
    }

    const nextMembers =
      payload.members !== undefined ? normalizeMembers(payload.members) : target.members;
    const now = new Date().toISOString();
    const changes: Record<string, unknown> = {};
    if (payload.name !== undefined) changes.name = payload.name;
    if (payload.classId !== undefined && payload.classId !== target.class_id) {
      changes.class_id = payload.classId;
      changes.school_id = nextSchoolId;
    }
    if (nextMembers !== target.members) changes.members = nextMembers;
    if (Object.keys(changes).length === 0) {
      throw new HttpError(400, 'Tidak ada perubahan yang dikirim.');
    }
    changes.updated_at = now;

    const entries = Object.entries(changes);
    db.prepare(
      `UPDATE groups SET ${entries.map(([key]) => `${key} = ?`).join(', ')} WHERE id = ?`,
    ).run(...entries.map(([, value]) => value), target.id);

    if (payload.name !== undefined && payload.name !== target.name) {
      db.prepare(
        `UPDATE users SET group_name = ?
         WHERE role = 'siswa' AND class_id = ? AND LOWER(COALESCE(group_name, '')) = LOWER(?)`,
      ).run(payload.name, target.class_id, target.name);
    }
    if (nextMembers !== target.members) {
      db.prepare(
        `UPDATE users SET group_members = ?
         WHERE role = 'siswa' AND class_id = ? AND LOWER(COALESCE(group_name, '')) = LOWER(?)`,
      ).run(nextMembers, nextClassId, nextName);
    }

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.update_group',
      target: target.name,
      detail: entries.map(([key]) => key).join(', '),
    });

    const updated = listGroups().find((row) => row.id === target.id) as GroupListRow;
    res.json({ group: serializeGroup(updated) });
  }),
);

adminSystemRouter.delete(
  '/groups/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const target = db.prepare('SELECT * FROM groups WHERE id = ?').get(req.params.id) as
      | GroupRow
      | undefined;
    if (!target) throw new HttpError(404, 'Kelompok tidak ditemukan.');

    db.prepare(
      `UPDATE users SET group_name = NULL, group_members = NULL
       WHERE role = 'siswa' AND class_id = ? AND LOWER(COALESCE(group_name, '')) = LOWER(?)`,
    ).run(target.class_id, target.name);
    db.prepare('DELETE FROM groups WHERE id = ?').run(target.id);

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.delete_group',
      target: target.name,
      detail: `Kelas ID: ${target.class_id}`,
    });
    res.json({ message: 'Kelompok berhasil dihapus.' });
  }),
);

interface SchoolListRow extends SchoolRow {
  class_count: number;
  teacher_count: number;
  student_count: number;
}

function listSchools() {
  return db
    .prepare(
      `SELECT s.*,
              (SELECT COUNT(*) FROM classes c WHERE c.school_id = s.id) AS class_count,
              (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id AND u.role = 'guru') AS teacher_count,
              (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id AND u.role = 'siswa') AS student_count
       FROM schools s
       ORDER BY s.created_at, s.name`,
    )
    .all() as SchoolListRow[];
}

function serializeSchool(row: SchoolListRow) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    classCount: row.class_count,
    teacherCount: row.teacher_count,
    studentCount: row.student_count,
  };
}

adminSystemRouter.get(
  '/schools',
  asyncHandler(async (_req, res) => {
    res.json({ schools: listSchools().map(serializeSchool) });
  }),
);

const createSchoolSchema = z.object({
  name: z.string().trim().min(2, 'Nama sekolah minimal 2 karakter.').max(160),
  code: z.string().trim().max(24).optional().default(''),
});

adminSystemRouter.post(
  '/schools',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = createSchoolSchema.parse(req.body);

    const existingName = db
      .prepare('SELECT id FROM schools WHERE LOWER(name) = LOWER(?)')
      .get(payload.name) as { id: string } | undefined;
    if (existingName) {
      throw new HttpError(409, 'Sekolah dengan nama tersebut sudah terdaftar.');
    }

    let code: string;
    if (payload.code) {
      code = normalizeCode(payload.code);
      if (!isValidCode(code)) {
        throw new HttpError(400, 'Kode sekolah hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).');
      }
      if (db.prepare('SELECT 1 FROM schools WHERE code = ?').get(code)) {
        throw new HttpError(409, 'Kode sekolah sudah dipakai sekolah lain.');
      }
    } else {
      code = generateSchoolCode();
    }

    const id = randomUUID();
    db.prepare(
      'INSERT INTO schools (id, name, code, is_active, created_at) VALUES (?, ?, ?, 1, ?)',
    ).run(id, payload.name, code, new Date().toISOString());

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.create_school',
      target: payload.name,
      detail: `Kode sekolah: ${code}`,
    });

    const created = listSchools().find((row) => row.id === id) as SchoolListRow;
    res.status(201).json({ school: serializeSchool(created) });
  }),
);

const updateSchoolSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  code: z.string().trim().max(24).optional(),
  isActive: z.boolean().optional(),
});

adminSystemRouter.patch(
  '/schools/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = updateSchoolSchema.parse(req.body);
    const target = db.prepare('SELECT * FROM schools WHERE id = ?').get(req.params.id) as
      | SchoolRow
      | undefined;
    if (!target) throw new HttpError(404, 'Sekolah tidak ditemukan.');

    const changes: Record<string, unknown> = {};
    if (payload.name !== undefined) {
      const duplicate = db
        .prepare('SELECT id FROM schools WHERE LOWER(name) = LOWER(?) AND id <> ?')
        .get(payload.name, target.id) as { id: string } | undefined;
      if (duplicate) throw new HttpError(409, 'Nama sekolah sudah dipakai.');
      changes.name = payload.name;
    }
    if (payload.code !== undefined) {
      const code = normalizeCode(payload.code);
      if (!isValidCode(code)) {
        throw new HttpError(400, 'Kode sekolah hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).');
      }
      const duplicate = db
        .prepare('SELECT id FROM schools WHERE code = ? AND id <> ?')
        .get(code, target.id) as { id: string } | undefined;
      if (duplicate) throw new HttpError(409, 'Kode sekolah sudah dipakai sekolah lain.');
      changes.code = code;
    }
    if (payload.isActive !== undefined) changes.is_active = payload.isActive ? 1 : 0;

    const entries = Object.entries(changes);
    if (entries.length === 0) throw new HttpError(400, 'Tidak ada perubahan yang dikirim.');

    db.prepare(
      `UPDATE schools SET ${entries.map(([key]) => `${key} = ?`).join(', ')} WHERE id = ?`,
    ).run(...entries.map(([, value]) => value), target.id);

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.update_school',
      target: target.name,
      detail: entries.map(([key]) => key).join(', '),
    });

    const updated = listSchools().find((row) => row.id === target.id) as SchoolListRow;
    res.json({ school: serializeSchool(updated) });
  }),
);

adminSystemRouter.delete(
  '/schools/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const target = db.prepare('SELECT * FROM schools WHERE id = ?').get(req.params.id) as
      | SchoolRow
      | undefined;
    if (!target) throw new HttpError(404, 'Sekolah tidak ditemukan.');

    const members = db
      .prepare('SELECT COUNT(*) AS total FROM users WHERE school_id = ?')
      .get(target.id) as { total: number };
    const classes = db
      .prepare('SELECT COUNT(*) AS total FROM classes WHERE school_id = ?')
      .get(target.id) as { total: number };
    if (members.total > 0 || classes.total > 0) {
      throw new HttpError(
        400,
        'Sekolah masih memiliki guru, siswa, atau kelas. Pindahkan/hapus data terkait terlebih dahulu.',
      );
    }

    db.prepare('DELETE FROM schools WHERE id = ?').run(target.id);
    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.delete_school',
      target: target.name,
      detail: `Kode sekolah: ${target.code}`,
    });
    res.json({ message: 'Sekolah berhasil dihapus.' });
  }),
);
