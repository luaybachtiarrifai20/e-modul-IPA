import { randomBytes, randomUUID } from 'node:crypto';
import { db } from './db';

export interface SchoolRow {
  id: string;
  name: string;
  code: string;
  is_active: number;
  created_at: string;
}

export interface ClassRow {
  id: string;
  school_id: string;
  name: string;
  code: string;
  teacher_id: string | null;
  created_at: string;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const DEFAULT_SCHOOL_CODE = 'SMP1-HIJAU';

export function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidCode(code: string): boolean {
  return /^[A-Z0-9-]{4,24}$/.test(code);
}

function randomToken(length = 6): string {
  const bytes = randomBytes(length);
  let token = '';
  for (let index = 0; index < length; index += 1) {
    token += CODE_CHARS[bytes[index] % CODE_CHARS.length];
  }
  return token;
}

export function generateSchoolCode(): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `SCH-${randomToken(6)}`;
    const exists = db.prepare('SELECT 1 FROM schools WHERE code = ?').get(code);
    if (!exists) return code;
  }
  throw new Error('Gagal membuat kode sekolah unik.');
}

export function generateClassCode(): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `KLS-${randomToken(6)}`;
    const exists = db.prepare('SELECT 1 FROM classes WHERE code = ?').get(code);
    if (!exists) return code;
  }
  throw new Error('Gagal membuat kode kelas unik.');
}

export function ensureDefaultSchool(): SchoolRow {
  const existing = db
    .prepare('SELECT * FROM schools ORDER BY created_at, name LIMIT 1')
    .get() as SchoolRow | undefined;
  if (existing) return existing;

  const setting = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get('school_name') as { value: string } | undefined;
  const name = setting?.value?.trim() || 'SMP Negeri 1 Hijau Lestari';
  const id = randomUUID();
  let code = DEFAULT_SCHOOL_CODE;
  if (db.prepare('SELECT 1 FROM schools WHERE code = ?').get(code)) {
    code = generateSchoolCode();
  }
  db.prepare(
    'INSERT INTO schools (id, name, code, is_active, created_at) VALUES (?, ?, ?, 1, ?)',
  ).run(id, name, code, new Date().toISOString());
  return db.prepare('SELECT * FROM schools WHERE id = ?').get(id) as SchoolRow;
}

export function findOrCreateClassByName(schoolId: string, rawName: string): ClassRow {
  const name = rawName.trim();
  const existing = db
    .prepare('SELECT * FROM classes WHERE school_id = ? AND LOWER(name) = LOWER(?)')
    .get(schoolId, name) as ClassRow | undefined;
  if (existing) return existing;

  const id = randomUUID();
  const slug = name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'KELAS';
  let code = `KLS-${slug}`;
  if (!isValidCode(code) || db.prepare('SELECT 1 FROM classes WHERE code = ?').get(code)) {
    code = generateClassCode();
  }
  db.prepare(
    'INSERT INTO classes (id, school_id, name, code, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, schoolId, name, code, new Date().toISOString());
  return db.prepare('SELECT * FROM classes WHERE id = ?').get(id) as ClassRow;
}

/**
 * Menyatukan data lama (sebelum ada multi-sekolah) ke sekolah default:
 * guru/siswa tanpa sekolah mendapat sekolah default, dan siswa dengan nama
 * kelas tetapi belum memiliki `class_id` ditautkan ke kelas yang sesuai.
 */
export function syncSchoolMembership(): void {
  const school = ensureDefaultSchool();

  db.prepare(
    "UPDATE users SET school_id = ? WHERE school_id IS NULL AND role IN ('guru','siswa')",
  ).run(school.id);

  const students = db
    .prepare(
      `SELECT id, school_id, class_name FROM users
       WHERE role = 'siswa' AND class_id IS NULL
         AND class_name IS NOT NULL AND TRIM(class_name) <> ''`,
    )
    .all() as { id: string; school_id: string | null; class_name: string }[];

  for (const student of students) {
    const schoolId = student.school_id ?? school.id;
    const cls = findOrCreateClassByName(schoolId, student.class_name);
    db.prepare(
      'UPDATE users SET class_id = ?, class_name = ?, school_id = ? WHERE id = ?',
    ).run(cls.id, cls.name, schoolId, student.id);
  }
}

export function findSchoolByCode(code: string): SchoolRow | undefined {
  return db.prepare('SELECT * FROM schools WHERE code = ?').get(normalizeCode(code)) as
    | SchoolRow
    | undefined;
}

export function findClassByCode(code: string):
  | (ClassRow & { school_name: string; school_active: number })
  | undefined {
  return db
    .prepare(
      `SELECT c.*, s.name AS school_name, s.is_active AS school_active
       FROM classes c JOIN schools s ON s.id = c.school_id
       WHERE c.code = ?`,
    )
    .get(normalizeCode(code)) as
    | (ClassRow & { school_name: string; school_active: number })
    | undefined;
}
