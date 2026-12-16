export type Role = 'siswa' | 'guru' | 'superadmin';

/** Status persetujuan akun hasil pendaftaran mandiri. */
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  role: Role;
  school_id: string | null;
  class_id: string | null;
  class_name: string | null;
  group_name: string | null;
  group_members: string | null;
  is_active: number;
  approval_status: ApprovalStatus;
  created_at: string;
  last_login_at: string | null;
}

/** Bentuk user yang aman dikirim ke klien (tanpa hash password). */
export interface PublicUser {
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

export interface AuthPayload {
  sub: string;
  role: Role;
  email: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target: string | null;
  detail: string | null;
  created_at: string;
}

export interface GradesRow {
  student_id: string;
  lkpd: number;
  eksperimen: number;
  produk: number;
  presentasi: number;
  appreciation_note: string;
  guidance: string;
  updated_at: string;
  updated_by: string | null;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    schoolId: row.school_id ?? null,
    classId: row.class_id ?? null,
    className: row.class_name,
    groupName: row.group_name,
    groupMembers: row.group_members,
    isActive: row.is_active === 1,
    approvalStatus: row.approval_status ?? 'approved',
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}
