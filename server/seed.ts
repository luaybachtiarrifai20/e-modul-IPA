import { randomUUID } from 'node:crypto';
import { db, DEFAULT_SETTINGS, initSchema } from './db';
import { hashPassword } from './password';
import { logAudit } from './audit';
import {
  ensureDefaultSchool,
  findOrCreateClassByName,
  syncSchoolMembership,
} from './schools';
import { syncGroupsFromUsers } from './groups';
import type { Role } from './types';

interface SeedUser {
  email: string;
  password: string;
  name: string;
  role: Role;
  className?: string;
  groupName?: string;
  groupMembers?: string;
  progress?: { currentStep: number; maxUnlockedStep: number };
  grades?: { lkpd: number; eksperimen: number; produk: number; presentasi: number };
  /** Isi modul contoh agar panel guru (pratinjau & halaman hasil) tidak kosong. */
  content?: Record<string, unknown>;
}

const NADIA_CONTENT: Record<string, unknown> = {
  observationRows: [
    {
      id: 1,
      wasteName: 'Bungkus Makanan Ringan & Sedotan',
      category: 'Anorganik',
      quantity: '45 buah',
      location: 'Area Kantin Belakang',
      source: 'Aktivitas jajan siswa',
    },
    {
      id: 2,
      wasteName: 'Sisa Nasi, Sayur & Kulit Pisang',
      category: 'Organik',
      quantity: '2,5 kg',
      location: 'Tempat Sampah Dapur Kantin',
      source: 'Sisa pengolahan makanan',
    },
    {
      id: 3,
      wasteName: 'Baterai Jam Dinding & Spidol Bekas',
      category: 'B3',
      quantity: '3 buah',
      location: 'Gudang Kebersihan',
      source: 'Perlengkapan kelas rusak',
    },
  ],
  obsPhotoName: 'https://drive.google.com/file/d/1contoh-foto-observasi/view',
  problemStatement:
    'Bagaimana pengaruh pemilahan sampah organik, anorganik, dan B3 terhadap kecepatan penguraian sampah di lingkungan sekolah?',
  hypothesis:
    'Sampah organik (sisa sayuran) akan mengalami pelapukan dan penguraian jauh lebih cepat dalam waktu 7-14 hari, sedangkan sampah plastik bertahan berminggu-minggu.',
  experimentLogs: [
    {
      id: 1,
      day: 'Hari 3',
      organicCond: 'Mulai menghitam & berbau',
      plasticCond: 'Tidak berubah',
      notes: 'Sampah organik mulai mengalami pembusukan.',
    },
    {
      id: 2,
      day: 'Hari 7',
      organicCond: 'Melapuk sebagian (50%)',
      plasticCond: 'Tidak berubah',
      notes: 'Muncul belatung, tekstur menjadi lembek.',
    },
  ],
  expPhotoName: 'https://drive.google.com/file/d/1contoh-foto-eksperimen/view',
  analysis3RConclusion:
    'Sampah organik dapat diolah menjadi kompos cair sehingga mengurangi volume sampah hingga 60%, sedangkan anorganik layak didaur ulang menjadi produk kreatif.',
  studentProduct: {
    type: 'Produk Upcycling',
    title: 'Kompos Cair "HijauKantin" & Infografis Pemilahan Sampah 3 Warna',
    description:
      'Mengolah sisa sayuran kantin menjadi pupuk cair dan menyusun infografis pemilahan sampah untuk dipasang di area kantin sekolah.',
    fileName: 'https://drive.google.com/file/d/1contoh-karya-produk/view',
    submitted: true,
    likes: 12,
    comments: [],
  },
  quizAnswers: { 1: 2, 2: 1, 3: 0, 4: 3 },
  quizSubmitted: true,
  reflectionText:
    'Saya belajar bahwa memisahkan sampah B3 seperti baterai harus dilakukan agar tidak mencemari tanah di sekitar sekolah.',
};

const RAFI_CONTENT: Record<string, unknown> = {
  observationRows: NADIA_CONTENT.observationRows,
  obsPhotoName: 'https://drive.google.com/file/d/1contoh-foto-observasi-2/view',
  hypothesis:
    'Sampah plastik tidak terurai dalam waktu singkat, sehingga harus didaur ulang menjadi produk bernilai guna.',
  studentProduct: {
    type: 'Infografis Digital',
    title: 'Poster Digital "Sekolah Bebas Sampah Plastik"',
    description: 'Poster edukasi pemilahan sampah untuk media sosial OSIS.',
    fileName: 'https://drive.google.com/file/d/1contoh-poster-produk/view',
    submitted: true,
    likes: 8,
    comments: [],
  },
  quizAnswers: { 1: 2, 2: 1, 3: 0, 4: 2 },
  quizSubmitted: true,
  reflectionText: 'Saya jadi lebih teliti mencatat data eksperimen setiap hari.',
};

/** Akun dummy untuk demo — ditampilkan juga pada halaman login. */
export const DEMO_USERS: SeedUser[] = [
  {
    email: 'superadmin@ecoschool.id',
    password: 'SuperAdmin#2024',
    name: 'Dr. Ratna Kusuma, M.Pd.',
    role: 'superadmin',
  },
  {
    email: 'guru@ecoschool.id',
    password: 'GuruIPA#2024',
    name: 'Ibu Sari Wulandari, S.Pd.',
    role: 'guru',
  },
  {
    email: 'guru2@ecoschool.id',
    password: 'GuruIPA#2024',
    name: 'Pak Hendra Wijaya, S.Pd.',
    role: 'guru',
  },
  {
    email: 'siswa@ecoschool.id',
    password: 'Siswa#2024',
    name: 'Nadia Putri',
    role: 'siswa',
    className: 'VII-A',
    groupName: 'Kelompok 4 - Hijau Lestari',
    groupMembers: 'Nadia Putri, Rafi Ahmad, Sinta Dewi, Bagas Pratama',
    progress: { currentStep: 8, maxUnlockedStep: 9 },
    grades: { lkpd: 92, eksperimen: 90, produk: 95, presentasi: 88 },
    content: NADIA_CONTENT,
  },
  {
    email: 'rafi@ecoschool.id',
    password: 'Siswa#2024',
    name: 'Rafi Ahmad',
    role: 'siswa',
    className: 'VII-A',
    groupName: 'Kelompok 4 - Hijau Lestari',
    groupMembers: 'Nadia Putri, Rafi Ahmad, Sinta Dewi, Bagas Pratama',
    progress: { currentStep: 10, maxUnlockedStep: 10 },
    grades: { lkpd: 88, eksperimen: 85, produk: 90, presentasi: 86 },
    content: RAFI_CONTENT,
  },
  {
    email: 'sinta@ecoschool.id',
    password: 'Siswa#2024',
    name: 'Sinta Dewi',
    role: 'siswa',
    className: 'VII-A',
    groupName: 'Kelompok 1 - Eco-Warrior',
    groupMembers: 'Sinta Dewi, Alya Putri, Citra Ayu',
    progress: { currentStep: 6, maxUnlockedStep: 6 },
    grades: { lkpd: 78, eksperimen: 75, produk: 80, presentasi: 82 },
  },
  {
    email: 'bagas@ecoschool.id',
    password: 'Siswa#2024',
    name: 'Bagas Pratama',
    role: 'siswa',
    className: 'VII-B',
    groupName: 'Kelompok 2 - Kompos Mandiri',
    groupMembers: 'Bagas Pratama, Dimas Saputra, Eka Lestari',
    progress: { currentStep: 4, maxUnlockedStep: 5 },
    grades: { lkpd: 70, eksperimen: 68, produk: 72, presentasi: 74 },
  },
];

const DEFAULT_APPRECIATION =
  'Menunjukkan keterampilan proses sains yang baik dari tahap observasi hingga analisis 3R. Produk yang dihasilkan aplikatif dan berdampak bagi lingkungan sekolah!';

const DEFAULT_GUIDANCE =
  'Pastikan data observasi dipisahkan berdasarkan kategori Organik, Anorganik, dan B3 agar penanganannya tepat. Lanjutkan ke tahap eksperimen dengan teliti.';

export function seedDatabase(): void {
  initSchema();

  const now = new Date().toISOString();
  const defaultSchool = ensureDefaultSchool();
  const findUser = db.prepare('SELECT id FROM users WHERE email = ?');
  const insertUser = db.prepare(
    `INSERT INTO users (id, email, password_hash, name, role, school_id, class_id, class_name, group_name, group_members, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  );
  const insertState = db.prepare(
    `INSERT INTO module_states (user_id, state_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO NOTHING`,
  );
  const insertGrades = db.prepare(
    `INSERT INTO grades (student_id, lkpd, eksperimen, produk, presentasi, appreciation_note, guidance, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(student_id) DO NOTHING`,
  );

  let created = 0;

  const seed = db.transaction(() => {
    for (const user of DEMO_USERS) {
      const existing = findUser.get(user.email) as { id: string } | undefined;
      if (existing) continue;

      const id = randomUUID();
      const schoolId =
        user.role === 'siswa' || user.role === 'guru' ? defaultSchool.id : null;
      const classRow =
        user.role === 'siswa' && user.className
          ? findOrCreateClassByName(defaultSchool.id, user.className)
          : null;
      insertUser.run(
        id,
        user.email,
        hashPassword(user.password),
        user.name,
        user.role,
        schoolId,
        classRow?.id ?? null,
        classRow?.name ?? null,
        user.groupName ?? null,
        user.groupMembers ?? null,
        now,
      );

      if (user.role === 'siswa' && user.progress) {
        insertState.run(
          id,
          JSON.stringify({
            currentStep: user.progress.currentStep,
            maxUnlockedStep: user.progress.maxUnlockedStep,
            ...(user.content ?? {}),
          }),
          now,
        );
        const g = user.grades ?? { lkpd: 0, eksperimen: 0, produk: 0, presentasi: 0 };
        insertGrades.run(
          id,
          g.lkpd,
          g.eksperimen,
          g.produk,
          g.presentasi,
          DEFAULT_APPRECIATION,
          DEFAULT_GUIDANCE,
          now,
        );
      }

      created += 1;
    }

    const setDefault = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING',
    );
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) setDefault.run(key, value);

    if (created > 0) {
      logAudit({
        action: 'seed.database',
        detail: `${created} akun dummy dibuat`,
      });
    }
  });

  seed();
  // Lengkapi data lama yang belum terhubung ke sekolah/kelas & kelompok.
  syncSchoolMembership();
  syncGroupsFromUsers();
  return;
}

export function demoCredentials() {
  return DEMO_USERS.map((user) => ({
    email: user.email,
    password: user.password,
    role: user.role,
    name: user.name,
  }));
}
