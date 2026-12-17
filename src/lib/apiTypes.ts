export type Role = 'siswa' | 'guru' | 'superadmin';

/** Status persetujuan akun hasil pendaftaran mandiri. */
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface AuthUser {
  id: string;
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

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

/** Payload pendaftaran mandiri (`POST /api/auth/register`) — hanya siswa & guru. */
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: 'siswa' | 'guru';
  /** Wajib untuk guru: kode sekolah dari super admin. */
  schoolCode?: string;
  /** Wajib untuk siswa: kode kelas dari guru sekolah. */
  classCode?: string;
  groupName?: string;
  groupMembers?: string;
}

/** Respons pendaftaran: akun dibuat dengan status `pending`, belum dapat login. */
export interface RegisterResponse {
  user: AuthUser;
  requiresApproval: boolean;
  message: string;
}

export interface ModuleProgress {
  currentStep: number;
  maxUnlockedStep: number;
  percent: number;
  status: string;
  hasState: boolean;
}

export interface Grades {
  lkpd: number;
  eksperimen: number;
  produk: number;
  presentasi: number;
}

export interface GuruStudent {
  id: string;
  name: string;
  email: string;
  className: string | null;
  groupName: string | null;
  groupMembers: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  progress: ModuleProgress;
  grades: Grades;
  average: number;
  appreciationNote: string;
  guidance: string;
  stateUpdatedAt: string | null;
}

export interface GuruStudentsResponse {
  students: GuruStudent[];
  classes: string[];
}

export interface AdminStats {
  totalUsers: number;
  siswa: number;
  guru: number;
  superadmin: number;
  activeUsers: number;
  studentsWithProgress: number;
  avgProgress: number;
  completedStudents: number;
  gradedStudents: number;
  totalClasses: number;
  pendingUsers: number;
  rejectedUsers: number;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target: string | null;
  detail: string | null;
  created_at: string;
}

export interface AdminOverviewResponse {
  stats: AdminStats;
  recentLogs: AuditLog[];
}

export interface AdminUser extends AuthUser {
  schoolName: string | null;
  progress: ModuleProgress;
  grades: Grades | null;
}

/** Sekolah yang terdaftar pada konsol admin (`GET /api/admin/schools`). */
export interface SchoolRecord {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  createdAt: string;
  classCount: number;
  teacherCount: number;
  studentCount: number;
}

export interface SchoolsResponse {
  schools: SchoolRecord[];
  message?: string;
}

export interface SchoolMutationResponse {
  school: SchoolRecord;
  message?: string;
}

/** Kelas yang dibuat guru beserta kode pendaftaran siswa. */
export interface GuruClass {
  id: string;
  name: string;
  code: string;
  schoolId: string;
  schoolName: string;
  teacherId: string | null;
  studentCount: number;
  createdAt: string;
}

export interface GuruClassesResponse {
  school: { id: string; name: string; code: string; isActive: boolean } | null;
  classes: GuruClass[];
}

export interface AdminUsersResponse {
  users: AdminUser[];
  total: number;
  counts: {
    semua: number;
    siswa: number;
    guru: number;
    superadmin: number;
    pending: number;
    rejected: number;
  };
}

/** Kelas pada konsol admin (`GET /api/admin/classes`). */
export interface AdminClass {
  id: string;
  name: string;
  code: string;
  schoolId: string;
  schoolName: string;
  teacherId: string | null;
  teacherName: string | null;
  studentCount: number;
  groupCount: number;
  createdAt: string;
}

export interface AdminClassesResponse {
  classes: AdminClass[];
}

export interface AdminClassMutationResponse {
  class: AdminClass;
  message?: string;
}

/** Kelompok pada konsol admin (`GET /api/admin/groups`). */
export interface AdminGroup {
  id: string;
  name: string;
  members: string[];
  memberCount: number;
  studentCount: number;
  classId: string;
  className: string;
  schoolId: string;
  schoolName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGroupsResponse {
  groups: AdminGroup[];
}

export interface AdminGroupMutationResponse {
  group: AdminGroup;
  message?: string;
}

/** Nilai rubrik + arahan milik siswa yang sedang login (`GET /api/me/grades`). */
export interface MyGradesResponse {
  grades: Grades;
  appreciationNote: string;
  guidance: string;
  updatedAt: string | null;
  graded: boolean;
}

/** Data siswa yang bisa dipilih guru pada Mode Cek Modul. */
export interface ReviewStudent {
  id: string;
  name: string;
  email: string;
  className: string | null;
  groupName: string | null;
  groupMembers: string | null;
  progress: ModuleProgress;
  grades: Grades;
  average: number;
  appreciationNote: string;
  guidance: string;
  stateUpdatedAt: string | null;
}

/** Respons `GET /api/guru/students/:id` — data siswa + isi modul terakhirnya. */
export interface GuruStudentDetailResponse {
  student: GuruStudent;
  state: Record<string, unknown> | null;
}

/** Respons `GET /api/module-state/:studentId` (khusus guru & super admin). */
export interface ModuleReviewResponse {
  student: {
    id: string;
    name: string;
    email: string;
    className: string | null;
  };
  state: Record<string, unknown> | null;
  updatedAt: string | null;
}

/** Siswa pada direktori kelas (untuk pemilih anggota kelompok). */
export interface DirectoryStudent {
  id: string;
  name: string;
  className: string | null;
  groupName: string | null;
}

/** Kelompok yang sudah ada beserta anggotanya. */
export interface DirectoryGroup {
  name: string;
  className: string | null;
  members: string[];
  memberIds: string[];
  memberCount: number;
}

/** Respons `GET /api/directory?className=...`. */
export interface DirectoryResponse {
  className: string | null;
  students: DirectoryStudent[];
  groups: DirectoryGroup[];
  classes: string[];
}

export interface SettingsResponse {
  settings: Record<string, string>;
  message?: string;
}

export interface AuditLogsResponse {
  logs: AuditLog[];
}

export interface ModuleStateResponse {
  state: Record<string, unknown> | null;
  updatedAt: string | null;
}

export interface DemoAccount {
  email: string;
  password: string;
  role: Role;
  name: string;
}
