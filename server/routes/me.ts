import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { logAudit } from '../audit';
import { ensureGroup, normalizeMembers } from '../groups';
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
 * Kelas & sekolah siswa mengikuti akun (hasil pendaftaran dengan kode kelas),
 * sehingga `className` dari klien diabaikan agar scoping kelas tidak bisa
 * dimanipulasi.
 */
meRouter.put(
  '/profile',
  requireRole('siswa'),
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const payload = profileSchema.parse(req.body);
    const groupName = payload.groupName.trim();
    let groupMembers = normalizeMembers(payload.groupMembers);

    if (groupName && groupMembers.length === 0) groupMembers = user.name;
    if (groupName && !groupMembers.toLowerCase().includes(user.name.toLowerCase())) {
      groupMembers = normalizeMembers([user.name, groupMembers]);
    }

    db.prepare('UPDATE users SET group_name = ?, group_members = ? WHERE id = ?').run(
      groupName || null,
      groupMembers || null,
      user.id,
    );

    if (groupName && user.school_id && user.class_id) {
      ensureGroup(user.school_id, user.class_id, groupName, groupMembers);
    }

    logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'siswa.update_profile',
      target: groupName || null,
      detail: `Kelas ${user.class_name || '-'} · ${groupMembers || 'tanpa anggota'}`,
    });

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRow;
    res.json({ user: toPublicUser(updated), message: 'Identitas kelompok tersimpan.' });
  }),
);
