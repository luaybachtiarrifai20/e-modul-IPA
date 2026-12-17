import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS schools (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  code       TEXT NOT NULL UNIQUE,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classes (
  id         TEXT PRIMARY KEY,
  school_id  TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  code       TEXT NOT NULL UNIQUE,
  teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  UNIQUE (school_id, name)
);

CREATE TABLE IF NOT EXISTS groups (
  id         TEXT PRIMARY KEY,
  school_id  TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id   TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  members    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (class_id, name)
);

CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  name            TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('siswa','guru','superadmin')),
  school_id       TEXT,
  class_id        TEXT,
  class_name      TEXT,
  group_name      TEXT,
  group_members   TEXT,
  is_active       INTEGER NOT NULL DEFAULT 1,
  approval_status TEXT NOT NULL DEFAULT 'approved',
  created_at      TEXT NOT NULL,
  last_login_at   TEXT
);

CREATE TABLE IF NOT EXISTS module_states (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grades (
  student_id       TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  lkpd             INTEGER NOT NULL DEFAULT 0,
  eksperimen       INTEGER NOT NULL DEFAULT 0,
  produk           INTEGER NOT NULL DEFAULT 0,
  presentasi       INTEGER NOT NULL DEFAULT 0,
  appreciation_note TEXT NOT NULL DEFAULT '',
  guidance          TEXT NOT NULL DEFAULT '',
  updated_at        TEXT NOT NULL,
  updated_by        TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          TEXT PRIMARY KEY,
  actor_id    TEXT,
  actor_email TEXT,
  action      TEXT NOT NULL,
  target      TEXT,
  detail      TEXT,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);
CREATE INDEX IF NOT EXISTS idx_groups_school ON groups(school_id);
CREATE INDEX IF NOT EXISTS idx_groups_class ON groups(class_id);
`;

export function initSchema(): void {
  db.exec(SCHEMA);

  // Migrasi ringan: database lama belum memiliki kolom-kolom baru.
  const columns = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  const hasColumn = (name: string) => columns.some((column) => column.name === name);
  if (!hasColumn('approval_status')) {
    db.exec(
      "ALTER TABLE users ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved'",
    );
  }
  if (!hasColumn('school_id')) {
    db.exec('ALTER TABLE users ADD COLUMN school_id TEXT');
  }
  if (!hasColumn('class_id')) {
    db.exec('ALTER TABLE users ADD COLUMN class_id TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_approval ON users(approval_status)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_class ON users(class_id)');
}

export const DEFAULT_SETTINGS: Record<string, string> = {
  school_name: 'SMP Negeri 1 Hijau Lestari',
  module_title: 'E-Modul IPA Berbasis ESD - Pengelolaan Sampah',
  academic_year: '2025/2026',
  teacher_name: 'Ibu Sari Wulandari, S.Pd.',
  allow_student_registration: 'false',
  maintenance_mode: 'false',
};

export function getSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as {
    key: string;
    value: string;
  }[];
  const result: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) result[row.key] = row.value;
  return result;
}

export function saveSettings(patch: Record<string, string>): Record<string, string> {
  const stmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  const insertMany = db.transaction((entries: [string, string][]) => {
    for (const [key, value] of entries) stmt.run(key, value);
  });
  insertMany(Object.entries(patch));
  return getSettings();
}
