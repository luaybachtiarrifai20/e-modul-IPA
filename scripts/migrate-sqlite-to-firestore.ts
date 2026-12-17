/**
 * Migrasi seluruh data SQLite (server/data/app.db) ke Cloud Firestore + Firebase Auth.
 *
 * Prasyarat:
 *   1. Buat project Firebase dan aktifkan Authentication (Email/Password) + Firestore.
 *   2. Unduh Service Account JSON, simpan di luar repo atau isi FIREBASE_SERVICE_ACCOUNT.
 *   3. Isi variabel VITE_FIREBASE_* pada .env untuk aplikasi frontend.
 *   4. Jalankan: npm run migrate:firestore
 *
 * Catatan password: hash bcrypt lama tidak dapat dipindahkan ke Firebase Auth, sehingga
 * akun dibuat ulang di Firebase Auth. Akun demo memakai password demo yang terdokumentasi;
 * akun lain memakai MIGRATION_DEFAULT_PASSWORD (default: Emodul#2024) dan sebaiknya direset.
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

const dbPath = process.env.DB_PATH ?? 'server/data/app.db';
const defaultPassword = process.env.MIGRATION_DEFAULT_PASSWORD ?? 'Emodul#2024';

const DEMO_PASSWORDS: Record<string, string> = {
  'superadmin@ecoschool.id': 'SuperAdmin#2024',
  'guru@ecoschool.id': 'GuruIPA#2024',
  'guru2@ecoschool.id': 'GuruIPA#2024',
  'siswa@ecoschool.id': 'Siswa#2024',
  'rafi@ecoschool.id': 'Siswa#2024',
  'sinta@ecoschool.id': 'Siswa#2024',
  'bagas@ecoschool.id': 'Siswa#2024',
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(prefix: string): string {
  let token = '';
  for (let i = 0; i < 6; i += 1) token += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return `${prefix}-${token}`;
}

function slugCode(name: string): string {
  const slug = name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'KELAS';
  return `KLS-${slug}`;
}

function isValidCode(code: string): boolean {
  return /^[A-Z0-9-]{4,24}$/.test(code);
}

function initAdmin() {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (serviceAccountPath) {
    const absolute = path.resolve(serviceAccountPath);
    const serviceAccount = JSON.parse(fs.readFileSync(absolute, 'utf8')) as Record<string, unknown>;
    initializeApp({ credential: cert(serviceAccount as Parameters<typeof cert>[0]) });
  } else {
    initializeApp();
  }
}

interface SqliteUser {
  id: string;
  email: string;
  name: string;
  role: 'siswa' | 'guru' | 'superadmin';
  school_id?: string | null;
  class_id?: string | null;
  class_name?: string | null;
  group_name?: string | null;
  group_members?: string | null;
  is_active: number;
  approval_status?: string;
  created_at: string;
  last_login_at?: string | null;
}

interface SchoolRecord {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  createdAt: string;
}

interface ClassRecord {
  id: string;
  schoolId: string;
  name: string;
  code: string;
  teacherOldId: string | null;
  createdAt: string;
}

interface GroupRecord {
  id: string;
  schoolId: string;
  classId: string;
  name: string;
  members: string;
  createdAt: string;
  updatedAt: string;
}

function normalizeMembers(input: string | null | undefined): string {
  const unique: string[] = [];
  for (const raw of (input ?? '').split(',')) {
    const member = raw.trim();
    if (member && !unique.some((item) => item.toLowerCase() === member.toLowerCase())) {
      unique.push(member);
    }
  }
  return unique.join(', ');
}

function readSqlite() {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database SQLite tidak ditemukan: ${dbPath}`);
  }
  const sqlite = new Database(dbPath);
  const tableExists = (name: string) =>
    Boolean(sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(name));
  const columnsOf = (table: string) =>
    (sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);

  const settings: Record<string, string> = {
    school_name: 'SMP Negeri 1 Hijau Lestari',
    module_title: 'E-Modul IPA Berbasis ESD - Pengelolaan Sampah',
    academic_year: '2025/2026',
    teacher_name: 'Ibu Sari Wulandari, S.Pd.',
    allow_student_registration: 'false',
    maintenance_mode: 'false',
  };
  if (tableExists('settings')) {
    const rows = sqlite.prepare('SELECT key, value FROM settings').all() as {
      key: string;
      value: string;
    }[];
    for (const row of rows) {
      if (row.key in settings) settings[row.key] = row.value;
    }
  }

  const userColumns = tableExists('users') ? columnsOf('users') : [];
  const hasColumn = (name: string) => userColumns.includes(name);
  const rawUsers = tableExists('users')
    ? (sqlite.prepare('SELECT * FROM users').all() as SqliteUser[])
    : [];

  let schools: SchoolRecord[] = [];
  if (tableExists('schools')) {
    const rows = sqlite.prepare('SELECT * FROM schools').all() as {
      id: string;
      name: string;
      code: string;
      is_active: number;
      created_at: string;
    }[];
    schools = rows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      isActive: row.is_active === 1,
      createdAt: row.created_at,
    }));
  }
  if (schools.length === 0) {
    schools.push({
      id: randomUUID(),
      name: settings.school_name || 'SMP Negeri 1 Hijau Lestari',
      code: 'SMP1-HIJAU',
      isActive: true,
      createdAt: new Date().toISOString(),
    });
  }
  const defaultSchool = schools[0];

  type ClassRecordRaw = {
    id: string;
    school_id: string;
    name: string;
    code: string;
    teacher_id: string | null;
    created_at: string;
  };
  let classes: ClassRecord[] = [];
  if (tableExists('classes')) {
    const rows = sqlite.prepare('SELECT * FROM classes').all() as ClassRecordRaw[];
    classes = rows.map((row) => ({
      id: row.id,
      schoolId: row.school_id,
      name: row.name,
      code: row.code,
      teacherOldId: row.teacher_id,
      createdAt: row.created_at,
    }));
  }

  const usedClassCodes = new Set(classes.map((item) => item.code.toUpperCase()));
  const classKey = (schoolId: string, name: string) =>
    `${schoolId}::${name.trim().toLowerCase()}`;

  const findOrCreateClass = (schoolId: string, name: string): ClassRecord => {
    const trimmed = name.trim();
    const existing = classes.find(
      (item) => classKey(item.schoolId, item.name) === classKey(schoolId, trimmed),
    );
    if (existing) return existing;
    let code = slugCode(trimmed);
    if (!isValidCode(code) || usedClassCodes.has(code)) code = randomCode('KLS');
    usedClassCodes.add(code);
    const created: ClassRecord = {
      id: randomUUID(),
      schoolId,
      name: trimmed,
      code,
      teacherOldId: null,
      createdAt: new Date().toISOString(),
    };
    classes.push(created);
    return created;
  };

  // Pastikan setiap kelas dari data siswa lama tersedia.
  for (const user of rawUsers) {
    if (user.role !== 'siswa' || !user.class_name || !user.class_name.trim()) continue;
    const schoolId =
      hasColumn('school_id') && user.school_id && schools.some((s) => s.id === user.school_id)
        ? user.school_id
        : defaultSchool.id;
    findOrCreateClass(schoolId, user.class_name);
  }

  type GroupRaw = {
    id: string;
    school_id: string;
    class_id: string;
    name: string;
    members: string;
    created_at: string;
    updated_at: string;
  };
  let groups: GroupRecord[] = [];
  if (tableExists('groups')) {
    const rows = sqlite.prepare('SELECT * FROM groups').all() as GroupRaw[];
    groups = rows
      .filter((row) => classes.some((cls) => cls.id === row.class_id))
      .map((row) => ({
        id: row.id,
        schoolId: row.school_id,
        classId: row.class_id,
        name: row.name,
        members: row.members,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
  }

  // Lengkapi kelompok dari data siswa (untuk DB lama yang belum memiliki tabel groups).
  const groupMap = new Map<string, GroupRecord>();
  for (const group of groups) {
    groupMap.set(`${group.classId}::${group.name.trim().toLowerCase()}`, group);
  }
  for (const user of rawUsers) {
    if (user.role !== 'siswa' || !user.class_name || !user.group_name?.trim()) continue;
    const schoolId =
      hasColumn('school_id') && user.school_id && schools.some((s) => s.id === user.school_id)
        ? user.school_id
        : defaultSchool.id;
    let classId = hasColumn('class_id') && user.class_id ? user.class_id : null;
    if (!classId || !classes.some((cls) => cls.id === classId)) {
      classId = findOrCreateClass(schoolId, user.class_name).id;
    }
    const key = `${classId}::${user.group_name.trim().toLowerCase()}`;
    let group = groupMap.get(key);
    if (!group) {
      const now = new Date().toISOString();
      group = {
        id: randomUUID(),
        schoolId,
        classId,
        name: user.group_name.trim(),
        members: '',
        createdAt: user.created_at ?? now,
        updatedAt: now,
      };
      groupMap.set(key, group);
      groups.push(group);
    }
    const members = new Set(
      group.members
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    );
    const names = new Set(members);
    for (const extra of normalizeMembers(user.group_members).split(',')) {
      if (extra.trim()) names.add(extra.trim());
    }
    names.add(user.name);
    group.members = normalizeMembers(Array.from(names).join(', '));
  }

  const moduleStates = tableExists('module_states')
    ? (sqlite.prepare('SELECT user_id, state_json, updated_at FROM module_states').all() as {
        user_id: string;
        state_json: string;
        updated_at: string;
      }[])
    : [];
  const grades = tableExists('grades')
    ? (sqlite.prepare('SELECT * FROM grades').all() as {
        student_id: string;
        lkpd: number;
        eksperimen: number;
        produk: number;
        presentasi: number;
        appreciation_note: string;
        guidance: string;
        updated_at: string;
        updated_by: string | null;
      }[])
    : [];
  const auditLogs = tableExists('audit_logs')
    ? (sqlite.prepare('SELECT * FROM audit_logs').all() as {
        id: string;
        actor_id: string | null;
        actor_email: string | null;
        action: string;
        target: string | null;
        detail: string | null;
        created_at: string;
      }[])
    : [];

  sqlite.close();
  return {
    settings,
    schools,
    settingsDefaultSchool: defaultSchool,
    classes,
    groups,
    users: rawUsers,
    userColumns,
    moduleStates,
    grades,
    auditLogs,
    findOrCreateClass,
  };
}

async function main(): Promise<void> {
  const dryRun = process.env.MIGRATION_DRY_RUN === '1';
  if (!dryRun) initAdmin();
  const firestore = dryRun ? null : getFirestore();
  const auth = dryRun ? null : getAuth();
  const data = readSqlite();
  const { settings, schools, classes, groups, users, userColumns, moduleStates, grades, auditLogs } =
    data;

  console.log(`Migrasi ${dbPath} -> Firestore`);
  console.log(
    `Data: ${schools.length} sekolah, ${classes.length} kelas, ${groups.length} kelompok, ${users.length} pengguna`,
  );
  if (dryRun) {
    console.log('DRY RUN: data SQLite berhasil dibaca, tidak ada data yang ditulis ke Firebase.');
    console.log(
      `Detail: ${moduleStates.length} progress, ${grades.length} nilai, ${auditLogs.length} audit log`,
    );
    return;
  }
  if (!firestore || !auth) throw new Error('Firebase Admin gagal diinisialisasi.');

  // 1) Buat/temukan akun Firebase Auth untuk setiap pengguna.
  const oldToNewUid = new Map<string, string>();
  const preparedUsers: {
    uid: string;
    oldId: string;
    email: string;
    name: string;
    role: 'siswa' | 'guru' | 'superadmin';
    schoolId: string | null;
    classId: string | null;
    className: string | null;
    groupName: string | null;
    groupMembers: string | null;
    isActive: boolean;
    approvalStatus: string;
    createdAt: string;
    lastLoginAt: string | null;
  }[] = [];

  const defaultSchool = schools[0];
  const schoolById = new Map(schools.map((s) => [s.id, s]));

  for (const user of users) {
    let uid: string;
    const password = DEMO_PASSWORDS[user.email] ?? defaultPassword;
    try {
      const existing = await auth.getUserByEmail(user.email);
      uid = existing.uid;
      await auth.updateUser(uid, {
        displayName: user.name,
        ...(user.is_active === 1 ? {} : { disabled: true }),
      });
    } catch {
      const created = await auth.createUser({
        email: user.email,
        password,
        displayName: user.name,
        disabled: user.is_active !== 1,
      });
      uid = created.uid;
      console.log(`  + Auth user dibuat: ${user.email}`);
    }
    oldToNewUid.set(user.id, uid);

    let schoolId: string | null =
      userColumns.includes('school_id') && user.school_id && schoolById.has(user.school_id)
        ? user.school_id
        : null;
    if (!schoolId && (user.role === 'siswa' || user.role === 'guru')) {
      schoolId = defaultSchool.id;
    }
    let classId: string | null =
      userColumns.includes('class_id') && user.class_id && classes.some((c) => c.id === user.class_id)
        ? user.class_id
        : null;
    let className: string | null = null;
    if (classId) {
      className = classes.find((c) => c.id === classId)?.name ?? user.class_name ?? null;
    } else if (user.role === 'siswa' && user.class_name?.trim() && schoolId) {
      const cls = data.findOrCreateClass(schoolId, user.class_name);
      classId = cls.id;
      className = cls.name;
    } else if (user.class_name) {
      className = user.class_name;
    }

    preparedUsers.push({
      uid,
      oldId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      schoolId,
      classId,
      className,
      groupName: user.role === 'siswa' ? (user.group_name?.trim() || null) : null,
      groupMembers: user.role === 'siswa' ? (normalizeMembers(user.group_members) || null) : null,
      isActive: user.is_active === 1,
      approvalStatus: user.approval_status ?? 'approved',
      createdAt: user.created_at ?? new Date().toISOString(),
      lastLoginAt: user.last_login_at ?? null,
    });
  }

  const mapOldUid = (oldId: string | null | undefined): string | null =>
    oldId && oldToNewUid.has(oldId) ? (oldToNewUid.get(oldId) as string) : null;

  // 2) Tulis pengaturan.
  await firestore.collection('settings').doc('app').set(settings, { merge: true });

  // 3) Tulis sekolah & kode sekolah.
  for (const school of schools) {
    await firestore.collection('schools').doc(school.id).set({
      name: school.name,
      code: school.code,
      isActive: school.isActive,
      createdAt: school.createdAt,
    });
    await firestore.collection('schoolCodes').doc(school.code).set({
      schoolId: school.id,
      name: school.name,
      isActive: school.isActive,
    });
  }

  // 4) Tulis kelas (& kode kelas), termasuk kelas baru hasil derivasi.
  for (const cls of classes) {
    const school = schoolById.get(cls.schoolId) ?? defaultSchool;
    const teacherId = mapOldUid(cls.teacherOldId);
    await firestore
      .collection('schools')
      .doc(school.id)
      .collection('classes')
      .doc(cls.id)
      .set({
        schoolId: school.id,
        name: cls.name,
        code: cls.code,
        teacherId,
        createdAt: cls.createdAt,
      });
    await firestore.collection('classCodes').doc(cls.code).set({
      code: cls.code,
      schoolId: school.id,
      classId: cls.id,
      name: cls.name,
      schoolName: school.name,
      schoolActive: school.isActive,
    });
  }

  // 5) Tulis kelompok.
  for (const group of groups) {
    await firestore
      .collection('schools')
      .doc(group.schoolId)
      .collection('classes')
      .doc(group.classId)
      .collection('groups')
      .doc(group.id)
      .set({
        schoolId: group.schoolId,
        classId: group.classId,
        name: group.name,
        members: group.members,
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
      });
  }

  // 6) Tulis pengguna + direktori siswa.
  for (const user of preparedUsers) {
    await firestore.collection('users').doc(user.uid).set({
      email: user.email,
      name: user.name,
      role: user.role,
      schoolId: user.schoolId,
      classId: user.classId,
      className: user.className,
      groupName: user.groupName,
      groupMembers: user.groupMembers,
      isActive: user.isActive,
      approvalStatus: user.approvalStatus,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    });
    if (user.role === 'siswa' && user.schoolId && user.classId && user.className) {
      await firestore
        .collection('schools')
        .doc(user.schoolId)
        .collection('classes')
        .doc(user.classId)
        .collection('students')
        .doc(user.uid)
        .set({
          id: user.uid,
          name: user.name,
          email: user.email,
          schoolId: user.schoolId,
          classId: user.classId,
          className: user.className,
          groupName: user.groupName,
          groupMembers: user.groupMembers,
          isActive: user.isActive,
          approvalStatus: user.approvalStatus,
          lastLoginAt: user.lastLoginAt,
        });
    }
  }

  const userByOldId = new Map(preparedUsers.map((u) => [u.oldId, u]));

  // 7) Tulis progres modul.
  for (const state of moduleStates) {
    const mapped = userByOldId.get(state.user_id);
    if (!mapped) continue;
    await firestore.collection('moduleStates').doc(mapped.uid).set({
      schoolId: mapped.schoolId,
      classId: mapped.classId,
      stateJson: state.state_json,
      updatedAt: state.updated_at,
    });
  }

  // 8) Tulis nilai rubrik.
  for (const grade of grades) {
    const mapped = userByOldId.get(grade.student_id);
    if (!mapped) continue;
    await firestore.collection('grades').doc(mapped.uid).set({
      schoolId: mapped.schoolId,
      classId: mapped.classId,
      lkpd: grade.lkpd,
      eksperimen: grade.eksperimen,
      produk: grade.produk,
      presentasi: grade.presentasi,
      appreciationNote: grade.appreciation_note ?? '',
      guidance: grade.guidance ?? '',
      updatedAt: grade.updated_at,
      updatedBy: mapOldUid(grade.updated_by),
    });
  }

  // 9) Tulis audit log.
  for (const log of auditLogs) {
    await firestore.collection('auditLogs').doc(log.id).set({
      actor_id: mapOldUid(log.actor_id) ?? log.actor_id,
      actor_email: log.actor_email,
      action: log.action,
      target: log.target,
      detail: log.detail,
      created_at: log.created_at,
    });
  }

  console.log('\nMigrasi selesai.');
  console.log(`- ${preparedUsers.length} akun Firebase Auth + dokumen users`);
  console.log(`- Password demo: lihat README; akun lain memakai password sementara: ${defaultPassword}`);
  console.log('- Akun lain sebaiknya direset password-nya (atau gunakan fitur reset email dari admin).');
}

main().catch((error) => {
  console.error('Migrasi gagal:', error);
  process.exit(1);
});
