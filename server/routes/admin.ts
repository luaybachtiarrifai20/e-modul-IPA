import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler, HttpError } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { logAudit, listAuditLogs } from '../audit';
import { hashPassword } from '../password';
import { summarizeState } from '../progress';
import { ensureDefaultSchool, findOrCreateClassByName, type ClassRow } from '../schools';
import { ensureGroup, normalizeMembers } from '../groups';
import { toPublicUser, type Role, type UserRow } from '../types';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('superadmin'));

const ROLE_VALUES: [Role, ...Role[]] = ['siswa', 'guru', 'superadmin'];

adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const counts = db
      .prepare('SELECT role, COUNT(*) AS total, SUM(is_active) AS active FROM users GROUP BY role')
      .all() as { role: Role; total: number; active: number }[];

    const byRole: Record<string, { total: number; active: number }> = {
      siswa: { total: 0, active: 0 },
      guru: { total: 0, active: 0 },
      superadmin: { total: 0, active: 0 },
    };
    for (const row of counts) {
      byRole[row.role] = { total: row.total, active: row.active ?? 0 };
    }

    const states = db.prepare('SELECT state_json FROM module_states').all() as {
      state_json: string;
    }[];
    const progresses = states.map((row) => summarizeState(row.state_json));
    const avgProgress = progresses.length
      ? Math.round(progresses.reduce((sum, item) => sum + item.percent, 0) / progresses.length)
      : 0;
    const completed = progresses.filter((item) => item.percent >= 100).length;

    const graded = db
      .prepare('SELECT COUNT(*) AS total FROM grades WHERE updated_by IS NOT NULL')
      .get() as { total: number };

    const classes = db
      .prepare("SELECT COUNT(DISTINCT class_name) AS total FROM users WHERE role = 'siswa' AND class_name IS NOT NULL")
      .get() as { total: number };

    const totalUsers = byRole.siswa.total + byRole.guru.total + byRole.superadmin.total;

    const approvals = db
      .prepare('SELECT approval_status, COUNT(*) AS total FROM users GROUP BY approval_status')
      .all() as { approval_status: string; total: number }[];
    const pendingUsers = approvals.find((row) => row.approval_status === 'pending')?.total ?? 0;
    const rejectedUsers = approvals.find((row) => row.approval_status === 'rejected')?.total ?? 0;

    res.json({
      stats: {
        totalUsers,
        siswa: byRole.siswa.total,
        guru: byRole.guru.total,
        superadmin: byRole.superadmin.total,
        activeUsers: byRole.siswa.active + byRole.guru.active + byRole.superadmin.active,
        studentsWithProgress: states.length,
        avgProgress,
        completedStudents: completed,
        gradedStudents: graded.total,
        totalClasses: classes.total,
        pendingUsers,
        rejectedUsers,
      },
      recentLogs: listAuditLogs(10),
    });
  }),
);

const listQuerySchema = z.object({
  role: z.enum(ROLE_VALUES).optional(),
  q: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  approval: z.enum(['pending', 'approved', 'rejected']).optional(),
});

adminRouter.get(
  '/users',
  asyncHandler(async (req, res) => {
    const query = listQuerySchema.parse(req.query);
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.role) {
      conditions.push('u.role = ?');
      params.push(query.role);
    }
    if (query.q) {
      conditions.push('(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.group_name) LIKE ?)');
      const like = `%${query.q.toLowerCase()}%`;
      params.push(like, like, like);
    }
    if (query.status === 'active') conditions.push('u.is_active = 1');
    if (query.status === 'inactive') conditions.push('u.is_active = 0');
    if (query.approval) {
      conditions.push('u.approval_status = ?');
      params.push(query.approval);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db
      .prepare(
        `SELECT u.*, m.state_json, g.lkpd, g.eksperimen, g.produk, g.presentasi,
                s.name AS school_name
         FROM users u
         LEFT JOIN module_states m ON m.user_id = u.id
         LEFT JOIN grades g ON g.student_id = u.id
         LEFT JOIN schools s ON s.id = u.school_id
         ${where}
         ORDER BY CASE u.approval_status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END,
                  u.role, u.name`,
      )
      .all(...params) as (UserRow & {
      state_json: string | null;
      lkpd: number | null;
      eksperimen: number | null;
      produk: number | null;
      presentasi: number | null;
      school_name: string | null;
    })[];

    const users = rows.map((row) => ({
      ...toPublicUser(row),
      schoolName: row.school_name ?? null,
      progress: summarizeState(row.state_json),
      grades:
        row.role === 'siswa'
          ? {
              lkpd: row.lkpd ?? 0,
              eksperimen: row.eksperimen ?? 0,
              produk: row.produk ?? 0,
              presentasi: row.presentasi ?? 0,
            }
          : null,
    }));

    // Jumlah akun per peran (tanpa filter) untuk tab ringkasan di UI.
    const roleCounts = db
      .prepare('SELECT role, COUNT(*) AS total FROM users GROUP BY role')
      .all() as { role: Role; total: number }[];

    const counts = { semua: 0, siswa: 0, guru: 0, superadmin: 0, pending: 0, rejected: 0 };
    for (const row of roleCounts) {
      counts[row.role] = row.total;
      counts.semua += row.total;
    }

    const approvalCounts = db
      .prepare('SELECT approval_status, COUNT(*) AS total FROM users GROUP BY approval_status')
      .all() as { approval_status: 'pending' | 'approved' | 'rejected'; total: number }[];
    for (const row of approvalCounts) {
      if (row.approval_status === 'pending') counts.pending = row.total;
      if (row.approval_status === 'rejected') counts.rejected = row.total;
    }

    res.json({ users, total: users.length, counts });
  }),
);

const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(8, 'Password minimal 8 karakter.'),
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120),
  role: z.enum(ROLE_VALUES),
  schoolId: z.string().trim().max(80).optional().default(''),
  classId: z.string().trim().max(80).optional().default(''),
  className: z.string().trim().max(40).optional().default(''),
  groupName: z.string().trim().max(120).optional().default(''),
  groupMembers: z.string().trim().max(400).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

function requireSchoolExists(schoolId: string): void {
  const school = db.prepare('SELECT id FROM schools WHERE id = ?').get(schoolId);
  if (!school) throw new HttpError(422, 'Sekolah tidak ditemukan.');
}

function resolveStudentClass(
  schoolId: string | null,
  classId: string,
  className: string,
): { schoolId: string | null; classId: string | null; className: string | null } {
  if (classId) {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(classId) as
      | ClassRow
      | undefined;
    if (!cls) throw new HttpError(422, 'Kelas tidak ditemukan.');
    if (schoolId && cls.school_id !== schoolId) {
      throw new HttpError(422, 'Kelas tidak berasal dari sekolah yang dipilih.');
    }
    return { schoolId: cls.school_id, classId: cls.id, className: cls.name };
  }
  if (className) {
    const targetSchool = schoolId || ensureDefaultSchool().id;
    requireSchoolExists(targetSchool);
    const cls = findOrCreateClassByName(targetSchool, className);
    return { schoolId: targetSchool, classId: cls.id, className: cls.name };
  }
  if (schoolId) requireSchoolExists(schoolId);
  return { schoolId, classId: null, className: null };
}

adminRouter.post(
  '/users',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = createUserSchema.parse(req.body);
    const now = new Date().toISOString();
    const id = randomUUID();
    const isStudent = payload.role === 'siswa';

    let schoolId: string | null = null;
    let classId: string | null = null;
    let className: string | null = null;
    if (isStudent) {
      const placement = resolveStudentClass(
        payload.schoolId || null,
        payload.classId,
        payload.className,
      );
      schoolId = placement.schoolId;
      classId = placement.classId;
      className = placement.className;
    } else if (payload.role === 'guru' && payload.schoolId) {
      requireSchoolExists(payload.schoolId);
      schoolId = payload.schoolId;
    }

    db.prepare(
      `INSERT INTO users (id, email, password_hash, name, role, school_id, class_id, class_name, group_name, group_members, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      payload.email,
      hashPassword(payload.password),
      payload.name,
      payload.role,
      schoolId,
      classId,
      className,
      isStudent ? payload.groupName || null : null,
      isStudent ? payload.groupMembers || null : null,
      payload.isActive ? 1 : 0,
      now,
    );

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.create_user',
      target: payload.email,
      detail: `Role: ${payload.role}`,
    });

    if (isStudent && schoolId && classId) {
      const groupName = payload.groupName.trim();
      if (groupName) {
        let members = normalizeMembers(payload.groupMembers);
        if (!members.toLowerCase().includes(payload.name.toLowerCase())) {
          members = normalizeMembers([payload.name, members]);
        }
        ensureGroup(schoolId, classId, groupName, members);
      }
    }

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
    res.status(201).json({ user: toPublicUser(created) });
  }),
);

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(ROLE_VALUES).optional(),
  schoolId: z.string().trim().max(80).optional(),
  classId: z.string().trim().max(80).optional(),
  className: z.string().trim().max(40).optional(),
  groupName: z.string().trim().max(120).optional(),
  groupMembers: z.string().trim().max(400).optional(),
  isActive: z.boolean().optional(),
  approvalStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  password: z.string().min(8, 'Password minimal 8 karakter.').optional(),
});

adminRouter.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const payload = updateUserSchema.parse(req.body);

    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | UserRow
      | undefined;
    if (!target) throw new HttpError(404, 'Pengguna tidak ditemukan.');

    const nextRole = payload.role ?? target.role;
    const willBeRejected = payload.approvalStatus === 'rejected';
    const nextActive = willBeRejected
      ? false
      : payload.approvalStatus === 'approved' && payload.isActive === undefined
        ? true
        : payload.isActive === undefined
          ? target.is_active === 1
          : payload.isActive;

    if (target.role === 'superadmin' && (nextRole !== 'superadmin' || !nextActive)) {
      ensureAnotherSuperadmin(target.id);
    }
    if (target.id === actor.id && !nextActive) {
      throw new HttpError(400, 'Anda tidak dapat menonaktifkan akun sendiri.');
    }

    const changes: Record<string, unknown> = {};
    if (payload.name !== undefined) changes.name = payload.name;
    if (payload.role !== undefined) changes.role = payload.role;

    if (nextRole === 'siswa') {
      if (payload.classId !== undefined) {
        if (payload.classId) {
          const placement = resolveStudentClass(
            payload.schoolId ?? target.school_id,
            payload.classId,
            '',
          );
          changes.school_id = placement.schoolId;
          changes.class_id = placement.classId;
          changes.class_name = placement.className;
        } else {
          changes.class_id = null;
          changes.class_name = payload.className || null;
        }
      } else if (payload.className !== undefined) {
        if (payload.className) {
          const placement = resolveStudentClass(
            payload.schoolId ?? target.school_id,
            '',
            payload.className,
          );
          changes.school_id = placement.schoolId;
          changes.class_id = placement.classId;
          changes.class_name = placement.className;
        } else {
          changes.class_id = null;
          changes.class_name = null;
        }
      } else if (payload.schoolId !== undefined) {
        if (payload.schoolId) requireSchoolExists(payload.schoolId);
        changes.school_id = payload.schoolId || null;
      }
      if (payload.groupName !== undefined) changes.group_name = payload.groupName || null;
      if (payload.groupMembers !== undefined) changes.group_members = payload.groupMembers || null;
    } else {
      // Kelas & kelompok hanya berlaku untuk siswa.
      changes.class_id = null;
      changes.class_name = null;
      changes.group_name = null;
      changes.group_members = null;
      if (nextRole === 'guru') {
        if (payload.schoolId !== undefined) {
          if (payload.schoolId) requireSchoolExists(payload.schoolId);
          changes.school_id = payload.schoolId || null;
        }
      } else {
        changes.school_id = null;
      }
    }
    if (payload.approvalStatus !== undefined) changes.approval_status = payload.approvalStatus;
    if (payload.isActive !== undefined) changes.is_active = payload.isActive ? 1 : 0;
    if (nextActive !== (target.is_active === 1)) changes.is_active = nextActive ? 1 : 0;
    if (payload.password) changes.password_hash = hashPassword(payload.password);

    const entries = Object.entries(changes);
    if (entries.length === 0) {
      throw new HttpError(400, 'Tidak ada perubahan yang dikirim.');
    }

    const fields = entries.map(([column]) => `${column} = ?`);
    const params: unknown[] = entries.map(([, value]) => value);

    params.push(target.id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.update_user',
      target: target.email,
      detail: `Field: ${fields.length} perubahan${payload.password ? ' (termasuk password)' : ''}${
        payload.approvalStatus ? ` · status ${payload.approvalStatus}` : ''
      }`,
    });

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as UserRow;
    if (
      updated.role === 'siswa' &&
      updated.school_id &&
      updated.class_id &&
      updated.group_name &&
      updated.group_name.trim()
    ) {
      const groupName = updated.group_name.trim();
      let members = normalizeMembers(updated.group_members);
      if (!members.toLowerCase().includes(updated.name.toLowerCase())) {
        members = normalizeMembers([updated.name, members]);
      }
      ensureGroup(updated.school_id, updated.class_id, groupName, members);
    }
    res.json({ user: toPublicUser(updated) });
  }),
);

adminRouter.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | UserRow
      | undefined;
    if (!target) throw new HttpError(404, 'Pengguna tidak ditemukan.');

    if (target.id === actor.id) {
      throw new HttpError(400, 'Anda tidak dapat menghapus akun sendiri.');
    }
    if (target.role === 'superadmin' && target.is_active === 1) {
      ensureAnotherSuperadmin(target.id);
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.delete_user',
      target: target.email,
      detail: `Role: ${target.role}`,
    });

    res.json({ message: 'Pengguna berhasil dihapus.' });
  }),
);

/** Terima pendaftaran: akun langsung disetujui & aktif sehingga dapat login. */
adminRouter.post(
  '/users/:id/approve',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | UserRow
      | undefined;
    if (!target) throw new HttpError(404, 'Pengguna tidak ditemukan.');

    if (target.approval_status === 'approved' && target.is_active === 1) {
      res.json({
        user: toPublicUser(target),
        message: 'Akun ini sudah disetujui dan aktif.',
      });
      return;
    }

    db.prepare("UPDATE users SET approval_status = 'approved', is_active = 1 WHERE id = ?").run(
      target.id,
    );

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.approve_user',
      target: target.email,
      detail: `${target.name} (${target.role}) disetujui`,
    });

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as UserRow;
    res.json({
      user: toPublicUser(updated),
      message: `Akun ${target.name} diterima dan sudah dapat login.`,
    });
  }),
);

const rejectSchema = z.object({
  reason: z.string().trim().max(200).optional().default(''),
});

/** Tolak pendaftaran: akun tidak dapat login, namun datanya tetap tersimpan. */
adminRouter.post(
  '/users/:id/reject',
  asyncHandler(async (req, res) => {
    const actor = req.user as UserRow;
    const { reason } = rejectSchema.parse(req.body ?? {});
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | UserRow
      | undefined;
    if (!target) throw new HttpError(404, 'Pengguna tidak ditemukan.');

    if (target.id === actor.id) {
      throw new HttpError(400, 'Anda tidak dapat menolak akun sendiri.');
    }
    if (target.role === 'superadmin') {
      throw new HttpError(400, 'Akun super admin tidak dapat ditolak.');
    }

    db.prepare("UPDATE users SET approval_status = 'rejected', is_active = 0 WHERE id = ?").run(
      target.id,
    );

    logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'admin.reject_user',
      target: target.email,
      detail: reason
        ? `${target.name} (${target.role}) ditolak — ${reason}`
        : `${target.name} (${target.role}) ditolak`,
    });

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as UserRow;
    res.json({
      user: toPublicUser(updated),
      message: `Pendaftaran ${target.name} ditolak.`,
    });
  }),
);

function ensureAnotherSuperadmin(excludedId: string): void {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'superadmin' AND is_active = 1 AND id <> ?",
    )
    .get(excludedId) as { total: number };

  if (row.total === 0) {
    throw new HttpError(400, 'Minimal harus ada satu akun super admin yang aktif.');
  }
}

