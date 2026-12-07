import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler } from '../http';
import { requireAuth } from '../middleware/auth';

/**
 * Direktori kelas & kelompok untuk tahap identitas siswa.
 *
 * Siswa dapat memilih kelompok yang sudah ada (anggota terisi otomatis) atau
 * membuat kelompok baru. Data bersumber dari tabel `users` yang juga dipakai
 * dasbor guru, sehingga kelompok yang baru dibuat langsung terlihat semua pihak.
 */
export const directoryRouter = Router();

directoryRouter.use(requireAuth);

interface DirectoryRow {
  id: string;
  name: string;
  class_name: string | null;
  group_name: string | null;
  group_members: string | null;
}

const querySchema = z.object({
  className: z.string().trim().max(40).optional(),
});

function splitMembers(value: string | null): string[] {
  return (value ?? '')
    .split(',')
    .map((member) => member.trim())
    .filter(Boolean);
}

directoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { className } = querySchema.parse(req.query);

    const rows = db
      .prepare(
        `SELECT id, name, class_name, group_name, group_members
         FROM users
         WHERE role = 'siswa' AND approval_status = 'approved' AND is_active = 1
         ORDER BY class_name, name`,
      )
      .all() as DirectoryRow[];

    const scoped = className
      ? rows.filter((row) => (row.class_name ?? '') === className)
      : rows;

    const students = scoped.map((row) => ({
      id: row.id,
      name: row.name,
      className: row.class_name,
      groupName: row.group_name,
    }));

    // Kumpulkan kelompok unik per kelas, lalu lengkapi anggotanya dari
    // `group_members` (bisa memuat nama siswa yang belum punya akun).
    const groups = new Map<
      string,
      { name: string; className: string | null; members: string[] }
    >();

    for (const row of scoped) {
      const groupName = (row.group_name ?? '').trim();
      if (!groupName) continue;
      const key = `${row.class_name ?? ''}::${groupName.toLowerCase()}`;
      if (!groups.has(key)) {
        groups.set(key, { name: groupName, className: row.class_name, members: [] });
      }
      const group = groups.get(key);
      if (!group) continue;

      for (const member of [row.name, ...splitMembers(row.group_members)]) {
        if (member && !group.members.includes(member)) group.members.push(member);
      }
    }

    const groupList = [...groups.entries()]
      .map(([key, group]) => {
        void key;
        const memberIds = students
          .filter((student) => group.members.includes(student.name))
          .map((student) => student.id);
        return {
          name: group.name,
          className: group.className,
          members: group.members,
          memberIds,
          memberCount: group.members.length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));

    const classes = [...new Set(rows.map((row) => row.class_name).filter(Boolean))] as string[];

    res.json({
      className: className ?? null,
      students,
      groups: groupList,
      classes,
    });
  }),
);
