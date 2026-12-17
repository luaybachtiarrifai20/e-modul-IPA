import { randomUUID } from 'node:crypto';
import { db } from './db';

export interface GroupRow {
  id: string;
  school_id: string;
  class_id: string;
  name: string;
  members: string;
  created_at: string;
  updated_at: string;
}

export function splitMembers(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((member) => member.trim())
    .filter(Boolean);
}

export function normalizeMembers(input: string | string[] | null | undefined): string {
  const raw = Array.isArray(input) ? input.join(',') : input ?? '';
  const unique: string[] = [];
  for (const member of splitMembers(raw)) {
    if (!unique.some((item) => item.toLowerCase() === member.toLowerCase())) {
      unique.push(member);
    }
  }
  return unique.join(', ');
}

export function findGroupByName(classId: string, name: string): GroupRow | undefined {
  return db
    .prepare('SELECT * FROM groups WHERE class_id = ? AND LOWER(name) = LOWER(?)')
    .get(classId, name.trim()) as GroupRow | undefined;
}

/**
 * Pastikan kelompok tersimpan pada tabel `groups` untuk kelas terkait.
 * Dipakai saat siswa menyimpan identitas kelompok atau saat data kelompok
 * diubah dari konsol admin.
 */
export function ensureGroup(
  schoolId: string,
  classId: string,
  rawName: string,
  rawMembers: string | string[] | null | undefined,
): GroupRow {
  const name = rawName.trim();
  const members = normalizeMembers(rawMembers);
  const existing = findGroupByName(classId, name);
  const now = new Date().toISOString();

  if (existing) {
    if (members !== existing.members) {
      db.prepare('UPDATE groups SET members = ?, updated_at = ? WHERE id = ?').run(
        members,
        now,
        existing.id,
      );
    }
    return db.prepare('SELECT * FROM groups WHERE id = ?').get(existing.id) as GroupRow;
  }

  const id = randomUUID();
  db.prepare(
    `INSERT INTO groups (id, school_id, class_id, name, members, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, schoolId, classId, name, members, now, now);
  return db.prepare('SELECT * FROM groups WHERE id = ?').get(id) as GroupRow;
}

/**
 * Migrasi data kelompok lama: kelompok yang sebelumnya hanya tersimpan sebagai
 * `users.group_name` / `users.group_members` dipindahkan ke tabel `groups`.
 * Baris yang sudah ada tidak ditimpa agar perubahan admin tetap terjaga.
 */
export function syncGroupsFromUsers(): void {
  const rows = db
    .prepare(
      `SELECT name, school_id, class_id, group_name, group_members
       FROM users
       WHERE role = 'siswa'
         AND school_id IS NOT NULL
         AND class_id IS NOT NULL
         AND group_name IS NOT NULL AND TRIM(group_name) <> ''`,
    )
    .all() as {
    name: string;
    school_id: string;
    class_id: string;
    group_name: string;
    group_members: string | null;
  }[];

  const aggregates = new Map<
    string,
    { schoolId: string; classId: string; name: string; members: string[] }
  >();

  for (const row of rows) {
    const groupName = row.group_name.trim();
    if (!groupName) continue;
    const key = `${row.class_id}::${groupName.toLowerCase()}`;
    if (!aggregates.has(key)) {
      aggregates.set(key, {
        schoolId: row.school_id,
        classId: row.class_id,
        name: groupName,
        members: [],
      });
    }
    const aggregate = aggregates.get(key);
    if (!aggregate) continue;
    for (const member of [row.name, ...splitMembers(row.group_members)]) {
      if (member && !aggregate.members.some((item) => item.toLowerCase() === member.toLowerCase())) {
        aggregate.members.push(member);
      }
    }
  }

  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO groups (id, school_id, class_id, name, members, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(class_id, name) DO NOTHING`,
  );

  const run = db.transaction(() => {
    for (const aggregate of aggregates.values()) {
      insert.run(
        randomUUID(),
        aggregate.schoolId,
        aggregate.classId,
        aggregate.name,
        aggregate.members.join(', '),
        now,
        now,
      );
    }
  });
  run();
}
