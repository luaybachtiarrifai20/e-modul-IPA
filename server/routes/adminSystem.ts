import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, getSettings, saveSettings, DEFAULT_SETTINGS } from '../db';
import { asyncHandler, HttpError } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { listAuditLogs, logAudit } from '../audit';
import {
  generateSchoolCode,
  isValidCode,
  normalizeCode,
  type SchoolRow,
} from '../schools';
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

adminSystemRouter.get(
  '/classes',
  asyncHandler(async (_req, res) => {
    const rows = db
      .prepare(
        "SELECT class_name AS className, COUNT(*) AS total FROM users WHERE role = 'siswa' AND class_name IS NOT NULL AND class_name <> '' GROUP BY class_name ORDER BY class_name",
      )
      .all() as { className: string; total: number }[];
    res.json({ classes: rows });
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
