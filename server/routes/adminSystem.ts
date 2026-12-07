import { Router } from 'express';
import { z } from 'zod';
import { db, getSettings, saveSettings, DEFAULT_SETTINGS } from '../db';
import { asyncHandler, HttpError } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { listAuditLogs, logAudit } from '../audit';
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
