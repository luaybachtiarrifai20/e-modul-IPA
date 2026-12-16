import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler } from '../http';
import { requireAuth } from '../middleware/auth';
import type { UserRow } from '../types';

/**
 * Direktori kelas & kelompok untuk tahap identitas siswa.
 *
 * Siswa hanya dapat melihat siswa & kelompok dari sekolah dan kelasnya sendiri.
 * Guru melihat sekolahnya, super admin melihat semuanya.
 */
export const directoryRouter = Router();

directoryRouter.use(requireAuth);

interface DirectoryRow {
  id: string;
  name: string;
  school_id: string | null;
  class_id: string | null;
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
    const user = req.user as UserRow;
    const { className } = querySchema.parse(req.query);

    let rows: DirectoryRow[] = [];
    if (user.role === 'siswa') {
      if (!user.school_id || !user.class_id) {
        res.json({
          className: user.class_name,
          students: [],
          groups: [],
          classes: user.class_name ? [user.class_name] : [],
        });
        return;
      }
      rows = db
        .prepare(
          `SELECT id, name, school_id, class_id, class_name, group_name, group_members
           FROM users
           WHERE role = 'siswa' AND approval_status = 'approved' AND is_active = 1
             AND school_id = ? AND class_id = ?
           ORDER BY name`,
        )
        .all(user.school_id, user.class_id) as DirectoryRow[];
    } else {
      const conditions = [
        "role = 'siswa'",
        "approval_status = 'approved'",
        'is_active = 1',
      ];
      const params: unknown[] = [];
      if (user.role === 'guru') {
        conditions.push('school_id = ?');
        params.push(user.school_id ?? '');
      }
      if (className) {
        conditions.push('class_name = ?');
        params.push(className);
      }
      rows = db
        .prepare(
          `SELECT id, name, school_id, class_id, class_name, group_name, group_members
           FROM users
           WHERE ${conditions.join(' AND ')}
           ORDER BY class_name, name`,
        )
        .all(...params) as DirectoryRow[];
    }

    const scoped = rows;

    const students = scoped.map((row) => ({
      id: row.id,
      name: row.name,
      className: row.class_name,
      groupName: row.group_name,
    }));

    // Kumpulkan kelompok unik per kelas & sekolah, lalu lengkapi anggotanya dari
    // `group_members` (bisa memuat nama siswa yang belum punya akun).
    const groups = new Map<
      string,
      { name: string; className: string | null; members: string[] }
    >();

    for (const row of scoped) {
      const groupName = (row.group_name ?? '').trim();
      if (!groupName) continue;
      const key = `${row.school_id ?? ''}::${row.class_id ?? row.class_name ?? ''}::${groupName.toLowerCase()}`;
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

    const classes = [
      ...new Set(scoped.map((row) => row.class_name).filter(Boolean) as string[]),
    ];

    res.json({
      className: user.role === 'siswa' ? user.class_name : className || null,
      students,
      groups: groupList,
      classes,
    });
  }),
);
