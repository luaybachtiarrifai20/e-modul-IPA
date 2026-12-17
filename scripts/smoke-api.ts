/**
 * Smoke test API end-to-end. Jalankan server lebih dulu (`npm run api`),
 * lalu `npm run test:api`.
 */
const BASE = process.env.API_BASE ?? 'http://localhost:4000';

let failures = 0;
let passed = 0;

function assert(label: string, condition: boolean, detail = ''): void {
  if (condition) {
    passed += 1;
    console.log(`  OK   ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${label} ${detail}`);
  }
}

interface ApiResult {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

async function api(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<ApiResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

async function login(email: string, password: string): Promise<ApiResult> {
  return api('/api/auth/login', { method: 'POST', body: { email, password } });
}

async function main(): Promise<void> {
  console.log(`Smoke test API (${BASE}):`);

  const health = await api('/api/health');
  assert('health 200', health.status === 200, `status=${health.status}`);

  // ===== Autentikasi =====
  const wrong = await login('superadmin@ecoschool.id', 'salah-total');
  assert('password salah ditolak (401)', wrong.status === 401, `status=${wrong.status}`);

  const adminLogin = await login('superadmin@ecoschool.id', 'SuperAdmin#2024');
  assert('login super admin', adminLogin.status === 200 && Boolean(adminLogin.body.token));
  assert('role super admin benar', adminLogin.body?.user?.role === 'superadmin');
  const adminToken: string = adminLogin.body.token;
  const adminId: string = adminLogin.body.user.id;

  const guruLogin = await login('guru@ecoschool.id', 'GuruIPA#2024');
  assert('login guru', guruLogin.status === 200 && guruLogin.body?.user?.role === 'guru');
  const guruToken: string = guruLogin.body.token;

  const siswaLogin = await login('siswa@ecoschool.id', 'Siswa#2024');
  assert('login siswa', siswaLogin.status === 200 && siswaLogin.body?.user?.role === 'siswa');
  const siswaToken: string = siswaLogin.body.token;

  // ===== Multi-sekolah & kode pendaftaran =====
  const schoolsBefore = await api('/api/admin/schools', { token: adminToken });
  assert(
    'GET /admin/schools memuat sekolah default',
    schoolsBefore.status === 200 &&
      Array.isArray(schoolsBefore.body.schools) &&
      schoolsBefore.body.schools.length >= 1,
    `status=${schoolsBefore.status}`,
  );
  const defaultSchool = schoolsBefore.body.schools[0] as { code: string };
  assert(
    'sekolah default memiliki kode sekolah',
    typeof defaultSchool?.code === 'string' && defaultSchool.code.length >= 4,
    JSON.stringify(defaultSchool),
  );

  const testSchoolName = `SMA Uji ${Date.now()}`;
  const createdSchool = await api('/api/admin/schools', {
    method: 'POST',
    token: adminToken,
    body: { name: testSchoolName },
  });
  assert(
    'POST /admin/schools membuat sekolah + kode',
    createdSchool.status === 201 &&
      typeof createdSchool.body?.school?.code === 'string' &&
      createdSchool.body.school.code.startsWith('SCH-'),
    `status=${createdSchool.status}`,
  );
  const testSchoolId: string = createdSchool.body?.school?.id ?? '';
  const testSchoolCode: string = createdSchool.body?.school?.code ?? '';

  const guruClassesForReg = await api('/api/guru/classes', { token: guruToken });
  assert(
    'GET /guru/classes mengembalikan sekolah & kelas guru',
    guruClassesForReg.status === 200 &&
      guruClassesForReg.body?.school?.code === defaultSchool.code &&
      Array.isArray(guruClassesForReg.body.classes),
    `status=${guruClassesForReg.status}`,
  );
  const defaultClass = (guruClassesForReg.body.classes as { id: string; name: string; code: string }[])
    .find((item) => item.name === 'VII-A') ?? guruClassesForReg.body.classes[0];
  assert(
    'kelas default memiliki kode kelas',
    Boolean(defaultClass?.code),
    JSON.stringify(defaultClass),
  );
  const studentClassCode: string = defaultClass?.code ?? '';

  const badClassRegister = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Siswa Kode Salah',
      email: `daftar.kodesalah.${Date.now()}@ecoschool.id`,
      password: 'Daftar#2024',
      role: 'siswa',
      classCode: 'KLS-TIDAKADA',
    },
  });
  assert(
    'kode kelas tidak valid ditolak (400)',
    badClassRegister.status === 400,
    `status=${badClassRegister.status}`,
  );

  const me = await api('/api/auth/me', { token: siswaToken });
  assert('GET /auth/me', me.status === 200 && me.body?.user?.email === 'siswa@ecoschool.id');

  const noToken = await api('/api/admin/overview');
  assert('tanpa token ditolak (401)', noToken.status === 401, `status=${noToken.status}`);

  const forbidden = await api('/api/admin/overview', { token: siswaToken });
  assert('siswa dilarang akses admin (403)', forbidden.status === 403, `status=${forbidden.status}`);

  // ===== Pendaftaran mandiri + persetujuan super admin =====
  const stamp = Date.now();

  // 1) Siswa mendaftar -> status pending, belum dapat login.
  const newStudentEmail = `daftar.siswa.${stamp}@ecoschool.id`;
  const registered = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Siswa Pendaftar',
      email: newStudentEmail,
      password: 'Daftar#2024',
      role: 'siswa',
      classCode: studentClassCode,
      groupName: 'Kelompok 7 - Lintas Kelas',
    },
  });
  assert(
    'POST /auth/register siswa (201)',
    registered.status === 201 && registered.body?.user?.role === 'siswa',
    `status=${registered.status}`,
  );
  assert(
    'kelas & sekolah siswa terisi otomatis dari kode kelas',
    registered.body?.user?.classId === defaultClass?.id &&
      registered.body?.user?.className === defaultClass?.name &&
      registered.body?.user?.schoolId === schoolsBefore.body.schools[0]?.id,
    JSON.stringify({
      classId: registered.body?.user?.classId,
      className: registered.body?.user?.className,
      schoolId: registered.body?.user?.schoolId,
    }),
  );
  assert(
    'akun hasil daftar berstatus menunggu (pending)',
    registered.body?.user?.approvalStatus === 'pending' &&
      registered.body?.requiresApproval === true,
    JSON.stringify(registered.body?.user?.approvalStatus),
  );
  assert(
    'pendaftaran tidak langsung memberi sesi/token',
    !registered.body?.token,
  );
  const newStudentId: string = registered.body?.user?.id ?? '';

  // 2) Super admin melihat pendaftar di daftar "menunggu".
  const pendingList = await api('/api/admin/users?approval=pending', { token: adminToken });
  assert(
    'pendaftar muncul pada filter approval=pending',
    pendingList.status === 200 &&
      pendingList.body.users.some((user: { id: string }) => user.id === newStudentId),
    `status=${pendingList.status}`,
  );
  assert(
    'ringkasan counts.pending > 0',
    (pendingList.body?.counts?.pending ?? 0) > 0,
    JSON.stringify(pendingList.body?.counts),
  );

  // 3) Akun pending belum bisa login.
  const pendingLogin = await login(newStudentEmail, 'Daftar#2024');
  assert(
    'akun menunggu persetujuan tidak bisa login (403)',
    pendingLogin.status === 403,
    `status=${pendingLogin.status}`,
  );

  // 4) Super admin menerima pendaftaran -> akun aktif & bisa login.
  const approved = await api(`/api/admin/users/${newStudentId}/approve`, {
    method: 'POST',
    token: adminToken,
  });
  assert(
    'POST /admin/users/:id/approve menyetujui akun',
    approved.status === 200 &&
      approved.body?.user?.approvalStatus === 'approved' &&
      approved.body?.user?.isActive === true,
    `status=${approved.status}`,
  );

  const approvedLogin = await login(newStudentEmail, 'Daftar#2024');
  assert(
    'akun yang disetujui dapat login',
    approvedLogin.status === 200 && approvedLogin.body?.user?.role === 'siswa',
    `status=${approvedLogin.status}`,
  );
  const newStudentToken: string = approvedLogin.body?.token ?? '';

  const newStudentForbidden = await api('/api/admin/overview', { token: newStudentToken });
  assert(
    'siswa hasil daftar tetap tanpa akses admin (403)',
    newStudentForbidden.status === 403,
    `status=${newStudentForbidden.status}`,
  );

  // 5) Guru mendaftar lalu ditolak super admin.
  const newGuruEmail = `daftar.guru.${stamp}@ecoschool.id`;
  const badSchoolRegister = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Guru Kode Salah',
      email: `daftar.gurusalah.${stamp}@ecoschool.id`,
      password: 'Daftar#2024',
      role: 'guru',
      schoolCode: 'SCH-TIDAKADA',
    },
  });
  assert(
    'kode sekolah tidak valid ditolak (400)',
    badSchoolRegister.status === 400,
    `status=${badSchoolRegister.status}`,
  );

  const registeredGuru = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Guru Pendaftar',
      email: newGuruEmail,
      password: 'Daftar#2024',
      role: 'guru',
      schoolCode: testSchoolCode,
    },
  });
  assert(
    'POST /auth/register guru (201)',
    registeredGuru.status === 201 && registeredGuru.body?.user?.role === 'guru',
    `status=${registeredGuru.status}`,
  );
  assert(
    'guru terhubung ke sekolah sesuai kode sekolah',
    registeredGuru.body?.user?.schoolId === testSchoolId,
    JSON.stringify(registeredGuru.body?.user?.schoolId),
  );
  const newGuruId: string = registeredGuru.body?.user?.id ?? '';

  const rejected = await api(`/api/admin/users/${newGuruId}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Data guru belum lengkap' },
  });
  assert(
    'POST /admin/users/:id/reject menolak akun',
    rejected.status === 200 &&
      rejected.body?.user?.approvalStatus === 'rejected' &&
      rejected.body?.user?.isActive === false,
    `status=${rejected.status}`,
  );

  const rejectedLogin = await login(newGuruEmail, 'Daftar#2024');
  assert(
    'akun ditolak tidak bisa login (403)',
    rejectedLogin.status === 403,
    `status=${rejectedLogin.status}`,
  );

  // 6) Akun super admin tidak dapat ditolak.
  const rejectSuperadmin = await api(`/api/admin/users/${adminId}/reject`, {
    method: 'POST',
    token: adminToken,
  });
  assert(
    'super admin tidak dapat ditolak (400)',
    rejectSuperadmin.status === 400,
    `status=${rejectSuperadmin.status}`,
  );

  // 7) Validasi pendaftaran.
  const duplicateRegister = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Duplikat', email: newStudentEmail, password: 'Daftar#2024', role: 'siswa' },
  });
  assert(
    'email terdaftar ditolak saat daftar (409)',
    duplicateRegister.status === 409,
    `status=${duplicateRegister.status}`,
  );

  const superadminRegister = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Calon Admin',
      email: `daftar.admin.${stamp}@ecoschool.id`,
      password: 'Daftar#2024',
      role: 'superadmin',
    },
  });
  assert(
    'pendaftaran peran superadmin ditolak (422)',
    superadminRegister.status === 422,
    `status=${superadminRegister.status}`,
  );

  const weakRegister = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Password Lemah',
      email: `daftar.lemah.${stamp}@ecoschool.id`,
      password: '123',
      role: 'siswa',
    },
  });
  assert(
    'password kurang dari 8 karakter ditolak (422)',
    weakRegister.status === 422,
    `status=${weakRegister.status}`,
  );

  // 8) Bersihkan akun & sekolah uji.
  for (const id of [newStudentId, newGuruId]) {
    const cleanup = await api(`/api/admin/users/${id}`, { method: 'DELETE', token: adminToken });
    assert(`akun hasil daftar dibersihkan (${id.slice(0, 6)})`, cleanup.status === 200);
  }
  if (testSchoolId) {
    const deleteSchool = await api(`/api/admin/schools/${testSchoolId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert('DELETE /admin/schools membersihkan sekolah uji', deleteSchool.status === 200);
  }
  // ===== Super admin =====
  const overview = await api('/api/admin/overview', { token: adminToken });
  assert('GET /admin/overview', overview.status === 200);
  assert('statistik total user > 0', (overview.body?.stats?.totalUsers ?? 0) > 0);
  assert('ada siswa terdaftar', (overview.body?.stats?.siswa ?? 0) >= 4);
  assert('ada guru terdaftar', (overview.body?.stats?.guru ?? 0) >= 2);

  const users = await api('/api/admin/users', { token: adminToken });
  assert('GET /admin/users', users.status === 200 && Array.isArray(users.body.users));
  assert('jumlah user >= 7', (users.body.users?.length ?? 0) >= 7);

  const filtered = await api('/api/admin/users?role=siswa&q=nadia', { token: adminToken });
  assert(
    'filter role + pencarian',
    filtered.status === 200 && filtered.body.users.length === 1,
    `n=${filtered.body.users?.length}`,
  );

  const email = `uji.${Date.now()}@ecoschool.id`;
  const created = await api('/api/admin/users', {
    method: 'POST',
    token: adminToken,
    body: {
      email,
      password: 'Rahasia#123',
      name: 'Akun Uji Coba',
      role: 'siswa',
      className: 'IX-C',
    },
  });
  assert('POST /admin/users membuat akun', created.status === 201, `status=${created.status}`);
  const createdId: string = created.body?.user?.id;

  const duplicate = await api('/api/admin/users', {
    method: 'POST',
    token: adminToken,
    body: { email, password: 'Rahasia#123', name: 'Duplikat', role: 'siswa' },
  });
  assert('email duplikat ditolak (409)', duplicate.status === 409, `status=${duplicate.status}`);

  const invalid = await api('/api/admin/users', {
    method: 'POST',
    token: adminToken,
    body: { email: 'bukan-email', password: '123', name: 'X', role: 'siswa' },
  });
  assert('validasi input menolak data tidak valid (422)', invalid.status === 422, `status=${invalid.status}`);

  const patched = await api(`/api/admin/users/${createdId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { name: 'Akun Uji Diperbarui', isActive: false },
  });
  assert(
    'PATCH /admin/users memperbarui akun',
    patched.status === 200 &&
      patched.body.user.name === 'Akun Uji Diperbarui' &&
      patched.body.user.isActive === false,
  );

  const blockedLogin = await login(email, 'Rahasia#123');
  assert(
    'akun nonaktif tidak bisa login (403)',
    blockedLogin.status === 403,
    `status=${blockedLogin.status}`,
  );

  const selfDelete = await api(`/api/admin/users/${adminId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert('tidak bisa menghapus akun sendiri (400)', selfDelete.status === 400);

  const removed = await api(`/api/admin/users/${createdId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert('DELETE /admin/users', removed.status === 200);

  // ===== CRUD untuk ketiga peran (siswa, guru, super admin) =====
  const roleFixtures: { role: 'siswa' | 'guru' | 'superadmin'; email: string }[] = [
    { role: 'siswa', email: `crud.siswa.${Date.now()}@ecoschool.id` },
    { role: 'guru', email: `crud.guru.${Date.now()}@ecoschool.id` },
    { role: 'superadmin', email: `crud.super.${Date.now()}@ecoschool.id` },
  ];

  for (const fixture of roleFixtures) {
    const createRole = await api('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        email: fixture.email,
        password: 'Rahasia#2024',
        name: `Akun ${fixture.role}`,
        role: fixture.role,
        // Dikirim untuk semua peran: server harus mengabaikannya bila bukan siswa.
        className: 'IX-D',
        groupName: 'Kelompok Uji',
        groupMembers: 'A, B, C',
      },
    });
    assert(
      `POST /admin/users membuat akun ${fixture.role} (201)`,
      createRole.status === 201 && createRole.body?.user?.role === fixture.role,
      `status=${createRole.status}`,
    );
    assert(
      `kelas/kelompok hanya disimpan untuk siswa (${fixture.role})`,
      fixture.role === 'siswa'
        ? createRole.body?.user?.className === 'IX-D' &&
            createRole.body?.user?.groupName === 'Kelompok Uji'
        : createRole.body?.user?.className === null &&
            createRole.body?.user?.groupName === null &&
            createRole.body?.user?.groupMembers === null,
      JSON.stringify({
        className: createRole.body?.user?.className,
        groupName: createRole.body?.user?.groupName,
      }),
    );

    const roleId: string = createRole.body?.user?.id;

    const patchRole = await api(`/api/admin/users/${roleId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { name: `Akun ${fixture.role} diperbarui` },
    });
    assert(
      `PATCH /admin/users memperbarui akun ${fixture.role}`,
      patchRole.status === 200 && patchRole.body?.user?.name === `Akun ${fixture.role} diperbarui`,
      `status=${patchRole.status}`,
    );

    const listedByRole = await api(`/api/admin/users?role=${fixture.role}`, { token: adminToken });
    assert(
      `GET /admin/users?role=${fixture.role} memuat akun baru`,
      listedByRole.status === 200 &&
        listedByRole.body.users.some((user: { id: string }) => user.id === roleId),
    );

    const deleteRole = await api(`/api/admin/users/${roleId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert(`DELETE /admin/users akun ${fixture.role}`, deleteRole.status === 200);
  }

  // ===== Perubahan peran membersihkan kelas & kelompok =====
  const conversionEmail = `konversi.${Date.now()}@ecoschool.id`;
  const conversion = await api('/api/admin/users', {
    method: 'POST',
    token: adminToken,
    body: {
      email: conversionEmail,
      password: 'Rahasia#2024',
      name: 'Siswa Jadi Guru',
      role: 'siswa',
      className: 'VIII-F',
      groupName: 'Kelompok Konversi',
    },
  });
  const conversionId: string = conversion.body?.user?.id ?? '';
  assert(
    'akun siswa baru menyimpan kelas',
    conversion.body?.user?.className === 'VIII-F',
    JSON.stringify(conversion.body?.user?.className),
  );

  const converted = await api(`/api/admin/users/${conversionId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'guru' },
  });
  assert(
    'ubah peran siswa→guru menghapus kelas & kelompok',
    converted.status === 200 &&
      converted.body?.user?.role === 'guru' &&
      converted.body?.user?.className === null &&
      converted.body?.user?.groupName === null,
    JSON.stringify({
      role: converted.body?.user?.role,
      className: converted.body?.user?.className,
      groupName: converted.body?.user?.groupName,
    }),
  );

  const cleanupConversion = await api(`/api/admin/users/${conversionId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert('akun konversi peran dibersihkan', cleanupConversion.status === 200);

  const countsResp = await api('/api/admin/users', { token: adminToken });
  const counts = countsResp.body?.counts ?? {};
  assert(
    'ringkasan jumlah akun per peran tersedia',
    typeof counts.semua === 'number' &&
      typeof counts.siswa === 'number' &&
      typeof counts.guru === 'number' &&
      typeof counts.superadmin === 'number' &&
      counts.semua === counts.siswa + counts.guru + counts.superadmin,
    JSON.stringify(counts),
  );

  const settings = await api('/api/admin/settings', { token: adminToken });
  assert(
    'GET /admin/settings',
    settings.status === 200 && Boolean(settings.body.settings.school_name),
  );

  const newYear = '2026/2027';
  const savedSettings = await api('/api/admin/settings', {
    method: 'PUT',
    token: adminToken,
    body: { academic_year: newYear },
  });
  assert(
    'PUT /admin/settings tersimpan',
    savedSettings.status === 200 && savedSettings.body.settings.academic_year === newYear,
  );

  const logs = await api('/api/admin/audit-logs?limit=20', { token: adminToken });
  assert('GET /admin/audit-logs', logs.status === 200 && Array.isArray(logs.body.logs));
  assert(
    'audit log mencatat aksi admin',
    logs.body.logs.some((log: { action: string }) => log.action === 'admin.create_user'),
  );


  // ===== Manajemen Kelas & Kelompok (super admin) =====
  const adminSchools = await api('/api/admin/schools', { token: adminToken });
  const mainSchool =
    adminSchools.body.schools.find((item: { code: string }) => item.code === 'SMP1-HIJAU') ??
    adminSchools.body.schools[0];

  const adminClasses = await api('/api/admin/classes', { token: adminToken });
  assert(
    'GET /admin/classes memuat kelas',
    adminClasses.status === 200 &&
      Array.isArray(adminClasses.body.classes) &&
      adminClasses.body.classes.length >= 1,
    `status=${adminClasses.status}`,
  );
  const viiAClass = adminClasses.body.classes.find(
    (item: { name: string }) => item.name === 'VII-A',
  );
  assert(
    'kelas VII-A memiliki kode & sekolah',
    Boolean(viiAClass?.code) && viiAClass?.schoolId === mainSchool.id,
    JSON.stringify(viiAClass),
  );

  const customClassCode = `UJI-${Date.now() % 100000}`;
  const newAdminClassName = `Kelas Admin ${Date.now() % 10000}`;
  const createdAdminClass = await api('/api/admin/classes', {
    method: 'POST',
    token: adminToken,
    body: {
      schoolId: mainSchool.id,
      name: newAdminClassName,
      code: customClassCode,
      teacherId: '',
    },
  });
  assert(
    'POST /admin/classes membuat kelas + kode',
    createdAdminClass.status === 201 && createdAdminClass.body?.class?.code === customClassCode,
    `status=${createdAdminClass.status}`,
  );
  const adminClassId: string = createdAdminClass.body?.class?.id ?? '';

  const renamedAdminClass = await api(`/api/admin/classes/${adminClassId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { name: `${newAdminClassName} Ubah` },
  });
  assert(
    'PATCH /admin/classes memperbarui kelas',
    renamedAdminClass.status === 200 &&
      renamedAdminClass.body?.class?.name === `${newAdminClassName} Ubah`,
    `status=${renamedAdminClass.status}`,
  );

  const duplicateAdminClass = await api('/api/admin/classes', {
    method: 'POST',
    token: adminToken,
    body: { schoolId: mainSchool.id, name: 'VII-A' },
  });
  assert(
    'nama kelas duplikat di sekolah ditolak (409)',
    duplicateAdminClass.status === 409,
    `status=${duplicateAdminClass.status}`,
  );

  const deleteFilledClass = await api(`/api/admin/classes/${viiAClass.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert(
    'kelas berisi siswa tidak dapat dihapus (400)',
    deleteFilledClass.status === 400,
    `status=${deleteFilledClass.status}`,
  );

  const deleteAdminClass = await api(`/api/admin/classes/${adminClassId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert('DELETE /admin/classes menghapus kelas kosong', deleteAdminClass.status === 200);

  const adminGroups = await api('/api/admin/groups', { token: adminToken });
  assert(
    'GET /admin/groups memuat kelompok',
    adminGroups.status === 200 && Array.isArray(adminGroups.body.groups),
    `status=${adminGroups.status}`,
  );
  assert(
    'kelompok hasil migrasi tersedia di admin',
    adminGroups.body.groups.some(
      (item: { name: string }) => item.name === 'Kelompok 4 - Hijau Lestari',
    ),
  );

  const adminGroupName = `Kelompok Admin ${Date.now() % 10000}`;
  const createdAdminGroup = await api('/api/admin/groups', {
    method: 'POST',
    token: adminToken,
    body: {
      classId: viiAClass.id,
      name: adminGroupName,
      members: 'Siswa A, Siswa B',
    },
  });
  assert(
    'POST /admin/groups membuat kelompok',
    createdAdminGroup.status === 201 &&
      createdAdminGroup.body?.group?.members?.length === 2,
    `status=${createdAdminGroup.status}`,
  );
  const adminGroupId: string = createdAdminGroup.body?.group?.id ?? '';

  const directoryAfterAdminGroup = await api('/api/directory', { token: siswaToken });
  assert(
    'kelompok buatan admin terlihat oleh siswa kelasnya',
    directoryAfterAdminGroup.body.groups.some(
      (item: { name: string }) => item.name === adminGroupName,
    ),
    JSON.stringify(
      directoryAfterAdminGroup.body.groups.map((item: { name: string }) => item.name),
    ),
  );

  const updatedAdminGroup = await api(`/api/admin/groups/${adminGroupId}`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      name: `${adminGroupName} Ubah`,
      members: 'Siswa A, Siswa B, Siswa C',
    },
  });
  assert(
    'PATCH /admin/groups memperbarui kelompok',
    updatedAdminGroup.status === 200 &&
      updatedAdminGroup.body?.group?.name === `${adminGroupName} Ubah` &&
      updatedAdminGroup.body?.group?.members?.length === 3,
    `status=${updatedAdminGroup.status}`,
  );

  const badAdminGroup = await api('/api/admin/groups', {
    method: 'POST',
    token: adminToken,
    body: { classId: 'kelas-tidak-ada', name: 'Kelompok Ilegal' },
  });
  assert(
    'kelompok dengan kelas tidak valid ditolak (422)',
    badAdminGroup.status === 422,
    `status=${badAdminGroup.status}`,
  );

  const deleteAdminGroup = await api(`/api/admin/groups/${adminGroupId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert('DELETE /admin/groups menghapus kelompok', deleteAdminGroup.status === 200);

  const directoryAfterDeleteGroup = await api('/api/directory', { token: siswaToken });
  assert(
    'kelompok terhapus hilang dari direktori',
    !directoryAfterDeleteGroup.body.groups.some(
      (item: { name: string }) => item.name === `${adminGroupName} Ubah`,
    ),
  );

  // ===== Guru =====
  const students = await api('/api/guru/students', { token: guruToken });
  assert('GET /guru/students', students.status === 200 && Array.isArray(students.body.students));
  assert('daftar siswa >= 4', (students.body.students?.length ?? 0) >= 4);
  assert('progres siswa terbaca', students.body.students[0]?.progress?.hasState === true);
  assert(
    'kelas terdaftar terbaca',
    Array.isArray(students.body.classes) && students.body.classes.length >= 1,
  );

  const targetStudent = students.body.students[0];
  const graded = await api(`/api/guru/students/${targetStudent.id}/grades`, {
    method: 'PUT',
    token: guruToken,
    body: {
      lkpd: 85,
      eksperimen: 86,
      produk: 87,
      presentasi: 88,
      appreciationNote: 'Catatan uji dari smoke test.',
    },
  });
  assert('PUT /guru/students/:id/grades', graded.status === 200, `status=${graded.status}`);

  const recheck = await api('/api/guru/students', { token: guruToken });
  const updatedStudent = recheck.body.students.find(
    (student: { id: string }) => student.id === targetStudent.id,
  );
  assert(
    'nilai tersimpan di database',
    updatedStudent?.grades?.lkpd === 85 && updatedStudent?.grades?.presentasi === 88,
    JSON.stringify(updatedStudent?.grades),
  );

  const guidance = await api(`/api/guru/students/${targetStudent.id}/guidance`, {
    method: 'PUT',
    token: guruToken,
    body: { guidance: 'Arahan uji dari smoke test.' },
  });
  assert('PUT /guru/students/:id/guidance', guidance.status === 200);

  const outOfRange = await api(`/api/guru/students/${targetStudent.id}/grades`, {
    method: 'PUT',
    token: guruToken,
    body: { lkpd: 150, eksperimen: 86, produk: 87, presentasi: 88 },
  });
  assert('nilai di luar 0-100 ditolak (422)', outOfRange.status === 422);

  const guruNoAccess = await api('/api/guru/students', { token: siswaToken });
  assert('siswa dilarang akses guru (403)', guruNoAccess.status === 403);

  // ===== Kelas buatan guru + kode pendaftaran siswa =====
  const classCreation = await api('/api/guru/classes', {
    method: 'POST',
    token: guruToken,
    body: { name: `VII-Uji ${Date.now() % 10000}` },
  });
  assert(
    'POST /guru/classes membuat kelas dengan kode kelas',
    classCreation.status === 201 &&
      typeof classCreation.body?.class?.code === 'string' &&
      classCreation.body.class.code.startsWith('KLS-'),
    `status=${classCreation.status}`,
  );
  const createdClassId: string = classCreation.body?.class?.id ?? '';
  const classesAfterCreate = await api('/api/guru/classes', { token: guruToken });
  assert(
    'kelas baru muncul di GET /guru/classes',
    classesAfterCreate.status === 200 &&
      classesAfterCreate.body.classes.some(
        (item: { id: string }) => item.id === createdClassId,
      ),
  );
  const classByStudent = await api('/api/guru/classes', {
    method: 'POST',
    token: siswaToken,
    body: { name: 'Kelas Ilegal' },
  });
  assert(
    'siswa tidak dapat membuat kelas (403)',
    classByStudent.status === 403,
    `status=${classByStudent.status}`,
  );
  const deleteClass = await api(`/api/guru/classes/${createdClassId}`, {
    method: 'DELETE',
    token: guruToken,
  });
  assert('DELETE /guru/classes menghapus kelas kosong', deleteClass.status === 200);

  // ===== Modul siswa =====
  const statePayload = { currentStep: 7, maxUnlockedStep: 8, catatan: 'smoke-test' };
  const putState = await api('/api/module-state', {
    method: 'PUT',
    token: siswaToken,
    body: { state: statePayload },
  });
  assert('PUT /module-state', putState.status === 200, `status=${putState.status}`);

  const getState = await api('/api/module-state', { token: siswaToken });
  assert(
    'GET /module-state mengembalikan state tersimpan',
    getState.status === 200 &&
      getState.body.state.currentStep === 7 &&
      getState.body.state.maxUnlockedStep === 8,
  );

  const adminPutState = await api('/api/module-state', {
    method: 'PUT',
    token: adminToken,
    body: { state: {} },
  });
  assert('super admin tidak bisa menulis state siswa (403)', adminPutState.status === 403);

  // ===== Nilai untuk siswa yang login & Cek Modul oleh guru =====
  const myGrades = await api('/api/me/grades', { token: siswaToken });
  assert(
    'GET /me/grades mengembalikan nilai rubrik siswa',
    myGrades.status === 200 && typeof myGrades.body.grades?.lkpd === 'number',
    `status=${myGrades.status}`,
  );
  assert(
    'GET /me/grades menyertakan arahan bimbingan',
    typeof myGrades.body?.guidance === 'string',
  );

  const myGradesByGuru = await api('/api/me/grades', { token: guruToken });
  assert('guru tidak bisa akses /me/grades siswa (403)', myGradesByGuru.status === 403);

  const reviewState = await api(`/api/module-state/${targetStudent.id}`, { token: guruToken });
  assert(
    'guru dapat cek modul siswa (GET /module-state/:id)',
    reviewState.status === 200 &&
      reviewState.body?.student?.id === targetStudent.id &&
      typeof reviewState.body?.state === 'object',
    `status=${reviewState.status}`,
  );

  const reviewStateBySiswa = await api(`/api/module-state/${targetStudent.id}`, {
    token: siswaToken,
  });
  assert(
    'siswa tidak bisa cek modul siswa lain (403)',
    reviewStateBySiswa.status === 403,
    `status=${reviewStateBySiswa.status}`,
  );

  // ===== Direktori kelompok & profil kelompok siswa =====
  const directoryNoAuth = await api('/api/directory');
  assert(
    'direktori kelompok butuh login (401)',
    directoryNoAuth.status === 401,
    `status=${directoryNoAuth.status}`,
  );

  const directory = await api('/api/directory?className=VII-A', { token: siswaToken });
  assert(
    'GET /directory?className=VII-A',
    directory.status === 200 && Array.isArray(directory.body.groups),
    `status=${directory.status}`,
  );
  assert(
    'direktori hanya memuat siswa kelas yang diminta',
    directory.body.students.every(
      (student: { className: string }) => student.className === 'VII-A',
    ),
  );
  const directoryOtherClass = await api('/api/directory?className=VII-B', {
    token: siswaToken,
  });
  assert(
    'siswa tidak bisa mengintip kelompok kelas lain lewat query',
    directoryOtherClass.status === 200 &&
      directoryOtherClass.body.students.every(
        (student: { className: string }) => student.className === 'VII-A',
      ) &&
      !directoryOtherClass.body.students.some(
        (student: { name: string }) => student.name === 'Bagas Pratama',
      ),
    JSON.stringify(directoryOtherClass.body.students),
  );
  const existingGroup = directory.body.groups.find(
    (group: { name: string }) => group.name === 'Kelompok 4 - Hijau Lestari',
  );
  assert('direktori memuat kelompok yang sudah ada', Boolean(existingGroup));
  assert(
    'anggota kelompok terisi otomatis',
    Array.isArray(existingGroup?.members) && existingGroup.members.length >= 4,
    JSON.stringify(existingGroup?.members),
  );

  const directoryByGuru = await api('/api/directory?className=VII-A', { token: guruToken });
  assert('guru juga dapat membaca direktori', directoryByGuru.status === 200);

  const newGroupName = `Kelompok Uji ${Date.now() % 10000}`;
  const saveProfile = await api('/api/me/profile', {
    method: 'PUT',
    token: siswaToken,
    body: {
      className: 'VII-A',
      groupName: newGroupName,
      groupMembers: 'Nadia Putri, Rafi Ahmad',
    },
  });
  assert(
    'PUT /me/profile menyimpan kelompok baru',
    saveProfile.status === 200 && saveProfile.body?.user?.groupName === newGroupName,
    `status=${saveProfile.status}`,
  );

  const directoryAfter = await api('/api/directory?className=VII-A', { token: siswaToken });
  const createdGroup = directoryAfter.body.groups.find(
    (group: { name: string }) => group.name === newGroupName,
  );
  assert(
    'kelompok baru muncul di direktori',
    Boolean(createdGroup),
    JSON.stringify(directoryAfter.body.groups.map((group: { name: string }) => group.name)),
  );
  assert(
    'anggota kelompok baru tersimpan',
    createdGroup?.members?.includes('Nadia Putri') === true &&
      createdGroup?.members?.includes('Rafi Ahmad') === true,
    JSON.stringify(createdGroup?.members),
  );

  const guruStudentsAfter = await api('/api/guru/students', { token: guruToken });
  const savedStudent = guruStudentsAfter.body.students.find(
    (student: { id: string }) => student.id === siswaLogin.body.user.id,
  );
  assert(
    'dasbor guru menampilkan kelompok hasil simpan siswa',
    savedStudent?.groupName === newGroupName,
    JSON.stringify(savedStudent?.groupName),
  );

  const restoreProfile = await api('/api/me/profile', {
    method: 'PUT',
    token: siswaToken,
    body: {
      className: 'VII-A',
      groupName: 'Kelompok 4 - Hijau Lestari',
      groupMembers: 'Nadia Putri, Rafi Ahmad, Sinta Dewi, Bagas Pratama',
    },
  });
  assert('profil kelompok dikembalikan untuk data demo', restoreProfile.status === 200);

  const profileByGuru = await api('/api/me/profile', {
    method: 'PUT',
    token: guruToken,
    body: { groupName: 'Tidak Boleh' },
  });
  assert(
    'guru tidak dapat mengubah profil siswa (403)',
    profileByGuru.status === 403,
    `status=${profileByGuru.status}`,
  );

  // ===== Perubahan password =====
  const wrongOld = await api('/api/auth/change-password', {
    method: 'POST',
    token: siswaToken,
    body: { currentPassword: 'salah', newPassword: 'Baru#2024' },
  });
  assert('ganti password ditolak bila password lama salah (400)', wrongOld.status === 400);

  // ===== Endpoint tidak dikenal =====
  const notFound = await api('/api/tidak-ada');
  assert('endpoint tidak dikenal -> 404', notFound.status === 404);


  console.log(`\n${passed} assertion lulus, ${failures} gagal.`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error('Smoke test API gagal dijalankan:', error);
  process.exit(1);
});
