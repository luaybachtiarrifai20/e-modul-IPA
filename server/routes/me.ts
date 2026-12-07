import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { logAudit } from '../audit';
import { toPublicUser, type GradesRow, type UserRow } from '../types';

export const meRouter = Router();

meRouter.use(requireAuth);

/**
 * Nilai rubrik + arahan bimbingan milik siswa yang sedang login.
 * Dipakai halaman modul (tahap 10) supaya rapor menampilkan nilai yang
 * benar-benar disimpan guru di server, bukan nilai contoh di perangkat.
 */
meRouter.get(
  '/grades',
  requireRole('siswa'),
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const row = db.prepare('SELECT * FROM grades WHERE student_id = ?').get(user.id) as
      | GradesRow
      | undefined;

    res.json({
      grades: {
        lkpd: row?.lkpd ?? 0,
        eksperimen: row?.eksperimen ?? 0,
        produk: row?.produk ?? 0,
        presentasi: row?.presentasi ?? 0,
      },
      appreciationNote: row?.appreciation_note ?? '',
      guidance: row?.guidance ?? '',
      updatedAt: row?.updated_at ?? null,
      graded: Boolean(row?.updated_by),
    });
  }),
);

/** Ringkasan progres belajar siswa yang sedang login. */
meRouter.get(
  '/progress',
  requireRole('siswa'),
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const row = db
      .prepare('SELECT state_json, updated_at FROM module_states WHERE user_id = ?')
      .get(user.id) as { state_json: string; updated_at: string } | undefined;

    res.json({
      state: row ? JSON.parse(row.state_json) : null,
      updatedAt: row?.updated_at ?? null,
    });
  }),
);

const profileSchema = z.object({
  className: z.string().trim().max(40).optional().default(''),
  groupName: z.string().trim().max(120).optional().default(''),
  groupMembers: z.string().trim().max(400).optional().default(''),
});

/**
 * Simpan identitas kelompok siswa yang sedang login (tahap 1).
 *
 * Data disimpan pada tabel `users` (bukan hanya state modul) supaya kelompok
 * yang dibuat siswa langsung muncul di direktori kelompok siswa lain dan pada
 * pemantauan dasbor guru.
 */
meRouter.put(
  '/profile',
  requireRole('siswa'),
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const payload = profileSchema.parse(req.body);

    db.prepare(
      'UPDATE users SET class_name = ?, group_name = ?, group_members = ? WHERE id = ?',
    ).run(
      payload.className || null,
      payload.groupName || null,
      payload.groupMembers || null,
      user.id,
    );

    logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'siswa.update_profile',
      target: payload.groupName || null,
      detail: `Kelas ${payload.className || '-'} · ${payload.groupMembers || 'tanpa anggota'}`,
    });

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRow;
    res.json({ user: toPublicUser(updated), message: 'Identitas kelompok tersimpan.' });
  }),
);
