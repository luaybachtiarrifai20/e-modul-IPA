import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler, HttpError } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { logAudit } from '../audit';
import type { UserRow } from '../types';

export const moduleStateRouter = Router();

moduleStateRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const row = db
      .prepare('SELECT state_json, updated_at FROM module_states WHERE user_id = ?')
      .get(user.id) as { state_json: string; updated_at: string } | undefined;

    if (!row) {
      res.json({ state: null, updatedAt: null });
      return;
    }

    res.json({ state: JSON.parse(row.state_json), updatedAt: row.updated_at });
  }),
);

const stateSchema = z.object({
  state: z.record(z.string(), z.unknown()),
});

moduleStateRouter.put(
  '/',
  requireAuth,
  requireRole('siswa'),
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const { state } = stateSchema.parse(req.body);
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO module_states (user_id, state_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
    ).run(user.id, JSON.stringify(state), now);

    res.json({ message: 'Progres belajar tersimpan.', updatedAt: now });
  }),
);

moduleStateRouter.delete(
  '/',
  requireAuth,
  requireRole('siswa'),
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    db.prepare('DELETE FROM module_states WHERE user_id = ?').run(user.id);
    logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'module.reset',
      target: user.email,
      detail: 'Siswa mereset progres modul',
    });
    res.json({ message: 'Progres belajar berhasil direset.' });
  }),
);

moduleStateRouter.get(
  '/:studentId',
  requireAuth,
  requireRole('guru', 'superadmin'),
  asyncHandler(async (req, res) => {
    const viewer = req.user as UserRow;
    const scopeClause =
      viewer.role === 'superadmin' ? '' : ' AND u.school_id = ?';
    const params: unknown[] = [req.params.studentId];
    if (viewer.role !== 'superadmin') params.push(viewer.school_id ?? '');

    const row = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.class_name, m.state_json, m.updated_at
         FROM users u LEFT JOIN module_states m ON m.user_id = u.id
         WHERE u.id = ? AND u.role = 'siswa'${scopeClause}`,
      )
      .get(...params) as
      | {
          id: string;
          name: string;
          email: string;
          class_name: string | null;
          state_json: string | null;
          updated_at: string | null;
        }
      | undefined;

    if (!row) throw new HttpError(404, 'Siswa tidak ditemukan.');

    res.json({
      student: {
        id: row.id,
        name: row.name,
        email: row.email,
        className: row.class_name,
      },
      state: row.state_json ? JSON.parse(row.state_json) : null,
      updatedAt: row.updated_at,
    });
  }),
);
