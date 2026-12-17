import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler } from '../http';
import { requireAuth } from '../middleware/auth';
import { splitMembers } from '../groups';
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

interface GroupDirectoryRow {
  id: string;
  name: string;
  school_id: string;
  class_id: string;
  class_name: string;
  members: string;
}

const querySchema = z.object({
  className: z.string().trim().max(40).optional(),
});

directoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = req.user as UserRow;
    const { className } = querySchema.parse(req.query);

    let rows: DirectoryRow[] = [];
    let groupRows: GroupDirectoryRow[] = [];
    let classNames: string[] = [];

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

      groupRows = db
        .prepare(
          `SELECT g.id, g.name, g.school_id, g.class_id, g.members, c.name AS class_name
           FROM groups g
           JOIN classes c ON c.id = g.class_id
           WHERE g.school_id = ? AND g.class_id = ?
           ORDER BY g.name`,
        )
        .all(user.school_id, user.class_id) as GroupDirectoryRow[];

      classNames = user.class_name ? [user.class_name] : [];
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

      const groupConditions: string[] = [];
      const groupParams: unknown[] = [];
      if (user.role === 'guru') {
        groupConditions.push('g.school_id = ?');
        groupParams.push(user.school_id ?? '');
      }
      if (className) {
        groupConditions.push('LOWER(c.name) = LOWER(?)');
        groupParams.push(className);
      }
      const groupWhere = groupConditions.length
        ? `WHERE ${groupConditions.join(' AND ')}`
        : '';
      groupRows = db
        .prepare(
          `SELECT g.id, g.name, g.school_id, g.class_id, g.members, c.name AS class_name
           FROM groups g
           JOIN classes c ON c.id = g.class_id
           ${groupWhere}
           ORDER BY c.name, g.name`,
        )
        .all(...groupParams) as GroupDirectoryRow[];

      const classConditions: string[] = [];
      const classParams: unknown[] = [];
      if (user.role === 'guru') {
        classConditions.push('school_id = ?');
        classParams.push(user.school_id ?? '');
      }
      const classWhere = classConditions.length ? `WHERE ${classConditions.join(' AND ')}` : '';
      const classRows = db
        .prepare(`SELECT name FROM classes ${classWhere} ORDER BY name`)
        .all(...classParams) as { name: string }[];
      classNames = classRows.map((row) => row.name);
    }

    const students = rows.map((row) => ({
      id: row.id,
      name: row.name,
      className: row.class_name,
      groupName: row.group_name,
    }));

    const studentsByClass = new Map<string, DirectoryRow[]>();
    for (const row of rows) {
      const key = row.class_id ?? row.class_name ?? '';
      const list = studentsByClass.get(key) ?? [];
      list.push(row);
      studentsByClass.set(key, list);
    }

    const groupList = groupRows
      .map((group) => {
        const classStudents = studentsByClass.get(group.class_id) ?? [];
        const members: string[] = [];
        const addMember = (name: string) => {
          if (name && !members.some((item) => item.toLowerCase() === name.toLowerCase())) {
            members.push(name);
          }
        };
        for (const member of splitMembers(group.members)) addMember(member);
        for (const student of classStudents) {
          if ((student.group_name ?? '').trim().toLowerCase() === group.name.toLowerCase()) {
            addMember(student.name);
          }
        }
        const memberIds = classStudents
          .filter((student) =>
            members.some((member) => member.toLowerCase() === student.name.toLowerCase()),
          )
          .map((student) => student.id);
        return {
          name: group.name,
          className: group.class_name,
          members,
          memberIds,
          memberCount: members.length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));

    res.json({
      className: user.role === 'siswa' ? user.class_name : className || null,
      students,
      groups: groupList,
      classes: classNames,
    });
  }),
);
