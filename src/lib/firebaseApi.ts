import { deleteApp, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  initializeAuth,
  inMemoryPersistence,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseConfig,
  getFirestoreDb,
  isFirebaseConfigured,
} from './firebase';
import { ApiError } from './apiError';

type Role = 'siswa' | 'guru' | 'superadmin';
type ApprovalStatus = 'pending' | 'approved' | 'rejected';

interface UserDoc {
  email: string;
  name: string;
  role: Role;
  schoolId: string | null;
  classId: string | null;
  className: string | null;
  groupName: string | null;
  groupMembers: string | null;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  lastLoginAt: string | null;
}

interface SchoolDoc {
  name: string;
  code: string;
  isActive: boolean;
  createdAt: string;
}

interface ClassDoc {
  schoolId: string;
  name: string;
  code: string;
  teacherId: string | null;
  createdAt: string;
}

interface GroupDoc {
  schoolId: string;
  classId: string;
  name: string;
  members: string;
  createdAt: string;
  updatedAt: string;
}

interface DirectoryStudentDoc {
  id: string;
  name: string;
  email: string;
  schoolId: string;
  classId: string;
  className: string;
  groupName: string | null;
  groupMembers: string | null;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  lastLoginAt: string | null;
}

interface GradeDoc {
  schoolId: string | null;
  classId: string | null;
  lkpd: number;
  eksperimen: number;
  produk: number;
  presentasi: number;
  appreciationNote: string;
  guidance: string;
  updatedAt: string;
  updatedBy: string | null;
}

interface ModuleStateDoc {
  schoolId: string | null;
  classId: string | null;
  stateJson: string;
  updatedAt: string;
}

interface AuditLogDoc {
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target: string | null;
  detail: string | null;
  created_at: string;
}

interface ProfileCtx {
  uid: string;
  email: string;
  profile: UserDoc;
}

interface SchoolCtx {
  id: string;
  data: SchoolDoc;
}

interface ClassCtx {
  id: string;
  schoolId: string;
  schoolName: string;
  data: ClassDoc;
}

interface GroupCtx {
  id: string;
  schoolId: string;
  classId: string;
  class: ClassCtx;
  data: GroupDoc;
}

const TOTAL_STEPS = 10;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEFAULT_SETTINGS: Record<string, string> = {
  school_name: 'SMP Negeri 1 Hijau Lestari',
  module_title: 'E-Modul IPA Berbasis ESD - Pengelolaan Sampah',
  academic_year: '2025/2026',
  teacher_name: 'Ibu Sari Wulandari, S.Pd.',
  allow_student_registration: 'false',
  maintenance_mode: 'false',
};

function db() {
  return getFirestoreDb();
}

function nowIso(): string {
  return new Date().toISOString();
}

function payloadOf(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readBool(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function invalid(field: string, message: string): ApiError {
  return new ApiError(422, 'Data yang dikirim tidak valid.', [{ path: field, message }]);
}

function splitMembers(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((member) => member.trim())
    .filter(Boolean);
}

function normalizeMembers(input: string | string[] | null | undefined): string {
  const raw = Array.isArray(input) ? input.join(',') : input ?? '';
  const unique: string[] = [];
  for (const member of splitMembers(raw)) {
    if (!unique.some((item) => item.toLowerCase() === member.toLowerCase())) {
      unique.push(member);
    }
  }
  return unique.join(', ');
}

function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

function isValidCode(code: string): boolean {
  return /^[A-Z0-9-]{4,24}$/.test(code);
}

function randomToken(length = 6): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  let token = '';
  for (let index = 0; index < length; index += 1) {
    token += CODE_CHARS[bytes[index] % CODE_CHARS.length];
  }
  return token;
}

function clampStep(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0;
  return Math.min(Math.max(Math.round(value), 0), TOTAL_STEPS);
}

function resolveStatus(percent: number): string {
  if (percent >= 100) return 'Tuntas (10/10)';
  if (percent >= 80) return 'Ruang Presentasi / Produk';
  if (percent >= 60) return 'Eksperimen & Analisis';
  if (percent >= 40) return 'Observasi LKPD';
  if (percent >= 20) return 'Orientasi Masalah';
  return 'Tahap Awal';
}

function summarizeState(stateJson: string | null | undefined) {
  if (!stateJson) {
    return {
      currentStep: 0,
      maxUnlockedStep: 0,
      percent: 0,
      status: 'Belum memulai',
      hasState: false,
    };
  }
  let parsed: { currentStep?: number; maxUnlockedStep?: number } = {};
  try {
    parsed = JSON.parse(stateJson) as typeof parsed;
  } catch {
    parsed = {};
  }
  const currentStep = clampStep(parsed.currentStep);
  const maxUnlockedStep = clampStep(parsed.maxUnlockedStep);
  const percent = Math.round((maxUnlockedStep / TOTAL_STEPS) * 100);
  return {
    currentStep,
    maxUnlockedStep,
    percent,
    status: resolveStatus(percent),
    hasState: true,
  };
}

function mapUser(id: string, data: DocumentData) {
  const d = data as UserDoc;
  return {
    id,
    email: d.email,
    name: d.name,
    role: d.role,
    schoolId: d.schoolId ?? null,
    classId: d.classId ?? null,
    className: d.className ?? null,
    groupName: d.groupName ?? null,
    groupMembers: d.groupMembers ?? null,
    isActive: d.isActive === true,
    approvalStatus: d.approvalStatus ?? 'approved',
    createdAt: d.createdAt ?? '',
    lastLoginAt: d.lastLoginAt ?? null,
  };
}

function mapAudit(id: string, data: DocumentData) {
  const d = data as AuditLogDoc;
  return {
    id,
    actor_id: d.actor_id ?? null,
    actor_email: d.actor_email ?? null,
    action: d.action ?? '',
    target: d.target ?? null,
    detail: d.detail ?? null,
    created_at: d.created_at ?? '',
  };
}

function ensureFirebase(): void {
  if (!isFirebaseConfigured()) {
    throw new ApiError(
      500,
      'Firebase belum dikonfigurasi. Isi variabel VITE_FIREBASE_* pada file .env lalu jalankan ulang aplikasi.',
    );
  }
}

function mapFirebaseError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const code = (error as { code?: string } | null)?.code ?? '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return new ApiError(401, 'Email atau password salah.');
  }
  if (code === 'auth/email-already-in-use') {
    return new ApiError(409, 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.');
  }
  if (code === 'auth/weak-password') {
    return new ApiError(422, 'Password minimal 8 karakter.');
  }
  if (code === 'auth/invalid-email') {
    return new ApiError(422, 'Format email tidak valid.');
  }
  if (code === 'auth/too-many-requests') {
    return new ApiError(429, 'Terlalu banyak percobaan. Coba lagi beberapa saat.');
  }
  if (code === 'permission-denied') {
    return new ApiError(403, 'Anda tidak memiliki akses ke sumber daya ini.');
  }
  if (code === 'unauthenticated') {
    return new ApiError(401, 'Sesi berakhir atau token tidak valid. Silakan login kembali.');
  }
  if (code === 'already-exists') {
    return new ApiError(409, 'Data sudah ada (duplikat).');
  }
  if (code === 'not-found') {
    return new ApiError(404, 'Data tidak ditemukan.');
  }
  return new ApiError(
    0,
    'Tidak dapat terhubung ke Firebase. Periksa koneksi internet dan konfigurasi VITE_FIREBASE_*.',
  );
}

function assertPendingBlocked(profile: UserDoc): void {
  if (profile.approvalStatus === 'pending') {
    throw new ApiError(
      403,
      'Akun Anda masih menunggu persetujuan super admin. Silakan coba lagi setelah disetujui.',
    );
  }
  if (profile.approvalStatus === 'rejected') {
    throw new ApiError(
      403,
      'Pendaftaran akun Anda ditolak administrator. Hubungi pihak sekolah untuk informasi lanjut.',
    );
  }
  if (!profile.isActive) {
    throw new ApiError(403, 'Akun Anda dinonaktifkan. Hubungi administrator.');
  }
}

async function requireProfile(): Promise<ProfileCtx> {
  ensureFirebase();
  const auth = getFirebaseAuth();
  // Tunggu Firebase selesai memulihkan sesi dari penyimpanan browser (penting saat reload).
  await auth.authStateReady();
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) {
    throw new ApiError(401, 'Token autentikasi tidak ditemukan.');
  }
  const snap = await getDoc(doc(db(), 'users', firebaseUser.uid));
  if (!snap.exists()) {
    throw new ApiError(401, 'Akun tidak ditemukan.');
  }
  const profile = snap.data() as UserDoc;
  assertPendingBlocked(profile);
  return { uid: firebaseUser.uid, email: profile.email, profile };
}

function requireRole(ctx: ProfileCtx, ...roles: Role[]): void {
  if (!roles.includes(ctx.profile.role)) {
    throw new ApiError(403, 'Anda tidak memiliki akses ke sumber daya ini.');
  }
}

async function logAudit(
  action: string,
  target?: string | null,
  detail?: string | null,
  actor?: { id: string; email: string | null },
): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    const actorId = actor?.id ?? auth.currentUser?.uid ?? null;
    if (!actorId) return;
    const actorEmail = actor?.email ?? auth.currentUser?.email ?? null;
    await addDoc(collection(db(), 'auditLogs'), {
      actor_id: actorId,
      actor_email: actorEmail,
      action,
      target: target ?? null,
      detail: detail ?? null,
      created_at: nowIso(),
    });
  } catch {
    /* audit log bersifat best-effort */
  }
}

async function fetchSchools(): Promise<SchoolCtx[]> {
  const snap = await getDocs(collection(db(), 'schools'));
  return snap.docs
    .map((item) => ({ id: item.id, data: item.data() as SchoolDoc }))
    .sort(
      (a, b) =>
        (a.data.createdAt ?? '').localeCompare(b.data.createdAt ?? '') ||
        a.data.name.localeCompare(b.data.name, 'id'),
    );
}

async function getSchoolCtx(schoolId: string): Promise<SchoolCtx | undefined> {
  const snap = await getDoc(doc(db(), 'schools', schoolId));
  if (!snap.exists()) return undefined;
  return { id: snap.id, data: snap.data() as SchoolDoc };
}

async function fetchClasses(school: SchoolCtx): Promise<ClassCtx[]> {
  const snap = await getDocs(collection(db(), 'schools', school.id, 'classes'));
  return snap.docs
    .map((item) => ({
      id: item.id,
      schoolId: school.id,
      schoolName: school.data.name,
      data: item.data() as ClassDoc,
    }))
    .sort((a, b) => a.data.name.localeCompare(b.data.name, 'id'));
}

async function fetchAllClasses(): Promise<ClassCtx[]> {
  const schools = await fetchSchools();
  const result: ClassCtx[] = [];
  for (const school of schools) {
    const classes = await fetchClasses(school);
    result.push(...classes);
  }
  return result;
}

async function findClassById(classId: string): Promise<ClassCtx | undefined> {
  const schools = await fetchSchools();
  for (const school of schools) {
    const snap = await getDoc(doc(db(), 'schools', school.id, 'classes', classId));
    if (snap.exists()) {
      return {
        id: snap.id,
        schoolId: school.id,
        schoolName: school.data.name,
        data: snap.data() as ClassDoc,
      };
    }
  }
  return undefined;
}

async function fetchGroupsInClass(schoolId: string, classId: string) {
  const snap = await getDocs(collection(db(), 'schools', schoolId, 'classes', classId, 'groups'));
  return snap.docs.map((item) => ({ id: item.id, data: item.data() as GroupDoc }));
}

async function findGroupById(groupId: string): Promise<GroupCtx | undefined> {
  const schools = await fetchSchools();
  for (const school of schools) {
    const classes = await fetchClasses(school);
    for (const cls of classes) {
      const snap = await getDoc(doc(db(), 'schools', school.id, 'classes', cls.id, 'groups', groupId));
      if (snap.exists()) {
        return {
          id: snap.id,
          schoolId: school.id,
          classId: cls.id,
          class: cls,
          data: snap.data() as GroupDoc,
        };
      }
    }
  }
  return undefined;
}

async function fetchAllGroups(): Promise<GroupCtx[]> {
  const classes = await fetchAllClasses();
  const groups: GroupCtx[] = [];
  for (const cls of classes) {
    const items = await fetchGroupsInClass(cls.schoolId, cls.id);
    for (const item of items) {
      groups.push({ id: item.id, schoolId: cls.schoolId, classId: cls.id, class: cls, data: item.data });
    }
  }
  return groups;
}

async function fetchAllUsers(): Promise<{ id: string; data: UserDoc }[]> {
  const snap = await getDocs(collection(db(), 'users'));
  return snap.docs.map((item) => ({ id: item.id, data: item.data() as UserDoc }));
}

async function fetchStudentsInClass(schoolId: string, classId: string) {
  const snap = await getDocs(
    collection(db(), 'schools', schoolId, 'classes', classId, 'students'),
  );
  return snap.docs.map((item) => ({ id: item.id, data: item.data() as DirectoryStudentDoc }));
}

async function ensureDefaultSchool(): Promise<SchoolCtx> {
  const schools = await fetchSchools();
  if (schools.length === 0) {
    throw new ApiError(422, 'Belum ada sekolah. Tambahkan sekolah terlebih dahulu.');
  }
  return schools[0];
}

async function generateUniqueClassCode(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `KLS-${randomToken(6)}`;
    const snap = await getDoc(doc(db(), 'classCodes', code));
    if (!snap.exists()) return code;
  }
  throw new ApiError(500, 'Gagal membuat kode kelas unik.');
}

async function generateUniqueSchoolCode(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `SCH-${randomToken(6)}`;
    const snap = await getDoc(doc(db(), 'schoolCodes', code));
    if (!snap.exists()) return code;
  }
  throw new ApiError(500, 'Gagal membuat kode sekolah unik.');
}

async function resolveSchoolCode(rawCode: string): Promise<SchoolCtx | undefined> {
  const code = normalizeCode(rawCode);
  if (!code) return undefined;
  const lookup = await getDoc(doc(db(), 'schoolCodes', code));
  if (!lookup.exists()) return undefined;
  const { schoolId } = lookup.data() as { schoolId: string };
  const school = await getSchoolCtx(schoolId);
  if (!school || !school.data.isActive) return undefined;
  return school;
}

async function resolveClassCode(
  rawCode: string,
): Promise<{ schoolId: string; classId: string; className: string; schoolName: string } | undefined> {
  const code = normalizeCode(rawCode);
  if (!code) return undefined;
  const lookup = await getDoc(doc(db(), 'classCodes', code));
  if (!lookup.exists()) return undefined;
  const data = lookup.data() as {
    schoolId: string;
    classId: string;
    name: string;
    schoolName: string;
    schoolActive: boolean;
  };
  if (!data.schoolActive) return undefined;
  const classSnap = await getDoc(doc(db(), 'schools', data.schoolId, 'classes', data.classId));
  if (!classSnap.exists()) return undefined;
  const cls = classSnap.data() as ClassDoc;
  return { schoolId: data.schoolId, classId: data.classId, className: cls.name, schoolName: data.schoolName };
}

async function createClassRecord(params: {
  school: SchoolCtx;
  name: string;
  code?: string;
  teacherId?: string | null;
}): Promise<ClassCtx> {
  const classRef = doc(collection(db(), 'schools', params.school.id, 'classes'));
  const id = classRef.id;
  const code = params.code || (await generateUniqueClassCode());
  const createdAt = nowIso();
  const data: ClassDoc = {
    schoolId: params.school.id,
    name: params.name,
    code,
    teacherId: params.teacherId ?? null,
    createdAt,
  };
  await setDoc(classRef, data);
  await setDoc(doc(db(), 'classCodes', code), {
    code,
    schoolId: params.school.id,
    classId: id,
    name: params.name,
    schoolName: params.school.data.name,
    schoolActive: params.school.data.isActive,
  });
  return { id, schoolId: params.school.id, schoolName: params.school.data.name, data };
}

async function resolveStudentPlacement(
  schoolIdInput: string,
  classIdInput: string,
  classNameInput: string,
): Promise<{ schoolId: string | null; classId: string | null; className: string | null }> {
  if (classIdInput) {
    const cls = await findClassById(classIdInput);
    if (!cls) throw invalid('classId', 'Kelas tidak ditemukan.');
    if (schoolIdInput && cls.schoolId !== schoolIdInput) {
      throw invalid('classId', 'Kelas tidak berasal dari sekolah yang dipilih.');
    }
    return { schoolId: cls.schoolId, classId: cls.id, className: cls.data.name };
  }
  if (classNameInput) {
    const school = schoolIdInput ? await getSchoolCtx(schoolIdInput) : await ensureDefaultSchool();
    if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
    const classes = await fetchClasses(school);
    const existing = classes.find(
      (item) => item.data.name.trim().toLowerCase() === classNameInput.trim().toLowerCase(),
    );
    const cls = existing ?? (await createClassRecord({ school, name: classNameInput.trim() }));
    return { schoolId: school.id, classId: cls.id, className: cls.data.name };
  }
  if (schoolIdInput) {
    const school = await getSchoolCtx(schoolIdInput);
    if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
    return { schoolId: school.id, classId: null, className: null };
  }
  return { schoolId: null, classId: null, className: null };
}

async function validateTeacherForSchool(teacherId: string, schoolId: string): Promise<void> {
  const snap = await getDoc(doc(db(), 'users', teacherId));
  if (!snap.exists()) throw invalid('teacherId', 'Guru pengampu tidak ditemukan.');
  const teacher = snap.data() as UserDoc;
  if (teacher.role !== 'guru') throw invalid('teacherId', 'Guru pengampu tidak ditemukan.');
  if (teacher.schoolId && teacher.schoolId !== schoolId) {
    throw invalid('teacherId', 'Guru pengampu tidak berasal dari sekolah yang dipilih.');
  }
}

async function syncDirectoryDoc(
  uid: string,
  user: UserDoc,
  previous?: { schoolId: string | null; classId: string | null } | null,
): Promise<void> {
  if (
    previous &&
    (previous.schoolId !== user.schoolId ||
      previous.classId !== user.classId ||
      user.role !== 'siswa')
  ) {
    if (previous.schoolId && previous.classId) {
      try {
        await deleteDoc(doc(db(), 'schools', previous.schoolId, 'classes', previous.classId, 'students', uid));
      } catch {
        /* dokumen direktori lama mungkin sudah tidak ada */
      }
    }
  }
  if (user.role !== 'siswa' || !user.schoolId || !user.classId || !user.className) return;
  await setDoc(
    doc(db(), 'schools', user.schoolId, 'classes', user.classId, 'students', uid),
    {
      id: uid,
      name: user.name,
      email: user.email,
      schoolId: user.schoolId,
      classId: user.classId,
      className: user.className,
      groupName: user.groupName ?? null,
      groupMembers: user.groupMembers ?? null,
      isActive: user.isActive,
      approvalStatus: user.approvalStatus,
      lastLoginAt: user.lastLoginAt ?? null,
    },
    { merge: true },
  );
}

async function ensureGroupDoc(
  schoolId: string,
  classId: string,
  rawName: string,
  rawMembers: string | string[] | null | undefined,
): Promise<void> {
  const name = rawName.trim();
  if (!name) return;
  const members = normalizeMembers(rawMembers);
  const groups = await fetchGroupsInClass(schoolId, classId);
  const existing = groups.find((item) => item.data.name.trim().toLowerCase() === name.toLowerCase());
  const now = nowIso();
  if (existing) {
    if (existing.data.members !== members) {
      await updateDoc(doc(db(), 'schools', schoolId, 'classes', classId, 'groups', existing.id), {
        members,
        updatedAt: now,
      });
    }
    return;
  }
  const ref = doc(collection(db(), 'schools', schoolId, 'classes', classId, 'groups'));
  await setDoc(ref, {
    schoolId,
    classId,
    name,
    members,
    createdAt: now,
    updatedAt: now,
  });
}

async function createAuthUserViaSecondary(email: string, password: string): Promise<string> {
  const appName = `admin-create-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const secondary = initializeApp(getFirebaseConfig(), appName);
  try {
    const secondaryAuth = initializeAuth(secondary, { persistence: inMemoryPersistence });
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    const uid = credential.user.uid;
    await signOut(secondaryAuth);
    return uid;
  } finally {
    await deleteApp(secondary).catch(() => undefined);
  }
}

interface StudentInternal {
  id: string;
  schoolId: string | null;
  classId: string | null;
  name: string;
  email: string;
  className: string | null;
  groupName: string | null;
  groupMembers: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  progress: ReturnType<typeof summarizeState>;
  grades: { lkpd: number; eksperimen: number; produk: number; presentasi: number };
  average: number;
  appreciationNote: string;
  guidance: string;
  stateUpdatedAt: string | null;
  stateJson: string | null;
}

function buildStudentInternal(params: {
  id: string;
  schoolId: string | null;
  classId: string | null;
  name: string;
  email: string;
  className: string | null;
  groupName: string | null;
  groupMembers: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  stateDoc: ModuleStateDoc | null;
  gradeDoc: GradeDoc | null;
}): StudentInternal {
  const grades = {
    lkpd: params.gradeDoc?.lkpd ?? 0,
    eksperimen: params.gradeDoc?.eksperimen ?? 0,
    produk: params.gradeDoc?.produk ?? 0,
    presentasi: params.gradeDoc?.presentasi ?? 0,
  };
  const average = Math.round(
    (grades.lkpd + grades.eksperimen + grades.produk + grades.presentasi) / 4,
  );
  const stateJson = params.stateDoc?.stateJson ?? null;
  return {
    id: params.id,
    schoolId: params.schoolId,
    classId: params.classId,
    name: params.name,
    email: params.email,
    className: params.className,
    groupName: params.groupName,
    groupMembers: params.groupMembers,
    isActive: params.isActive,
    lastLoginAt: params.lastLoginAt,
    progress: summarizeState(stateJson),
    grades,
    average,
    appreciationNote: params.gradeDoc?.appreciationNote ?? '',
    guidance: params.gradeDoc?.guidance ?? '',
    stateUpdatedAt: params.stateDoc?.updatedAt ?? null,
    stateJson,
  };
}

function publicStudent(student: StudentInternal) {
  const { stateJson: _stateJson, schoolId: _schoolId, classId: _classId, ...rest } = student;
  void _stateJson;
  void _schoolId;
  void _classId;
  return rest;
}

async function safeGetDocData<T>(collectionName: string, id: string): Promise<T | null> {
  try {
    const snap = await getDoc(doc(db(), collectionName, id));
    return snap.exists() ? (snap.data() as T) : null;
  } catch {
    return null;
  }
}

async function loadStudentInternalForViewer(
  ctx: ProfileCtx,
  studentId: string,
): Promise<StudentInternal | null> {
  if (ctx.profile.role === 'superadmin') {
    const userSnap = await getDoc(doc(db(), 'users', studentId));
    if (!userSnap.exists()) return null;
    const user = userSnap.data() as UserDoc;
    if (user.role !== 'siswa') return null;
    const [stateDoc, gradeDoc] = await Promise.all([
      safeGetDocData<ModuleStateDoc>('moduleStates', studentId),
      safeGetDocData<GradeDoc>('grades', studentId),
    ]);
    return buildStudentInternal({
      id: studentId,
      schoolId: user.schoolId,
      classId: user.classId,
      name: user.name,
      email: user.email,
      className: user.className,
      groupName: user.groupName,
      groupMembers: user.groupMembers,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      stateDoc,
      gradeDoc,
    });
  }
  if (!ctx.profile.schoolId) return null;
  const school = await getSchoolCtx(ctx.profile.schoolId);
  if (!school) return null;
  const classes = await fetchClasses(school);
  for (const cls of classes) {
    const dirSnap = await getDoc(
      doc(db(), 'schools', school.id, 'classes', cls.id, 'students', studentId),
    );
    if (!dirSnap.exists()) continue;
    const dir = dirSnap.data() as DirectoryStudentDoc;
    const [stateDoc, gradeDoc] = await Promise.all([
      safeGetDocData<ModuleStateDoc>('moduleStates', studentId),
      safeGetDocData<GradeDoc>('grades', studentId),
    ]);
    return buildStudentInternal({
      id: studentId,
      schoolId: dir.schoolId,
      classId: dir.classId,
      name: dir.name,
      email: dir.email,
      className: dir.className,
      groupName: dir.groupName,
      groupMembers: dir.groupMembers,
      isActive: dir.isActive,
      lastLoginAt: dir.lastLoginAt,
      stateDoc,
      gradeDoc,
    });
  }
  return null;
}

async function loadStudentsForViewer(ctx: ProfileCtx): Promise<StudentInternal[]> {
  if (ctx.profile.role === 'superadmin') {
    const users = await fetchAllUsers();
    const [statesSnap, gradesSnap] = await Promise.all([
      getDocs(collection(db(), 'moduleStates')),
      getDocs(collection(db(), 'grades')),
    ]);
    const stateMap = new Map<string, ModuleStateDoc>();
    for (const item of statesSnap.docs) stateMap.set(item.id, item.data() as ModuleStateDoc);
    const gradeMap = new Map<string, GradeDoc>();
    for (const item of gradesSnap.docs) gradeMap.set(item.id, item.data() as GradeDoc);

    return users
      .filter((item) => item.data.role === 'siswa')
      .map((item) =>
        buildStudentInternal({
          id: item.id,
          schoolId: item.data.schoolId,
          classId: item.data.classId,
          name: item.data.name,
          email: item.data.email,
          className: item.data.className,
          groupName: item.data.groupName,
          groupMembers: item.data.groupMembers,
          isActive: item.data.isActive,
          lastLoginAt: item.data.lastLoginAt,
          stateDoc: stateMap.get(item.id) ?? null,
          gradeDoc: gradeMap.get(item.id) ?? null,
        }),
      )
      .sort((a, b) => (a.className ?? '').localeCompare(b.className ?? '') || a.name.localeCompare(b.name));
  }

  if (!ctx.profile.schoolId) return [];
  const school = await getSchoolCtx(ctx.profile.schoolId);
  if (!school) return [];
  const classes = await fetchClasses(school);
  const result: StudentInternal[] = [];
  for (const cls of classes) {
    const students = await fetchStudentsInClass(school.id, cls.id);
    for (const student of students) {
      const [stateDoc, gradeDoc] = await Promise.all([
        safeGetDocData<ModuleStateDoc>('moduleStates', student.id),
        safeGetDocData<GradeDoc>('grades', student.id),
      ]);
      result.push(
        buildStudentInternal({
          id: student.id,
          schoolId: student.data.schoolId,
          classId: student.data.classId,
          name: student.data.name,
          email: student.data.email,
          className: student.data.className,
          groupName: student.data.groupName,
          groupMembers: student.data.groupMembers,
          isActive: student.data.isActive,
          lastLoginAt: student.data.lastLoginAt,
          stateDoc,
          gradeDoc,
        }),
      );
    }
  }
  return result.sort(
    (a, b) => (a.className ?? '').localeCompare(b.className ?? '') || a.name.localeCompare(b.name),
  );
}

async function buildDirectoryResponse(
  ctx: ProfileCtx,
  classNameFilter: string,
): Promise<Record<string, unknown>> {
  interface DirClass {
    schoolId: string;
    className: string;
    students: DirectoryStudentDoc[];
    groups: { id: string; data: GroupDoc }[];
  }
  const blocks: DirClass[] = [];
  const allClassNames: string[] = [];
  const filter = classNameFilter.trim().toLowerCase();

  if (ctx.profile.role === 'siswa') {
    if (!ctx.profile.schoolId || !ctx.profile.classId) {
      return {
        className: ctx.profile.className,
        students: [],
        groups: [],
        classes: ctx.profile.className ? [ctx.profile.className] : [],
      };
    }
    const [students, groups] = await Promise.all([
      fetchStudentsInClass(ctx.profile.schoolId, ctx.profile.classId),
      fetchGroupsInClass(ctx.profile.schoolId, ctx.profile.classId),
    ]);
    blocks.push({
      schoolId: ctx.profile.schoolId,
      className: ctx.profile.className ?? '',
      students: students.map((item) => item.data),
      groups,
    });
    allClassNames.push(...(ctx.profile.className ? [ctx.profile.className] : []));
    return assembleDirectory(blocks, allClassNames, ctx.profile.className, ctx.profile.className);
  }

  const schools =
    ctx.profile.role === 'guru'
      ? ctx.profile.schoolId
        ? await getSchoolCtx(ctx.profile.schoolId).then((item) => (item ? [item] : []))
        : []
      : await fetchSchools();

  for (const school of schools) {
    const classes = await fetchClasses(school);
    for (const cls of classes) {
      allClassNames.push(cls.data.name);
      if (filter && cls.data.name.trim().toLowerCase() !== filter) continue;
      const [students, groups] = await Promise.all([
        fetchStudentsInClass(school.id, cls.id),
        fetchGroupsInClass(school.id, cls.id),
      ]);
      blocks.push({
        schoolId: school.id,
        className: cls.data.name,
        students: students.map((item) => item.data),
        groups,
      });
    }
  }
  return assembleDirectory(blocks, allClassNames, classNameFilter || null, null);
}

function assembleDirectory(
  blocks: {
    schoolId: string;
    className: string;
    students: DirectoryStudentDoc[];
    groups: { id: string; data: GroupDoc }[];
  }[],
  allClassNames: string[],
  requestedClassName: string | null,
  forcedClassName: string | null,
): Record<string, unknown> {
  const activeStudents: DirectoryStudentDoc[] = [];
  const groupMap = new Map<string, { name: string; className: string; members: string[]; memberIds: string[] }>();

  for (const block of blocks) {
    const students = block.students.filter(
      (student) => student.approvalStatus === 'approved' && student.isActive,
    );
    activeStudents.push(...students);

    for (const group of block.groups) {
      const groupName = group.data.name.trim();
      if (!groupName) continue;
      const key = `${block.schoolId}::${block.className}::${groupName.toLowerCase()}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, { name: groupName, className: block.className, members: [], memberIds: [] });
      }
      const entry = groupMap.get(key) as {
        name: string;
        className: string;
        members: string[];
        memberIds: string[];
      };
      const addMember = (name: string) => {
        if (name && !entry.members.some((item) => item.toLowerCase() === name.toLowerCase())) {
          entry.members.push(name);
        }
      };
      for (const member of splitMembers(group.data.members)) addMember(member);
      for (const student of students) {
        if ((student.groupName ?? '').trim().toLowerCase() === groupName.toLowerCase()) {
          addMember(student.name);
        }
      }
      for (const student of students) {
        if (
          entry.members.some((member) => member.toLowerCase() === student.name.toLowerCase()) &&
          !entry.memberIds.includes(student.id)
        ) {
          entry.memberIds.push(student.id);
        }
      }
    }
  }

  const wantedClass = forcedClassName ?? requestedClassName;
  const groups = [...groupMap.values()]
    .filter((group) => !wantedClass || group.className === wantedClass)
    .map((group) => ({
      name: group.name,
      className: group.className,
      members: group.members,
      memberIds: group.memberIds,
      memberCount: group.members.length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return {
    className: forcedClassName ?? requestedClassName,
    students: activeStudents.map((student) => ({
      id: student.id,
      name: student.name,
      className: student.className,
      groupName: student.groupName,
    })),
    groups,
    classes: [...new Set(allClassNames.filter(Boolean))],
  };
}

async function loginHandler(body: unknown) {
  ensureFirebase();
  const payload = payloadOf(body);
  const email = readString(payload.email).toLowerCase();
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!email || !password) {
    throw new ApiError(422, 'Data yang dikirim tidak valid.', [
      { path: 'email', message: 'Email dan password wajib diisi.' },
    ]);
  }
  const auth = getFirebaseAuth();
  let credential;
  try {
    credential = await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? '';
    if (code === 'auth/user-disabled') {
      throw new ApiError(403, 'Akun Anda dinonaktifkan. Hubungi administrator.');
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      throw new ApiError(401, 'Email atau password salah.');
    }
    throw error;
  }

  const uid = credential.user.uid;
  const snap = await getDoc(doc(db(), 'users', uid));
  if (!snap.exists()) {
    await signOut(auth).catch(() => undefined);
    throw new ApiError(401, 'Akun tidak ditemukan.');
  }
  const user = snap.data() as UserDoc;
  if (user.approvalStatus === 'pending' || user.approvalStatus === 'rejected' || !user.isActive) {
    await signOut(auth).catch(() => undefined);
    assertPendingBlocked(user);
  }

  const now = nowIso();
  await updateDoc(doc(db(), 'users', uid), { lastLoginAt: now }).catch(() => undefined);
  if (user.role === 'siswa' && user.schoolId && user.classId) {
    await setDoc(
      doc(db(), 'schools', user.schoolId, 'classes', user.classId, 'students', uid),
      { lastLoginAt: now },
      { merge: true },
    ).catch(() => undefined);
  }
  await logAudit('auth.login', user.role, `Login berhasil sebagai ${user.role}`);
  return {
    token: await credential.user.getIdToken(),
    user: mapUser(uid, { ...user, lastLoginAt: now }),
  };
}

async function registerHandler(body: unknown) {
  ensureFirebase();
  const payload = payloadOf(body);
  const name = readString(payload.name);
  const email = readString(payload.email).toLowerCase();
  const password = typeof payload.password === 'string' ? payload.password : '';
  const role = readString(payload.role);
  if (name.length < 3) throw invalid('name', 'Nama minimal 3 karakter.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw invalid('email', 'Format email tidak valid.');
  if (password.length < 8) throw invalid('password', 'Password minimal 8 karakter.');
  if (role !== 'siswa' && role !== 'guru') {
    throw invalid('role', 'Pendaftaran hanya untuk siswa atau guru.');
  }

  let schoolId: string | null = null;
  let classId: string | null = null;
  let className: string | null = null;
  let groupName: string | null = null;
  let groupMembers: string | null = null;

  if (role === 'guru') {
    const schoolCode = readString(payload.schoolCode);
    if (!schoolCode) throw new ApiError(400, 'Kode sekolah wajib diisi untuk pendaftaran guru.');
    const school = await resolveSchoolCode(schoolCode);
    if (!school) throw new ApiError(400, 'Kode sekolah tidak ditemukan atau sekolah tidak aktif.');
    schoolId = school.id;
  } else {
    const classCode = readString(payload.classCode);
    if (!classCode) throw new ApiError(400, 'Kode kelas wajib diisi untuk pendaftaran siswa.');
    const cls = await resolveClassCode(classCode);
    if (!cls) throw new ApiError(400, 'Kode kelas tidak ditemukan atau kelas tidak aktif.');
    schoolId = cls.schoolId;
    classId = cls.classId;
    className = cls.className;
    groupName = readString(payload.groupName) || null;
    groupMembers = normalizeMembers(readString(payload.groupMembers)) || null;
  }

  const auth = getFirebaseAuth();
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, email, password);
  } catch (error) {
    throw mapFirebaseError(error);
  }
  const uid = credential.user.uid;
  const createdAt = nowIso();
  const userDoc: UserDoc = {
    email,
    name,
    role: role as Role,
    schoolId,
    classId,
    className,
    groupName,
    groupMembers,
    isActive: true,
    approvalStatus: 'pending',
    createdAt,
    lastLoginAt: null,
  };

  try {
    await setDoc(doc(db(), 'users', uid), userDoc);
    if (role === 'siswa' && schoolId && classId && className) {
      await setDoc(doc(db(), 'schools', schoolId, 'classes', classId, 'students', uid), {
        id: uid,
        name,
        email,
        schoolId,
        classId,
        className,
        groupName,
        groupMembers,
        isActive: true,
        approvalStatus: 'pending',
        lastLoginAt: null,
      });
    }
    await logAudit(
      'auth.register',
      role,
      `Pendaftaran akun baru sebagai ${role} (menunggu persetujuan super admin)`,
      { id: uid, email },
    );
  } catch (error) {
    await signOut(auth).catch(() => undefined);
    throw mapFirebaseError(error);
  }
  await signOut(auth).catch(() => undefined);
  return {
    user: mapUser(uid, userDoc),
    requiresApproval: true,
    message:
      'Pendaftaran berhasil dikirim. Akun Anda menunggu persetujuan super admin sebelum dapat digunakan.',
  };
}

async function authMeHandler() {
  ensureFirebase();
  const auth = getFirebaseAuth();
  await auth.authStateReady();
  if (!auth.currentUser) throw new ApiError(401, 'Token autentikasi tidak ditemukan.');
  const ctx = await requireProfile();
  return { user: mapUser(ctx.uid, ctx.profile) };
}

async function changePasswordHandler(body: unknown) {
  ensureFirebase();
  const ctx = await requireProfile();
  const payload = payloadOf(body);
  const currentPassword = typeof payload.currentPassword === 'string' ? payload.currentPassword : '';
  const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
  if (!currentPassword) throw invalid('currentPassword', 'Password lama wajib diisi.');
  if (newPassword.length < 8) throw invalid('newPassword', 'Password baru minimal 8 karakter.');
  const firebaseUser = getFirebaseAuth().currentUser;
  if (!firebaseUser || !firebaseUser.email) throw new ApiError(401, 'Sesi tidak valid.');
  const credential = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
  try {
    await reauthenticateWithCredential(firebaseUser, credential);
    await updatePassword(firebaseUser, newPassword);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      throw new ApiError(400, 'Password lama tidak sesuai.');
    }
    throw mapFirebaseError(error);
  }
  await logAudit('auth.change_password', ctx.profile.email);
  return { message: 'Password berhasil diperbarui.' };
}

async function moduleStateGet() {
  const ctx = await requireProfile();
  const snap = await getDoc(doc(db(), 'moduleStates', ctx.uid));
  if (!snap.exists()) return { state: null, updatedAt: null };
  const data = snap.data() as ModuleStateDoc;
  let state: Record<string, unknown> | null = null;
  try {
    state = data.stateJson ? (JSON.parse(data.stateJson) as Record<string, unknown>) : null;
  } catch {
    state = null;
  }
  return { state, updatedAt: data.updatedAt ?? null };
}

async function moduleStatePut(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'siswa');
  const payload = payloadOf(body);
  const state = payload.state;
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw invalid('state', 'State modul tidak valid.');
  }
  const updatedAt = nowIso();
  await setDoc(doc(db(), 'moduleStates', ctx.uid), {
    schoolId: ctx.profile.schoolId,
    classId: ctx.profile.classId,
    stateJson: JSON.stringify(state),
    updatedAt,
  });
  return { message: 'Progres belajar tersimpan.', updatedAt };
}

async function moduleStateDelete() {
  const ctx = await requireProfile();
  requireRole(ctx, 'siswa');
  await deleteDoc(doc(db(), 'moduleStates', ctx.uid));
  await logAudit('module.reset', ctx.profile.email, 'Siswa mereset progres modul');
  return { message: 'Progres belajar berhasil direset.' };
}

async function moduleStateByStudent(studentId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru', 'superadmin');
  const student = await loadStudentInternalForViewer(ctx, studentId);
  if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');
  const stateDoc = await safeGetDocData<ModuleStateDoc>('moduleStates', studentId);
  let state: Record<string, unknown> | null = null;
  if (stateDoc?.stateJson) {
    try {
      state = JSON.parse(stateDoc.stateJson) as Record<string, unknown>;
    } catch {
      state = null;
    }
  }
  return {
    student: {
      id: student.id,
      name: student.name,
      email: student.email,
      className: student.className,
    },
    state,
    updatedAt: stateDoc?.updatedAt ?? null,
  };
}

async function meGradesHandler() {
  const ctx = await requireProfile();
  requireRole(ctx, 'siswa');
  const grade = await safeGetDocData<GradeDoc>('grades', ctx.uid);
  return {
    grades: {
      lkpd: grade?.lkpd ?? 0,
      eksperimen: grade?.eksperimen ?? 0,
      produk: grade?.produk ?? 0,
      presentasi: grade?.presentasi ?? 0,
    },
    appreciationNote: grade?.appreciationNote ?? '',
    guidance: grade?.guidance ?? '',
    updatedAt: grade?.updatedAt ?? null,
    graded: Boolean(grade?.updatedBy),
  };
}

async function meProgressHandler() {
  const ctx = await requireProfile();
  requireRole(ctx, 'siswa');
  const snap = await getDoc(doc(db(), 'moduleStates', ctx.uid));
  if (!snap.exists()) return { state: null, updatedAt: null };
  const data = snap.data() as ModuleStateDoc;
  let state: Record<string, unknown> | null = null;
  try {
    state = data.stateJson ? (JSON.parse(data.stateJson) as Record<string, unknown>) : null;
  } catch {
    state = null;
  }
  return { state, updatedAt: data.updatedAt ?? null };
}

async function meProfileHandler(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'siswa');
  const payload = payloadOf(body);
  const groupName = readString(payload.groupName);
  let groupMembers = normalizeMembers(readString(payload.groupMembers));
  if (groupName && !groupMembers) groupMembers = ctx.profile.name;
  if (groupName && !groupMembers.toLowerCase().includes(ctx.profile.name.toLowerCase())) {
    groupMembers = normalizeMembers([ctx.profile.name, groupMembers]);
  }
  const nextUser: UserDoc = {
    ...ctx.profile,
    groupName: groupName || null,
    groupMembers: groupMembers || null,
  };
  await updateDoc(doc(db(), 'users', ctx.uid), {
    groupName: nextUser.groupName,
    groupMembers: nextUser.groupMembers,
  });
  if (ctx.profile.schoolId && ctx.profile.classId) {
    await setDoc(
      doc(db(), 'schools', ctx.profile.schoolId, 'classes', ctx.profile.classId, 'students', ctx.uid),
      { groupName: nextUser.groupName, groupMembers: nextUser.groupMembers },
      { merge: true },
    ).catch(() => undefined);
    if (groupName) {
      await ensureGroupDoc(ctx.profile.schoolId, ctx.profile.classId, groupName, groupMembers);
    }
  }
  await logAudit(
    'siswa.update_profile',
    groupName || null,
    `Kelas ${ctx.profile.className || '-'} · ${groupMembers || 'tanpa anggota'}`,
  );
  return { user: mapUser(ctx.uid, nextUser), message: 'Identitas kelompok tersimpan.' };
}

async function directoryHandler(className: string) {
  const ctx = await requireProfile();
  return buildDirectoryResponse(ctx, className);
}

async function guruStudentsHandler(className: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru', 'superadmin');
  const students = (await loadStudentsForViewer(ctx)).map(publicStudent);
  const filtered = className
    ? students.filter((student) => student.className === className)
    : students;
  const classes = [
    ...new Set(students.map((student) => student.className).filter(Boolean) as string[]),
  ];
  return { students: filtered, classes };
}

async function guruStudentDetail(studentId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru', 'superadmin');
  const student = await loadStudentInternalForViewer(ctx, studentId);
  if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');
  let state: Record<string, unknown> | null = null;
  if (student.stateJson) {
    try {
      state = JSON.parse(student.stateJson) as Record<string, unknown>;
    } catch {
      state = null;
    }
  }
  return { student: publicStudent(student), state };
}

async function guruGradesSave(studentId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru', 'superadmin');
  const payload = payloadOf(body);
  const scores = ['lkpd', 'eksperimen', 'produk', 'presentasi'] as const;
  const values: Record<string, number> = {};
  for (const key of scores) {
    const raw = payload[key];
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isInteger(num) || num < 0 || num > 100) {
      throw invalid(key, 'Nilai harus berupa bilangan bulat 0-100.');
    }
    values[key] = num;
  }
  const student = await loadStudentInternalForViewer(ctx, studentId);
  if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');
  const existing = await safeGetDocData<GradeDoc>('grades', studentId);
  const now = nowIso();
  await setDoc(
    doc(db(), 'grades', studentId),
    {
      schoolId: student.schoolId,
      classId: student.classId,
      lkpd: values.lkpd,
      eksperimen: values.eksperimen,
      produk: values.produk,
      presentasi: values.presentasi,
      appreciationNote: readString(payload.appreciationNote),
      guidance: existing?.guidance ?? '',
      updatedAt: now,
      updatedBy: ctx.uid,
    },
    { merge: true },
  );
  await logAudit(
    'guru.update_grades',
    studentId,
    `LKPD ${values.lkpd}, Eksperimen ${values.eksperimen}, Produk ${values.produk}, Presentasi ${values.presentasi}`,
  );
  return { message: 'Nilai rubrik berhasil disimpan.' };
}

async function guruGuidanceSave(studentId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru', 'superadmin');
  const payload = payloadOf(body);
  const guidance = readString(payload.guidance);
  if (!guidance) throw invalid('guidance', 'Arahan bimbingan wajib diisi.');
  const student = await loadStudentInternalForViewer(ctx, studentId);
  if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');
  const existing = await safeGetDocData<GradeDoc>('grades', studentId);
  const now = nowIso();
  await setDoc(
    doc(db(), 'grades', studentId),
    {
      schoolId: student.schoolId,
      classId: student.classId,
      lkpd: existing?.lkpd ?? 0,
      eksperimen: existing?.eksperimen ?? 0,
      produk: existing?.produk ?? 0,
      presentasi: existing?.presentasi ?? 0,
      appreciationNote: existing?.appreciationNote ?? '',
      guidance,
      updatedAt: now,
      updatedBy: ctx.uid,
    },
    { merge: true },
  );
  await logAudit('guru.send_guidance', studentId);
  return { message: 'Arahan bimbingan terkirim ke siswa.' };
}

async function guruClassesList() {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru', 'superadmin');
  if (ctx.profile.role === 'guru') {
    if (!ctx.profile.schoolId) {
      return { school: null, classes: [] };
    }
    const school = await getSchoolCtx(ctx.profile.schoolId);
    if (!school) return { school: null, classes: [] };
    const classes = await fetchClasses(school);
    const result = [];
    for (const cls of classes) {
      const students = await fetchStudentsInClass(school.id, cls.id);
      result.push({
        id: cls.id,
        name: cls.data.name,
        code: cls.data.code,
        schoolId: school.id,
        schoolName: school.data.name,
        teacherId: cls.data.teacherId,
        studentCount: students.length,
        createdAt: cls.data.createdAt,
      });
    }
    return {
      school: {
        id: school.id,
        name: school.data.name,
        code: school.data.code,
        isActive: school.data.isActive,
      },
      classes: result.sort((a, b) => a.name.localeCompare(b.name, 'id')),
    };
  }
  const classes = await fetchAllClasses();
  const result = [];
  for (const cls of classes) {
    const students = await fetchStudentsInClass(cls.schoolId, cls.id);
    result.push({
      id: cls.id,
      name: cls.data.name,
      code: cls.data.code,
      schoolId: cls.schoolId,
      schoolName: cls.schoolName,
      teacherId: cls.data.teacherId,
      studentCount: students.length,
      createdAt: cls.data.createdAt,
    });
  }
  return { school: null, classes: result.sort((a, b) => a.name.localeCompare(b.name, 'id')) };
}

async function guruClassCreate(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru');
  if (!ctx.profile.schoolId) {
    throw new ApiError(400, 'Hanya guru yang terdaftar pada sekolah yang dapat membuat kelas.');
  }
  const payload = payloadOf(body);
  const name = readString(payload.name);
  if (name.length < 2) throw invalid('name', 'Nama kelas minimal 2 karakter.');
  const school = await getSchoolCtx(ctx.profile.schoolId);
  if (!school) throw new ApiError(400, 'Sekolah tidak ditemukan.');
  const classes = await fetchClasses(school);
  if (classes.some((item) => item.data.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, 'Kelas dengan nama tersebut sudah ada di sekolah Anda.');
  }
  const created = await createClassRecord({
    school,
    name,
    teacherId: ctx.uid,
  });
  await logAudit('guru.create_class', name, `Kode kelas: ${created.data.code}`);
  return {
    class: {
      id: created.id,
      name: created.data.name,
      code: created.data.code,
      schoolId: school.id,
      schoolName: school.data.name,
      teacherId: created.data.teacherId,
      studentCount: 0,
      createdAt: created.data.createdAt,
    },
  };
}

async function guruClassDelete(classId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'guru');
  if (!ctx.profile.schoolId) {
    throw new ApiError(400, 'Hanya guru yang terdaftar pada sekolah yang dapat menghapus kelas.');
  }
  const cls = await findClassById(classId);
  if (!cls || cls.schoolId !== ctx.profile.schoolId) {
    throw new ApiError(404, 'Kelas tidak ditemukan.');
  }
  const students = await fetchStudentsInClass(cls.schoolId, cls.id);
  if (students.length > 0) {
    throw new ApiError(400, 'Kelas masih memiliki siswa sehingga tidak dapat dihapus.');
  }
  const groups = await fetchGroupsInClass(cls.schoolId, cls.id);
  for (const group of groups) {
    await deleteDoc(doc(db(), 'schools', cls.schoolId, 'classes', cls.id, 'groups', group.id));
  }
  await deleteDoc(doc(db(), 'schools', cls.schoolId, 'classes', cls.id));
  await deleteDoc(doc(db(), 'classCodes', cls.data.code)).catch(() => undefined);
  await logAudit('guru.delete_class', cls.data.name, `Kode kelas: ${cls.data.code}`);
  return { message: 'Kelas berhasil dihapus.' };
}

async function adminUsersList(searchParams: URLSearchParams) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const roleFilter = searchParams.get('role') ?? '';
  const statusFilter = searchParams.get('status') ?? '';
  const approvalFilter = searchParams.get('approval') ?? '';
  const q = (searchParams.get('q') ?? '').trim().toLowerCase();

  const [users, statesSnap, gradesSnap, schools] = await Promise.all([
    fetchAllUsers(),
    getDocs(collection(db(), 'moduleStates')),
    getDocs(collection(db(), 'grades')),
    fetchSchools(),
  ]);
  const stateMap = new Map<string, string>();
  for (const item of statesSnap.docs) {
    stateMap.set(item.id, (item.data() as ModuleStateDoc).stateJson ?? '');
  }
  const gradeMap = new Map<string, GradeDoc>();
  for (const item of gradesSnap.docs) gradeMap.set(item.id, item.data() as GradeDoc);
  const schoolMap = new Map<string, string>();
  for (const school of schools) schoolMap.set(school.id, school.data.name);

  const counts = { semua: users.length, siswa: 0, guru: 0, superadmin: 0, pending: 0, rejected: 0 };
  for (const item of users) {
    counts[item.data.role] += 1;
    if (item.data.approvalStatus === 'pending') counts.pending += 1;
    if (item.data.approvalStatus === 'rejected') counts.rejected += 1;
  }

  const filtered = users.filter((item) => {
    const u = item.data;
    if (roleFilter && u.role !== roleFilter) return false;
    if (statusFilter === 'active' && !u.isActive) return false;
    if (statusFilter === 'inactive' && u.isActive) return false;
    if (approvalFilter && u.approvalStatus !== approvalFilter) return false;
    if (q) {
      const haystack = `${u.name} ${u.email} ${u.groupName ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const rank = (status: ApprovalStatus) =>
      status === 'pending' ? 0 : status === 'rejected' ? 1 : 2;
    const diff = rank(a.data.approvalStatus) - rank(b.data.approvalStatus);
    if (diff !== 0) return diff;
    if (a.data.role !== b.data.role) return a.data.role.localeCompare(b.data.role);
    return a.data.name.localeCompare(b.data.name, 'id');
  });

  const usersPayload = filtered.map((item) => {
    const grade = gradeMap.get(item.id);
    return {
      ...mapUser(item.id, item.data),
      schoolName: item.data.schoolId ? (schoolMap.get(item.data.schoolId) ?? null) : null,
      progress: summarizeState(stateMap.get(item.id) ?? null),
      grades:
        item.data.role === 'siswa'
          ? {
              lkpd: grade?.lkpd ?? 0,
              eksperimen: grade?.eksperimen ?? 0,
              produk: grade?.produk ?? 0,
              presentasi: grade?.presentasi ?? 0,
            }
          : null,
    };
  });

  return { users: usersPayload, total: usersPayload.length, counts };
}

async function adminUserCreate(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const name = readString(payload.name);
  const email = readString(payload.email).toLowerCase();
  const password = typeof payload.password === 'string' ? payload.password : '';
  const role = readString(payload.role) as Role;
  if (name.length < 2) throw invalid('name', 'Nama minimal 2 karakter.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw invalid('email', 'Format email tidak valid.');
  if (password.length < 8) throw invalid('password', 'Password minimal 8 karakter.');
  if (!['siswa', 'guru', 'superadmin'].includes(role)) throw invalid('role', 'Peran tidak valid.');

  const users = await fetchAllUsers();
  if (users.some((item) => item.data.email.toLowerCase() === email)) {
    throw new ApiError(409, 'Email sudah terdaftar.');
  }

  let schoolId: string | null = null;
  let classId: string | null = null;
  let className: string | null = null;
  let groupName: string | null = null;
  let groupMembers: string | null = null;
  const isStudent = role === 'siswa';
  if (isStudent) {
    const placement = await resolveStudentPlacement(
      readString(payload.schoolId),
      readString(payload.classId),
      readString(payload.className),
    );
    schoolId = placement.schoolId;
    classId = placement.classId;
    className = placement.className;
    groupName = readString(payload.groupName) || null;
    groupMembers = normalizeMembers(readString(payload.groupMembers)) || null;
  } else if (role === 'guru' && readString(payload.schoolId)) {
    const school = await getSchoolCtx(readString(payload.schoolId));
    if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
    schoolId = school.id;
  }

  if (isStudent && groupName) {
    let members = groupMembers ?? '';
    if (!members.toLowerCase().includes(name.toLowerCase())) {
      members = normalizeMembers([name, members]);
    }
    groupMembers = members;
  }

  let uid: string;
  try {
    uid = await createAuthUserViaSecondary(email, password);
  } catch (error) {
    throw mapFirebaseError(error);
  }
  const createdAt = nowIso();
  const userDoc: UserDoc = {
    email,
    name,
    role,
    schoolId,
    classId,
    className,
    groupName,
    groupMembers,
    isActive: readBool(payload.isActive) ?? true,
    approvalStatus: 'approved',
    createdAt,
    lastLoginAt: null,
  };
  await setDoc(doc(db(), 'users', uid), userDoc);
  await syncDirectoryDoc(uid, userDoc);
  if (isStudent && schoolId && classId && groupName && groupMembers) {
    await ensureGroupDoc(schoolId, classId, groupName, groupMembers);
  }
  await logAudit('admin.create_user', email, `Role: ${role}`);
  return { user: mapUser(uid, userDoc) };
}

async function adminUserUpdate(userId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const targetSnap = await getDoc(doc(db(), 'users', userId));
  if (!targetSnap.exists()) throw new ApiError(404, 'Pengguna tidak ditemukan.');
  const target = targetSnap.data() as UserDoc;

  const nextRole = (readString(payload.role) || target.role) as Role;
  const willBeRejected = payload.approvalStatus === 'rejected';
  const nextActive =
    willBeRejected
      ? false
      : payload.approvalStatus === 'approved' && payload.isActive === undefined
        ? true
        : payload.isActive === undefined
          ? target.isActive
          : readBool(payload.isActive) ?? target.isActive;

  if (target.role === 'superadmin' && (nextRole !== 'superadmin' || !nextActive)) {
    const others = await fetchAllUsers();
    const activeOthers = others.filter(
      (item) =>
        item.id !== userId &&
        item.data.role === 'superadmin' &&
        item.data.isActive &&
        item.data.approvalStatus === 'approved',
    );
    if (activeOthers.length === 0) {
      throw new ApiError(400, 'Minimal harus ada satu akun super admin yang aktif.');
    }
  }
  if (userId === ctx.uid && !nextActive) {
    throw new ApiError(400, 'Anda tidak dapat menonaktifkan akun sendiri.');
  }

  const next: UserDoc = { ...target };
  if (payload.name !== undefined) next.name = readString(payload.name);
  if (payload.role !== undefined) next.role = nextRole;
  if (payload.approvalStatus !== undefined) {
    next.approvalStatus = readString(payload.approvalStatus) as ApprovalStatus;
  }
  next.isActive = nextActive;

  if (nextRole === 'siswa') {
    if (payload.classId !== undefined && readString(payload.classId)) {
      const placement = await resolveStudentPlacement(
        readString(payload.schoolId) || target.schoolId || '',
        readString(payload.classId),
        '',
      );
      next.schoolId = placement.schoolId;
      next.classId = placement.classId;
      next.className = placement.className;
    } else if (payload.className !== undefined) {
      if (readString(payload.className)) {
        const placement = await resolveStudentPlacement(
          readString(payload.schoolId) || target.schoolId || '',
          '',
          readString(payload.className),
        );
        next.schoolId = placement.schoolId;
        next.classId = placement.classId;
        next.className = placement.className;
      } else {
        next.classId = null;
        next.className = null;
      }
    } else if (payload.schoolId !== undefined) {
      const schoolId = readString(payload.schoolId);
      if (schoolId) {
        const school = await getSchoolCtx(schoolId);
        if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
        next.schoolId = school.id;
      } else {
        next.schoolId = null;
      }
    }
    if (payload.groupName !== undefined) next.groupName = readString(payload.groupName) || null;
    if (payload.groupMembers !== undefined) {
      next.groupMembers = normalizeMembers(readString(payload.groupMembers)) || null;
    }
  } else {
    next.classId = null;
    next.className = null;
    next.groupName = null;
    next.groupMembers = null;
    if (nextRole === 'guru') {
      if (payload.schoolId !== undefined) {
        const schoolId = readString(payload.schoolId);
        if (schoolId) {
          const school = await getSchoolCtx(schoolId);
          if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
          next.schoolId = school.id;
        } else {
          next.schoolId = null;
        }
      }
    } else {
      next.schoolId = null;
    }
  }

  await setDoc(doc(db(), 'users', userId), next, { merge: true });
  await syncDirectoryDoc(userId, next, {
    schoolId: target.schoolId,
    classId: target.classId,
  });

  const wantsReset =
    payload.sendPasswordReset === true ||
    (typeof payload.password === 'string' && payload.password.length >= 8);
  if (wantsReset) {
    await sendPasswordResetEmail(getFirebaseAuth(), target.email).catch(() => undefined);
  }

  if (next.schoolId !== target.schoolId || next.classId !== target.classId || next.role !== 'siswa') {
    for (const collectionName of ['moduleStates', 'grades']) {
      const snap = await getDoc(doc(db(), collectionName, userId));
      if (snap.exists() && next.role === 'siswa') {
        await updateDoc(doc(db(), collectionName, userId), {
          schoolId: next.schoolId,
          classId: next.classId,
        }).catch(() => undefined);
      }
    }
  }

  if (
    next.role === 'siswa' &&
    next.schoolId &&
    next.classId &&
    next.groupName &&
    next.groupName.trim()
  ) {
    let members = normalizeMembers(next.groupMembers);
    if (!members.toLowerCase().includes(next.name.toLowerCase())) {
      members = normalizeMembers([next.name, members]);
    }
    await ensureGroupDoc(next.schoolId, next.classId, next.groupName.trim(), members);
  }

  await logAudit(
    'admin.update_user',
    target.email,
    `Peran: ${next.role}${wantsReset ? ' · reset password via email' : ''}`,
  );
  return { user: mapUser(userId, next) };
}

async function adminUserDelete(userId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const snap = await getDoc(doc(db(), 'users', userId));
  if (!snap.exists()) throw new ApiError(404, 'Pengguna tidak ditemukan.');
  const target = snap.data() as UserDoc;
  if (userId === ctx.uid) throw new ApiError(400, 'Anda tidak dapat menghapus akun sendiri.');
  if (target.role === 'superadmin' && target.isActive) {
    const users = await fetchAllUsers();
    const others = users.filter(
      (item) =>
        item.id !== userId &&
        item.data.role === 'superadmin' &&
        item.data.isActive &&
        item.data.approvalStatus === 'approved',
    );
    if (others.length === 0) {
      throw new ApiError(400, 'Minimal harus ada satu akun super admin yang aktif.');
    }
  }

  const batch = writeBatch(db());
  if (target.role === 'siswa' && target.schoolId && target.classId) {
    batch.delete(
      doc(db(), 'schools', target.schoolId, 'classes', target.classId, 'students', userId),
    );
  }
  batch.delete(doc(db(), 'moduleStates', userId));
  batch.delete(doc(db(), 'grades', userId));
  batch.delete(doc(db(), 'users', userId));
  await batch.commit();

  await logAudit('admin.delete_user', target.email, `Role: ${target.role}`);
  return { message: 'Pengguna berhasil dihapus.' };
}

async function adminUserApprove(userId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const snap = await getDoc(doc(db(), 'users', userId));
  if (!snap.exists()) throw new ApiError(404, 'Pengguna tidak ditemukan.');
  const target = snap.data() as UserDoc;
  if (target.approvalStatus === 'approved' && target.isActive) {
    return { user: mapUser(userId, target), message: 'Akun ini sudah disetujui dan aktif.' };
  }
  const next: UserDoc = { ...target, approvalStatus: 'approved', isActive: true };
  await setDoc(doc(db(), 'users', userId), next, { merge: true });
  await syncDirectoryDoc(userId, next, {
    schoolId: target.schoolId,
    classId: target.classId,
  });
  await logAudit('admin.approve_user', target.email, `${target.name} (${target.role}) disetujui`);
  return {
    user: mapUser(userId, next),
    message: `Akun ${target.name} diterima dan sudah dapat login.`,
  };
}

async function adminUserReject(userId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const reason = readString(payload.reason);
  const snap = await getDoc(doc(db(), 'users', userId));
  if (!snap.exists()) throw new ApiError(404, 'Pengguna tidak ditemukan.');
  const target = snap.data() as UserDoc;
  if (userId === ctx.uid) throw new ApiError(400, 'Anda tidak dapat menolak akun sendiri.');
  if (target.role === 'superadmin') throw new ApiError(400, 'Akun super admin tidak dapat ditolak.');
  const next: UserDoc = { ...target, approvalStatus: 'rejected', isActive: false };
  await setDoc(doc(db(), 'users', userId), next, { merge: true });
  await syncDirectoryDoc(userId, next, {
    schoolId: target.schoolId,
    classId: target.classId,
  });
  await logAudit(
    'admin.reject_user',
    target.email,
    reason ? `${target.name} (${target.role}) ditolak — ${reason}` : `${target.name} (${target.role}) ditolak`,
  );
  return { user: mapUser(userId, next), message: `Pendaftaran ${target.name} ditolak.` };
}

async function serializeSchools(schools: SchoolCtx[], users: { id: string; data: UserDoc }[]) {
  const result = [];
  for (const school of schools) {
    const classes = await fetchClasses(school);
    result.push({
      id: school.id,
      name: school.data.name,
      code: school.data.code,
      isActive: school.data.isActive,
      createdAt: school.data.createdAt,
      classCount: classes.length,
      teacherCount: users.filter(
        (item) => item.data.role === 'guru' && item.data.schoolId === school.id,
      ).length,
      studentCount: users.filter(
        (item) => item.data.role === 'siswa' && item.data.schoolId === school.id,
      ).length,
    });
  }
  return result;
}

async function adminSchoolsList() {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const [schools, users] = await Promise.all([fetchSchools(), fetchAllUsers()]);
  return { schools: await serializeSchools(schools, users) };
}

async function adminSchoolCreate(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const name = readString(payload.name);
  if (name.length < 2) throw invalid('name', 'Nama sekolah minimal 2 karakter.');
  const schools = await fetchSchools();
  if (schools.some((item) => item.data.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, 'Sekolah dengan nama tersebut sudah terdaftar.');
  }
  let code = readString(payload.code);
  if (code) {
    code = normalizeCode(code);
    if (!isValidCode(code)) {
      throw new ApiError(400, 'Kode sekolah hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).');
    }
    const lookup = await getDoc(doc(db(), 'schoolCodes', code));
    if (lookup.exists()) throw new ApiError(409, 'Kode sekolah sudah dipakai sekolah lain.');
  } else {
    code = await generateUniqueSchoolCode();
  }
  const schoolRef = doc(collection(db(), 'schools'));
  const schoolData: SchoolDoc = { name, code, isActive: true, createdAt: nowIso() };
  await setDoc(schoolRef, schoolData);
  await setDoc(doc(db(), 'schoolCodes', code), { schoolId: schoolRef.id, name, isActive: true });
  await logAudit('admin.create_school', name, `Kode sekolah: ${code}`);
  const users = await fetchAllUsers();
  const serialized = await serializeSchools([{ id: schoolRef.id, data: schoolData }], users);
  return { school: serialized[0] };
}

async function adminSchoolUpdate(schoolId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const school = await getSchoolCtx(schoolId);
  if (!school) throw new ApiError(404, 'Sekolah tidak ditemukan.');
  const schools = await fetchSchools();
  const next: SchoolDoc = { ...school.data };
  if (payload.name !== undefined) {
    const name = readString(payload.name);
    if (name.length < 2) throw invalid('name', 'Nama sekolah minimal 2 karakter.');
    if (schools.some((item) => item.id !== schoolId && item.data.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError(409, 'Nama sekolah sudah dipakai.');
    }
    next.name = name;
  }
  if (payload.code !== undefined) {
    const code = normalizeCode(readString(payload.code));
    if (!isValidCode(code)) {
      throw new ApiError(400, 'Kode sekolah hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).');
    }
    const lookup = await getDoc(doc(db(), 'schoolCodes', code));
    if (lookup.exists() && code !== school.data.code) {
      throw new ApiError(409, 'Kode sekolah sudah dipakai sekolah lain.');
    }
    next.code = code;
  }
  if (payload.isActive !== undefined) next.isActive = readBool(payload.isActive) ?? school.data.isActive;

  await setDoc(doc(db(), 'schools', schoolId), next, { merge: true });
  if (next.code !== school.data.code) {
    await deleteDoc(doc(db(), 'schoolCodes', school.data.code)).catch(() => undefined);
    await setDoc(doc(db(), 'schoolCodes', next.code), {
      schoolId,
      name: next.name,
      isActive: next.isActive,
    });
  } else if (next.name !== school.data.name || next.isActive !== school.data.isActive) {
    await setDoc(
      doc(db(), 'schoolCodes', next.code),
      { schoolId, name: next.name, isActive: next.isActive },
      { merge: true },
    );
  }
  const classes = await fetchClasses({ id: schoolId, data: next });
  for (const cls of classes) {
    await setDoc(
      doc(db(), 'classCodes', cls.data.code),
      { name: cls.data.name, schoolName: next.name, schoolActive: next.isActive },
      { merge: true },
    ).catch(() => undefined);
  }
  await logAudit('admin.update_school', school.data.name, 'Field diperbarui');
  const users = await fetchAllUsers();
  const serialized = await serializeSchools([{ id: schoolId, data: next }], users);
  return { school: serialized[0] };
}

async function adminSchoolDelete(schoolId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const school = await getSchoolCtx(schoolId);
  if (!school) throw new ApiError(404, 'Sekolah tidak ditemukan.');
  const [classes, users] = await Promise.all([fetchClasses(school), fetchAllUsers()]);
  const members = users.filter((item) => item.data.schoolId === schoolId).length;
  if (members > 0 || classes.length > 0) {
    throw new ApiError(
      400,
      'Sekolah masih memiliki guru, siswa, atau kelas. Pindahkan/hapus data terkait terlebih dahulu.',
    );
  }
  await deleteDoc(doc(db(), 'schools', schoolId));
  await deleteDoc(doc(db(), 'schoolCodes', school.data.code)).catch(() => undefined);
  await logAudit('admin.delete_school', school.data.name, `Kode sekolah: ${school.data.code}`);
  return { message: 'Sekolah berhasil dihapus.' };
}

async function adminClassesList() {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const [users, groups] = await Promise.all([
    fetchAllUsers(),
    fetchAllGroups(),
  ]);
  const classes = await fetchAllClasses();
  const teacherMap = new Map<string, string>();
  for (const user of users) teacherMap.set(user.id, user.data.name);
  const result = classes.map((cls) => ({
    id: cls.id,
    name: cls.data.name,
    code: cls.data.code,
    schoolId: cls.schoolId,
    schoolName: cls.schoolName,
    teacherId: cls.data.teacherId,
    teacherName: cls.data.teacherId ? (teacherMap.get(cls.data.teacherId) ?? null) : null,
    studentCount: users.filter(
      (item) => item.data.role === 'siswa' && item.data.classId === cls.id,
    ).length,
    groupCount: groups.filter((group) => group.classId === cls.id).length,
    createdAt: cls.data.createdAt,
  }));
  result.sort(
    (a, b) => a.schoolName.localeCompare(b.schoolName, 'id') || a.name.localeCompare(b.name, 'id'),
  );
  return { classes: result };
}

async function adminClassCreate(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const schoolId = readString(payload.schoolId);
  if (!schoolId) throw invalid('schoolId', 'Sekolah wajib dipilih.');
  const school = await getSchoolCtx(schoolId);
  if (!school) throw invalid('schoolId', 'Sekolah tidak ditemukan.');
  const name = readString(payload.name);
  if (name.length < 2) throw invalid('name', 'Nama kelas minimal 2 karakter.');
  const classes = await fetchClasses(school);
  if (classes.some((item) => item.data.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, 'Kelas dengan nama tersebut sudah ada di sekolah ini.');
  }
  let code = readString(payload.code);
  if (code) {
    code = normalizeCode(code);
    if (!isValidCode(code)) {
      throw new ApiError(400, 'Kode kelas hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).');
    }
    const lookup = await getDoc(doc(db(), 'classCodes', code));
    if (lookup.exists()) throw new ApiError(409, 'Kode kelas sudah dipakai kelas lain.');
  }
  const teacherId = readString(payload.teacherId);
  if (teacherId) await validateTeacherForSchool(teacherId, school.id);
  const created = await createClassRecord({
    school,
    name,
    code: code || undefined,
    teacherId: teacherId || null,
  });
  await logAudit('admin.create_class', name, `Kode kelas: ${created.data.code}`);
  let teacherName: string | null = null;
  if (teacherId) {
    const snap = await getDoc(doc(db(), 'users', teacherId));
    teacherName = snap.exists() ? ((snap.data() as UserDoc).name ?? null) : null;
  }
  return {
    class: {
      id: created.id,
      name: created.data.name,
      code: created.data.code,
      schoolId: school.id,
      schoolName: school.data.name,
      teacherId: created.data.teacherId,
      teacherName,
      studentCount: 0,
      groupCount: 0,
      createdAt: created.data.createdAt,
    },
  };
}

async function adminClassUpdate(classId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const cls = await findClassById(classId);
  if (!cls) throw new ApiError(404, 'Kelas tidak ditemukan.');
  const nextSchoolId = readString(payload.schoolId) || cls.schoolId;
  const nextSchool = nextSchoolId === cls.schoolId ? undefined : await getSchoolCtx(nextSchoolId);
  if (nextSchoolId !== cls.schoolId && !nextSchool) {
    throw invalid('schoolId', 'Sekolah tidak ditemukan.');
  }
  const schoolCtx = nextSchool ?? { id: cls.schoolId, data: (await getSchoolCtx(cls.schoolId))?.data as SchoolDoc };
  const nextName = payload.name !== undefined ? readString(payload.name) : cls.data.name;
  if (payload.name !== undefined && nextName.length < 2) {
    throw invalid('name', 'Nama kelas minimal 2 karakter.');
  }
  const targetClasses = await fetchClasses(schoolCtx);
  if (
    (payload.name !== undefined || nextSchoolId !== cls.schoolId) &&
    targetClasses.some(
      (item) =>
        item.id !== classId && item.data.name.trim().toLowerCase() === nextName.toLowerCase(),
    )
  ) {
    throw new ApiError(409, 'Nama kelas sudah dipakai di sekolah tersebut.');
  }

  let nextCode = cls.data.code;
  if (payload.code !== undefined) {
    nextCode = normalizeCode(readString(payload.code));
    if (!isValidCode(nextCode)) {
      throw new ApiError(400, 'Kode kelas hanya boleh huruf, angka, dan tanda hubung (4-24 karakter).');
    }
    if (nextCode !== cls.data.code) {
      const lookup = await getDoc(doc(db(), 'classCodes', nextCode));
      if (lookup.exists()) throw new ApiError(409, 'Kode kelas sudah dipakai kelas lain.');
    }
  }
  let nextTeacherId = cls.data.teacherId;
  if (payload.teacherId !== undefined) {
    const teacherId = readString(payload.teacherId);
    if (teacherId) {
      await validateTeacherForSchool(teacherId, nextSchoolId);
      nextTeacherId = teacherId;
    } else {
      nextTeacherId = null;
    }
  }

  if (nextSchoolId !== cls.schoolId) {
    const students = await fetchStudentsInClass(cls.schoolId, cls.id);
    const groups = await fetchGroupsInClass(cls.schoolId, cls.id);
    if (students.length > 0 || groups.length > 0) {
      throw new ApiError(
        400,
        'Kelas masih memiliki siswa atau kelompok. Kosongkan kelas terlebih dahulu sebelum memindahkan sekolah.',
      );
    }
  }

  const nextClass: ClassDoc = {
    schoolId: nextSchoolId,
    name: nextName,
    code: nextCode,
    teacherId: nextTeacherId,
    createdAt: cls.data.createdAt,
  };

  if (nextSchoolId !== cls.schoolId) {
    await deleteDoc(doc(db(), 'schools', cls.schoolId, 'classes', cls.id));
    await setDoc(doc(db(), 'schools', nextSchoolId, 'classes', cls.id), nextClass);
    await deleteDoc(doc(db(), 'classCodes', cls.data.code)).catch(() => undefined);
    await setDoc(doc(db(), 'classCodes', nextCode), {
      code: nextCode,
      schoolId: nextSchoolId,
      classId: cls.id,
      name: nextName,
      schoolName: schoolCtx.data.name,
      schoolActive: schoolCtx.data.isActive,
    });
  } else {
    await setDoc(doc(db(), 'schools', cls.schoolId, 'classes', cls.id), nextClass, { merge: true });
    if (nextCode !== cls.data.code) {
      await deleteDoc(doc(db(), 'classCodes', cls.data.code)).catch(() => undefined);
      await setDoc(doc(db(), 'classCodes', nextCode), {
        code: nextCode,
        schoolId: cls.schoolId,
        classId: cls.id,
        name: nextName,
        schoolName: cls.schoolName,
        schoolActive: schoolCtx.data.isActive,
      });
    } else {
      await setDoc(
        doc(db(), 'classCodes', nextCode),
        { name: nextName, schoolName: schoolCtx.data.name, schoolActive: schoolCtx.data.isActive },
        { merge: true },
      ).catch(() => undefined);
    }
  }

  if (nextName !== cls.data.name) {
    const users = await fetchAllUsers();
    const batch = writeBatch(db());
    for (const user of users) {
      if (user.data.role === 'siswa' && user.data.classId === classId) {
        batch.update(doc(db(), 'users', user.id), { className: nextName });
      }
    }
    const students = await fetchStudentsInClass(nextSchoolId, classId);
    for (const student of students) {
      batch.set(
        doc(db(), 'schools', nextSchoolId, 'classes', classId, 'students', student.id),
        { className: nextName },
        { merge: true },
      );
    }
    await batch.commit().catch(() => undefined);
  }

  await logAudit('admin.update_class', cls.data.name, 'Field diperbarui');
  const teacherName = nextTeacherId
    ? await getDoc(doc(db(), 'users', nextTeacherId)).then((snap) =>
        snap.exists() ? ((snap.data() as UserDoc).name ?? null) : null,
      )
    : null;
  return {
    class: {
      id: classId,
      name: nextName,
      code: nextCode,
      schoolId: nextSchoolId,
      schoolName: schoolCtx.data.name,
      teacherId: nextTeacherId,
      teacherName,
      studentCount: 0,
      groupCount: 0,
      createdAt: cls.data.createdAt,
    },
  };
}

async function adminClassDelete(classId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const cls = await findClassById(classId);
  if (!cls) throw new ApiError(404, 'Kelas tidak ditemukan.');
  const students = await fetchStudentsInClass(cls.schoolId, cls.id);
  if (students.length > 0) {
    throw new ApiError(
      400,
      'Kelas masih memiliki siswa sehingga tidak dapat dihapus. Pindahkan siswa terlebih dahulu.',
    );
  }
  const groups = await fetchGroupsInClass(cls.schoolId, cls.id);
  for (const group of groups) {
    await deleteDoc(doc(db(), 'schools', cls.schoolId, 'classes', cls.id, 'groups', group.id));
  }
  await deleteDoc(doc(db(), 'schools', cls.schoolId, 'classes', cls.id));
  await deleteDoc(doc(db(), 'classCodes', cls.data.code)).catch(() => undefined);
  await logAudit('admin.delete_class', cls.data.name, `Kode kelas: ${cls.data.code}`);
  return { message: 'Kelas berhasil dihapus.' };
}

async function adminGroupsList() {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const [groups, users] = await Promise.all([fetchAllGroups(), fetchAllUsers()]);
  return {
    groups: groups
      .map((group) => {
        const members = splitMembers(group.data.members);
        return {
          id: group.id,
          name: group.data.name,
          members,
          memberCount: members.length,
          studentCount: users.filter(
            (user) =>
              user.data.role === 'siswa' &&
              user.data.classId === group.classId &&
              (user.data.groupName ?? '').trim().toLowerCase() === group.data.name.trim().toLowerCase(),
          ).length,
          classId: group.classId,
          className: group.class.data.name,
          schoolId: group.schoolId,
          schoolName: group.class.schoolName,
          createdAt: group.data.createdAt,
          updatedAt: group.data.updatedAt,
        };
      })
      .sort(
        (a, b) =>
          a.schoolName.localeCompare(b.schoolName, 'id') ||
          a.className.localeCompare(b.className, 'id') ||
          a.name.localeCompare(b.name, 'id'),
      ),
  };
}

async function adminGroupCreate(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const classId = readString(payload.classId);
  if (!classId) throw invalid('classId', 'Kelas wajib dipilih.');
  const cls = await findClassById(classId);
  if (!cls) throw invalid('classId', 'Kelas tidak ditemukan.');
  const name = readString(payload.name);
  if (name.length < 2) throw invalid('name', 'Nama kelompok minimal 2 karakter.');
  const groups = await fetchGroupsInClass(cls.schoolId, cls.id);
  if (groups.some((item) => item.data.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, 'Kelompok dengan nama tersebut sudah ada di kelas ini.');
  }
  const ref = doc(collection(db(), 'schools', cls.schoolId, 'classes', cls.id, 'groups'));
  const now = nowIso();
  const data: GroupDoc = {
    schoolId: cls.schoolId,
    classId: cls.id,
    name,
    members: normalizeMembers(readString(payload.members)),
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(ref, data);
  await logAudit('admin.create_group', name, `Kelas: ${cls.data.name}`);
  const members = splitMembers(data.members);
  return {
    group: {
      id: ref.id,
      name,
      members,
      memberCount: members.length,
      studentCount: 0,
      classId: cls.id,
      className: cls.data.name,
      schoolId: cls.schoolId,
      schoolName: cls.schoolName,
      createdAt: now,
      updatedAt: now,
    },
  };
}

async function adminGroupUpdate(groupId: string, body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const group = await findGroupById(groupId);
  if (!group) throw new ApiError(404, 'Kelompok tidak ditemukan.');
  const nextClassId = readString(payload.classId) || group.classId;
  let nextClass = group.class;
  const allUsers = await fetchAllUsers();
  const linkedUsers = allUsers.filter(
    (user) =>
      user.data.role === 'siswa' &&
      user.data.classId === group.classId &&
      (user.data.groupName ?? '').trim().toLowerCase() === group.data.name.trim().toLowerCase(),
  );
  if (nextClassId !== group.classId) {
    if (linkedUsers.length > 0) {
      throw new ApiError(
        400,
        'Kelompok masih memiliki siswa. Pindahkan siswa terlebih dahulu sebelum memindahkan kelompok.',
      );
    }
    const found = await findClassById(nextClassId);
    if (!found) throw invalid('classId', 'Kelas tidak ditemukan.');
    nextClass = found;
  }
  const nextName = payload.name !== undefined ? readString(payload.name) : group.data.name;
  if (nextName.length < 2) throw invalid('name', 'Nama kelompok minimal 2 karakter.');
  const targetGroups = await fetchGroupsInClass(nextClass.schoolId, nextClass.id);
  if (
    targetGroups.some(
      (item) =>
        item.id !== groupId && item.data.name.trim().toLowerCase() === nextName.toLowerCase(),
    )
  ) {
    throw new ApiError(409, 'Nama kelompok sudah dipakai di kelas tersebut.');
  }
  const nextMembers =
    payload.members !== undefined
      ? normalizeMembers(readString(payload.members))
      : group.data.members;
  const now = nowIso();
  const nextDoc: GroupDoc = {
    schoolId: nextClass.schoolId,
    classId: nextClass.id,
    name: nextName,
    members: nextMembers,
    createdAt: group.data.createdAt,
    updatedAt: now,
  };

  if (nextClassId !== group.classId) {
    await deleteDoc(doc(db(), 'schools', group.schoolId, 'classes', group.classId, 'groups', groupId));
  }
  await setDoc(
    doc(db(), 'schools', nextClass.schoolId, 'classes', nextClass.id, 'groups', groupId),
    nextDoc,
  );

  if (linkedUsers.length > 0) {
    const batch = writeBatch(db());
    for (const user of linkedUsers) {
      const patch: Record<string, unknown> = {};
      if (nextName !== group.data.name) patch.groupName = nextName;
      if (nextMembers !== group.data.members) patch.groupMembers = nextMembers;
      if (Object.keys(patch).length > 0) {
        batch.update(doc(db(), 'users', user.id), patch);
        if (user.data.schoolId && user.data.classId) {
          batch.set(
            doc(db(), 'schools', user.data.schoolId, 'classes', user.data.classId, 'students', user.id),
            patch,
            { merge: true },
          );
        }
      }
    }
    await batch.commit().catch(() => undefined);
  }

  await logAudit('admin.update_group', group.data.name, 'Field diperbarui');
  const members = splitMembers(nextMembers);
  return {
    group: {
      id: groupId,
      name: nextName,
      members,
      memberCount: members.length,
      studentCount: linkedUsers.length,
      classId: nextClass.id,
      className: nextClass.data.name,
      schoolId: nextClass.schoolId,
      schoolName: nextClass.schoolName,
      createdAt: group.data.createdAt,
      updatedAt: now,
    },
  };
}

async function adminGroupDelete(groupId: string) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const group = await findGroupById(groupId);
  if (!group) throw new ApiError(404, 'Kelompok tidak ditemukan.');
  const users = await fetchAllUsers();
  const linked = users.filter(
    (user) =>
      user.data.role === 'siswa' &&
      user.data.classId === group.classId &&
      (user.data.groupName ?? '').trim().toLowerCase() === group.data.name.trim().toLowerCase(),
  );
  const batch = writeBatch(db());
  for (const user of linked) {
    batch.update(doc(db(), 'users', user.id), { groupName: null, groupMembers: null });
    if (user.data.schoolId && user.data.classId) {
      batch.set(
        doc(db(), 'schools', user.data.schoolId, 'classes', user.data.classId, 'students', user.id),
        { groupName: null, groupMembers: null },
        { merge: true },
      );
    }
  }
  batch.delete(doc(db(), 'schools', group.schoolId, 'classes', group.classId, 'groups', groupId));
  await batch.commit();
  await logAudit('admin.delete_group', group.data.name, `Kelas ID: ${group.classId}`);
  return { message: 'Kelompok berhasil dihapus.' };
}

async function adminSettingsGet() {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const snap = await getDoc(doc(db(), 'settings', 'app'));
  const stored = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
  const settings: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const [key, value] of Object.entries(stored)) {
    if (key in DEFAULT_SETTINGS && typeof value === 'string') settings[key] = value;
  }
  return { settings };
}

async function adminSettingsSave(body: unknown) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const payload = payloadOf(body);
  const patch: Record<string, string> = {};
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    const value = payload[key];
    if (typeof value === 'string') patch[key] = value;
  }
  if (Object.keys(patch).length === 0) {
    throw new ApiError(400, 'Tidak ada pengaturan yang dikirim.');
  }
  await setDoc(doc(db(), 'settings', 'app'), patch, { merge: true });
  await logAudit('admin.update_settings', null, Object.keys(patch).join(', '));
  const settings = (await adminSettingsGet()).settings;
  return { settings, message: 'Pengaturan berhasil disimpan.' };
}

async function adminAuditLogs(logLimitParam: string | null) {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const raw = Number(logLimitParam ?? 50);
  const logLimit = Number.isFinite(raw) && raw > 0 ? Math.min(raw, 500) : 50;
  const snap = await getDocs(
    query(collection(db(), 'auditLogs'), orderBy('created_at', 'desc'), limit(logLimit)),
  );
  return { logs: snap.docs.map((item) => mapAudit(item.id, item.data())) };
}

async function adminOverview() {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const [users, statesSnap, gradesSnap, logs] = await Promise.all([
    fetchAllUsers(),
    getDocs(collection(db(), 'moduleStates')),
    getDocs(collection(db(), 'grades')),
    adminAuditLogs('10'),
  ]);
  const byRole: Record<string, { total: number; active: number }> = {
    siswa: { total: 0, active: 0 },
    guru: { total: 0, active: 0 },
    superadmin: { total: 0, active: 0 },
  };
  let pendingUsers = 0;
  let rejectedUsers = 0;
  const studentClassNames = new Set<string>();
  for (const item of users) {
    const u = item.data;
    if (!byRole[u.role]) byRole[u.role] = { total: 0, active: 0 };
    byRole[u.role].total += 1;
    if (u.isActive) byRole[u.role].active += 1;
    if (u.approvalStatus === 'pending') pendingUsers += 1;
    if (u.approvalStatus === 'rejected') rejectedUsers += 1;
    if (u.role === 'siswa' && u.className) studentClassNames.add(u.className);
  }
  const progresses = statesSnap.docs.map((item) =>
    summarizeState((item.data() as ModuleStateDoc).stateJson),
  );
  const avgProgress = progresses.length
    ? Math.round(progresses.reduce((sum, item) => sum + item.percent, 0) / progresses.length)
    : 0;
  const completedStudents = progresses.filter((item) => item.percent >= 100).length;
  const gradedStudents = gradesSnap.docs.filter((item) => {
    const grade = item.data() as GradeDoc;
    return Boolean(grade.updatedBy);
  }).length;
  const totalUsers = byRole.siswa.total + byRole.guru.total + byRole.superadmin.total;
  return {
    stats: {
      totalUsers,
      siswa: byRole.siswa.total,
      guru: byRole.guru.total,
      superadmin: byRole.superadmin.total,
      activeUsers: byRole.siswa.active + byRole.guru.active + byRole.superadmin.active,
      studentsWithProgress: statesSnap.size,
      avgProgress,
      completedStudents,
      gradedStudents,
      totalClasses: studentClassNames.size,
      pendingUsers,
      rejectedUsers,
    },
    recentLogs: logs.logs,
  };
}

async function guruGradesList() {
  const ctx = await requireProfile();
  requireRole(ctx, 'superadmin');
  const snap = await getDocs(collection(db(), 'grades'));
  return {
    grades: snap.docs.map((item) => ({ studentId: item.id, ...(item.data() as GradeDoc) })),
  };
}

async function settingsHealth() {
  const snap = await getDoc(doc(db(), 'settings', 'app')).catch(() => null);
  const settings: Record<string, string> = { ...DEFAULT_SETTINGS };
  if (snap?.exists()) {
    const data = snap.data() as Record<string, unknown>;
    for (const [key, value] of Object.entries(data)) {
      if (key in DEFAULT_SETTINGS && typeof value === 'string') settings[key] = value;
    }
  }
  return { status: 'ok', time: nowIso(), settings };
}

export async function logoutFirebase(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  await signOut(getFirebaseAuth()).catch(() => undefined);
}

/**
 * Titik masuk tunggal pengganti REST API Express. Semua halaman tetap memanggil
 * `api.get/post/put/patch/delete`, tetapi datanya langsung dibaca/ditulis ke
 * Cloud Firestore dan autentikasinya memakai Firebase Authentication.
 */
export async function firebaseRequest<T>(
  method: string,
  rawPath: string,
  body?: unknown,
): Promise<T> {
  ensureFirebase();
  const parsed = new URL(rawPath, 'http://local');
  const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  const searchParams = parsed.searchParams;
  const upper = method.toUpperCase();

  try {
    if (pathname === '/health' && upper === 'GET') return (await settingsHealth()) as T;

    if (pathname === '/auth/login' && upper === 'POST') return (await loginHandler(body)) as T;
    if (pathname === '/auth/register' && upper === 'POST') return (await registerHandler(body)) as T;
    if (pathname === '/auth/me' && upper === 'GET') return (await authMeHandler()) as T;
    if (pathname === '/auth/change-password' && upper === 'POST') {
      return (await changePasswordHandler(body)) as T;
    }
    if (pathname === '/auth/demo-accounts' && upper === 'GET') {
      return { accounts: [] } as T;
    }

    if (pathname === '/module-state') {
      if (upper === 'GET') return (await moduleStateGet()) as T;
      if (upper === 'PUT') return (await moduleStatePut(body)) as T;
      if (upper === 'DELETE') return (await moduleStateDelete()) as T;
    }
    const moduleStateMatch = pathname.match(/^\/module-state\/([^/]+)$/);
    if (moduleStateMatch && upper === 'GET') {
      return (await moduleStateByStudent(decodeURIComponent(moduleStateMatch[1]))) as T;
    }

    if (pathname === '/me/grades' && upper === 'GET') return (await meGradesHandler()) as T;
    if (pathname === '/me/progress' && upper === 'GET') return (await meProgressHandler()) as T;
    if (pathname === '/me/profile' && upper === 'PUT') return (await meProfileHandler(body)) as T;
    if (pathname === '/directory' && upper === 'GET') {
      return (await directoryHandler(searchParams.get('className') ?? '')) as T;
    }

    if (pathname === '/guru/students' && upper === 'GET') {
      return (await guruStudentsHandler(searchParams.get('className') ?? '')) as T;
    }
    const guruStudentMatch = pathname.match(/^\/guru\/students\/([^/]+)(?:\/(grades|guidance))?$/);
    if (guruStudentMatch) {
      const studentId = decodeURIComponent(guruStudentMatch[1]);
      const action = guruStudentMatch[2];
      if (!action && upper === 'GET') return (await guruStudentDetail(studentId)) as T;
      if (action === 'grades' && upper === 'PUT') return (await guruGradesSave(studentId, body)) as T;
      if (action === 'guidance' && upper === 'PUT') return (await guruGuidanceSave(studentId, body)) as T;
    }
    if (pathname === '/guru/grades' && upper === 'GET') return (await guruGradesList()) as T;
    if (pathname === '/guru/classes') {
      if (upper === 'GET') return (await guruClassesList()) as T;
      if (upper === 'POST') return (await guruClassCreate(body)) as T;
    }
    const guruClassMatch = pathname.match(/^\/guru\/classes\/([^/]+)$/);
    if (guruClassMatch && upper === 'DELETE') {
      return (await guruClassDelete(decodeURIComponent(guruClassMatch[1]))) as T;
    }

    if (pathname === '/admin/overview' && upper === 'GET') return (await adminOverview()) as T;
    if (pathname === '/admin/users') {
      if (upper === 'GET') return (await adminUsersList(searchParams)) as T;
      if (upper === 'POST') return (await adminUserCreate(body)) as T;
    }
    const approveMatch = pathname.match(/^\/admin\/users\/([^/]+)\/approve$/);
    if (approveMatch && upper === 'POST') {
      return (await adminUserApprove(decodeURIComponent(approveMatch[1]))) as T;
    }
    const rejectMatch = pathname.match(/^\/admin\/users\/([^/]+)\/reject$/);
    if (rejectMatch && upper === 'POST') {
      return (await adminUserReject(decodeURIComponent(rejectMatch[1]), body)) as T;
    }
    const adminUserMatch = pathname.match(/^\/admin\/users\/([^/]+)$/);
    if (adminUserMatch) {
      const userId = decodeURIComponent(adminUserMatch[1]);
      if (upper === 'PATCH') return (await adminUserUpdate(userId, body)) as T;
      if (upper === 'DELETE') return (await adminUserDelete(userId)) as T;
    }

    if (pathname === '/admin/schools') {
      if (upper === 'GET') return (await adminSchoolsList()) as T;
      if (upper === 'POST') return (await adminSchoolCreate(body)) as T;
    }
    const adminSchoolMatch = pathname.match(/^\/admin\/schools\/([^/]+)$/);
    if (adminSchoolMatch) {
      const schoolId = decodeURIComponent(adminSchoolMatch[1]);
      if (upper === 'PATCH') return (await adminSchoolUpdate(schoolId, body)) as T;
      if (upper === 'DELETE') return (await adminSchoolDelete(schoolId)) as T;
    }

    if (pathname === '/admin/classes') {
      if (upper === 'GET') return (await adminClassesList()) as T;
      if (upper === 'POST') return (await adminClassCreate(body)) as T;
    }
    const adminClassMatch = pathname.match(/^\/admin\/classes\/([^/]+)$/);
    if (adminClassMatch) {
      const classId = decodeURIComponent(adminClassMatch[1]);
      if (upper === 'PATCH') return (await adminClassUpdate(classId, body)) as T;
      if (upper === 'DELETE') return (await adminClassDelete(classId)) as T;
    }

    if (pathname === '/admin/groups') {
      if (upper === 'GET') return (await adminGroupsList()) as T;
      if (upper === 'POST') return (await adminGroupCreate(body)) as T;
    }
    const adminGroupMatch = pathname.match(/^\/admin\/groups\/([^/]+)$/);
    if (adminGroupMatch) {
      const groupId = decodeURIComponent(adminGroupMatch[1]);
      if (upper === 'PATCH') return (await adminGroupUpdate(groupId, body)) as T;
      if (upper === 'DELETE') return (await adminGroupDelete(groupId)) as T;
    }

    if (pathname === '/admin/settings') {
      if (upper === 'GET') return (await adminSettingsGet()) as T;
      if (upper === 'PUT') return (await adminSettingsSave(body)) as T;
    }
    if (pathname === '/admin/audit-logs' && upper === 'GET') {
      return (await adminAuditLogs(searchParams.get('limit'))) as T;
    }

    throw new ApiError(404, `Endpoint tidak ditemukan: ${method} ${pathname}`);
  } catch (error) {
    throw mapFirebaseError(error);
  }
}
