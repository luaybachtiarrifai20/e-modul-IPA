import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  BookOpenCheck,
  Check,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Clock,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type {
  AdminUser,
  AdminUsersResponse,
  Role,
  SchoolRecord,
  SchoolsResponse,
} from '../../lib/apiTypes';
import { useAuthStore, ROLE_LABEL } from '../../store/useAuthStore';
import { AdminManagementNav } from './AdminManagementNav';
import { cn } from '../../lib/cn';

interface UserFormState {
  id?: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  schoolId: string;
  className: string;
  groupName: string;
  groupMembers: string;
  isActive: boolean;
  resetPassword: boolean;
}

const EMPTY_FORM: UserFormState = {
  name: '',
  email: '',
  password: '',
  role: 'siswa',
  schoolId: '',
  className: '',
  groupName: '',
  groupMembers: '',
  isActive: true,
  resetPassword: false,
};

const ROLE_BADGE: Record<Role, string> = {
  siswa: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  guru: 'bg-purple-100 text-purple-800 border-purple-200',
  superadmin: 'bg-rose-100 text-rose-800 border-rose-200',
};

const ROLE_HINT: Record<Role, string> = {
  siswa:
    'Siswa mengerjakan modul 10 tahap. Kelas & kelompok dipakai untuk pemantauan pada dasbor guru (opsional).',
  guru: 'Guru IPA langsung mendapat akses dasbor fasilitator. Kelas & kelompok tidak diperlukan.',
  superadmin:
    'Super Admin mendapat akses penuh ke konsol admin: kelola pengguna, pengaturan sekolah, dan audit log. Kelas & kelompok tidak diperlukan.',
};

/**
 * Field kelas/kelompok hanya relevan untuk siswa. Untuk guru & super admin
 * dikosongkan agar datanya tidak menyimpan kelas yang tidak berlaku.
 */
function studentFieldsFor(form: UserFormState): {
  className: string;
  groupName: string;
  groupMembers: string;
} {
  if (form.role !== 'siswa') return { className: '', groupName: '', groupMembers: '' };
  return {
    className: form.className,
    groupName: form.groupName,
    groupMembers: form.groupMembers,
  };
}

const ROLE_TABS: { key: '' | Role; label: string }[] = [
  { key: '', label: 'Semua Pengguna' },
  { key: 'siswa', label: 'Siswa' },
  { key: 'guru', label: 'Guru IPA' },
  { key: 'superadmin', label: 'Super Admin' },
];

type ApprovalFilter = '' | 'pending' | 'approved' | 'rejected';

export function AdminUsersPage() {
  const currentUser = useAuthStore((s) => s.user);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [counts, setCounts] = useState({
    semua: 0,
    siswa: 0,
    guru: 0,
    superadmin: 0,
    pending: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<'' | Role>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'active' | 'inactive'>('');
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('');
  const [query, setQuery] = useState('');

  const [form, setForm] = useState<UserFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [schools, setSchools] = useState<SchoolRecord[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (roleFilter) params.set('role', roleFilter);
    if (statusFilter) params.set('status', statusFilter);
    if (approvalFilter) params.set('approval', approvalFilter);
    if (query.trim()) params.set('q', query.trim());

    try {
      const response = await api.get<AdminUsersResponse>(`/admin/users?${params.toString()}`);
      setUsers(response.users);
      if (response.counts) setCounts(response.counts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, approvalFilter, query]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .get<SchoolsResponse>('/admin/schools')
      .then((response) => setSchools(response.schools))
      .catch(() => {
        /* daftar sekolah opsional pada formulir pengguna */
      });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const openCreate = () => {
    setFormError(null);
    setForm({ ...EMPTY_FORM });
  };

  /** Pengguna yang sedang dipilih (baris tabel atau tombol Edit). */
  const selectedUser = form?.id ? (users.find((item) => item.id === form.id) ?? null) : null;

  const openEdit = (user: AdminUser) => {
    setFormError(null);
    setForm({
      id: user.id,
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      schoolId: user.schoolId ?? '',
      className: user.className ?? '',
      groupName: user.groupName ?? '',
      groupMembers: user.groupMembers ?? '',
      isActive: user.isActive,
      resetPassword: false,
    });
  };

  const submitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setFormError(null);

    try {
      const schoolField =
        form.role === 'superadmin' ? {} : { schoolId: form.schoolId };
      if (form.id) {
        const payload: Record<string, unknown> = {
          name: form.name,
          role: form.role,
          ...schoolField,
          ...studentFieldsFor(form),
          isActive: form.isActive,
        };
        if (form.resetPassword) payload.sendPasswordReset = true;
        await api.patch(`/admin/users/${form.id}`, payload);
        setNotice(`Akun ${form.name} berhasil diperbarui.`);
      } else {
        await api.post('/admin/users', {
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          ...schoolField,
          ...studentFieldsFor(form),
          isActive: form.isActive,
        });
        setNotice(`Akun ${form.name} berhasil dibuat.`);
      }
      setForm(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        const issues = err.issues?.map((issue) => `${issue.path}: ${issue.message}`).join(', ');
        setFormError(issues ? `${err.message} (${issues})` : err.message);
      } else {
        setFormError('Gagal menyimpan pengguna.');
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (user: AdminUser) => {
    try {
      await api.patch(`/admin/users/${user.id}`, { isActive: !user.isActive });
      setNotice(
        `Akun ${user.name} ${user.isActive ? 'dinonaktifkan' : 'diaktifkan kembali'}.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const removeUser = async (user: AdminUser) => {
    if (!window.confirm(`Hapus akun ${user.name} (${user.email})? Tindakan ini permanen.`)) {
      return;
    }
    try {
      await api.delete(`/admin/users/${user.id}`);
      setNotice(`Akun ${user.name} dihapus.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus akun.');
    }
  };

  /** Terima pendaftaran: akun langsung aktif dan dapat login. */
  const approveUser = async (user: AdminUser) => {
    try {
      const response = await api.post<{ message?: string }>(`/admin/users/${user.id}/approve`);
      setNotice(response.message ?? `Akun ${user.name} disetujui dan dapat login.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyetujui akun.');
    }
  };

  /** Tolak pendaftaran: akun dinonaktifkan sehingga tidak dapat login. */
  const rejectUser = async (user: AdminUser) => {
    const reason = window.prompt(
      `Tolak pendaftaran ${user.name} (${user.email})?\nTulis alasan penolakan (boleh dikosongkan):`,
      '',
    );
    if (reason === null) return;

    try {
      const response = await api.post<{ message?: string }>(
        `/admin/users/${user.id}/reject`,
        { reason },
      );
      setNotice(response.message ?? `Pendaftaran ${user.name} ditolak.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menolak pendaftaran.');
    }
  };

  return (
    <div className="space-y-5">
      {notice ? (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs">
          <CircleCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <AdminManagementNav />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Manajemen Pengguna</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Lihat, pilih, tambah, dan edit akun siswa, guru, serta super admin beserta kata
            sandinya. Klik salah satu baris tabel untuk memilih &amp; mengubah data pengguna.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          Tambah Pengguna
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {ROLE_TABS.map((tab) => {
          const total = tab.key === '' ? counts.semua : counts[tab.key];
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setRoleFilter(tab.key)}
              aria-pressed={roleFilter === tab.key}
              className={cn(
                'rounded-2xl border p-3 text-left transition-colors cursor-pointer',
                roleFilter === tab.key
                  ? 'border-rose-400 bg-rose-50 ring-1 ring-rose-300'
                  : 'border-slate-200 bg-white hover:border-rose-200 hover:bg-rose-50/40',
              )}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {tab.label}
              </span>
              <span className="block text-xl font-extrabold text-slate-900 mt-0.5">
                {total}
              </span>
            </button>
          );
        })}
      </div>

      {counts.pending > 0 ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <Clock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-extrabold">
                {counts.pending} pendaftar menunggu persetujuan
              </p>
              <p className="text-amber-800/90 mt-0.5">
                Terima agar akun dapat dipakai, atau tolak bila tidak sesuai. Akun yang menunggu
                belum bisa login.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setApprovalFilter('pending')}
            className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Lihat pendaftar
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
          Status pendaftaran:
        </span>
        {(
          [
            { key: '' as ApprovalFilter, label: 'Semua', count: counts.semua },
            { key: 'pending' as ApprovalFilter, label: 'Menunggu', count: counts.pending },
            { key: 'approved' as ApprovalFilter, label: 'Disetujui', count: null },
            { key: 'rejected' as ApprovalFilter, label: 'Ditolak', count: counts.rejected },
          ] as const
        ).map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setApprovalFilter(tab.key)}
            aria-pressed={approvalFilter === tab.key}
            className={cn(
              'px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors',
              approvalFilter === tab.key
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
            )}
          >
            {tab.label}
            {tab.count !== null ? ` (${tab.count})` : ''}
          </button>
        ))}
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[12rem]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, email, atau kelompok..."
              aria-label="Cari pengguna"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as '' | Role)}
            aria-label="Filter peran"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="">Semua Peran</option>
            <option value="siswa">Siswa</option>
            <option value="guru">Guru</option>
            <option value="superadmin">Super Admin</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | 'active' | 'inactive')}
            aria-label="Filter status"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>

          <button
            type="button"
            onClick={() => void load()}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Muat ulang"
            aria-label="Muat ulang"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </button>
        </div>

        <div className="overflow-x-auto scrollbar-slim">
          <table className="w-full text-left border-collapse text-xs min-w-[900px]">
            <thead>
              <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <th className="p-3 font-bold">Nama / Email</th>
                <th className="p-3 font-bold">Peran</th>
                <th className="p-3 font-bold">Kelas</th>
                <th className="p-3 font-bold">Kelompok</th>
                <th className="p-3 font-bold">Progres</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 font-bold">Login Terakhir</th>
                <th className="p-3 font-bold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" aria-hidden="true" />
                    Memuat pengguna...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-400">
                    Tidak ada pengguna yang cocok.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user.id}
                    onClick={() => openEdit(user)}
                    title={`Pilih & edit ${user.name}`}
                    className="hover:bg-rose-50/40 cursor-pointer"
                  >
                    <td className="p-3">
                      <span className="font-bold text-slate-800 block">{user.name}</span>
                      <span className="text-[11px] text-slate-500">{user.email}</span>
                      {user.schoolName ? (
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {user.schoolName}
                        </span>
                      ) : null}
                    </td>
                    <td className="p-3">
                      <span
                        className={cn(
                          'text-[10px] font-bold border rounded-full px-2 py-0.5',
                          ROLE_BADGE[user.role],
                        )}
                      >
                        {ROLE_LABEL[user.role]}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700">{user.className ?? '-'}</td>
                    <td className="p-3 text-slate-600 max-w-[10rem] truncate">
                      {user.groupName ?? '-'}
                    </td>
                    <td className="p-3 text-slate-700">
                      {user.role === 'siswa' ? `${user.progress.percent}%` : '-'}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={cn(
                            'text-[10px] font-bold rounded-full px-2 py-0.5 border',
                            user.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200',
                          )}
                        >
                          {user.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                        {user.approvalStatus !== 'approved' ? (
                          <span
                            className={cn(
                              'text-[10px] font-bold rounded-full px-2 py-0.5 border whitespace-nowrap',
                              user.approvalStatus === 'pending'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200',
                            )}
                          >
                            {user.approvalStatus === 'pending' ? 'Menunggu' : 'Ditolak'}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="p-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {user.lastLoginAt
                        ? new Date(user.lastLoginAt).toLocaleString('id-ID')
                        : 'belum pernah'}
                    </td>
                    <td className="p-3" onClick={(event) => event.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        {user.approvalStatus !== 'approved' ? (
                          <button
                            type="button"
                            onClick={() => void approveUser(user)}
                            className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            title={`Terima pendaftaran ${user.name}`}
                            aria-label={`Terima pendaftaran ${user.name}`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                        {user.approvalStatus !== 'rejected' &&
                        user.id !== currentUser?.id &&
                        user.role !== 'superadmin' ? (
                          <button
                            type="button"
                            onClick={() => void rejectUser(user)}
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                            title={`Tolak pendaftaran ${user.name}`}
                            aria-label={`Tolak pendaftaran ${user.name}`}
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                        {user.role === 'siswa' ? (
                          <>
                            <Link
                              to={`/guru/siswa/${user.id}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-purple-600 hover:border-purple-200"
                              title="Lihat hasil belajar siswa"
                              aria-label={`Lihat hasil ${user.name}`}
                            >
                              <ClipboardList className="w-3.5 h-3.5" />
                            </Link>
                            <Link
                              to={`/modul?cek=${user.id}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600 hover:border-emerald-200"
                              title="Cek modul siswa"
                              aria-label={`Cek modul ${user.name}`}
                            >
                              <BookOpenCheck className="w-3.5 h-3.5" />
                            </Link>
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openEdit(user)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Edit pengguna"
                          aria-label={`Edit ${user.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(user)}
                          disabled={user.id === currentUser?.id}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-amber-600 hover:border-amber-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          title={user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          aria-label={`${user.isActive ? 'Nonaktifkan' : 'Aktifkan'} ${user.name}`}
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeUser(user)}
                          disabled={user.id === currentUser?.id}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          title="Hapus pengguna"
                          aria-label={`Hapus ${user.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

      {form ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={submitForm}
            className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl my-6"
          >
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  {form.id ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {form.id
                    ? 'Perbarui data akun atau kirim email reset password.'
                    : 'Password minimal 8 karakter.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                aria-label="Tutup formulir"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {formError ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              ) : null}

              {selectedUser ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px]">
                  <div>
                    <span className="block font-bold uppercase tracking-wider text-slate-500">
                      Progres
                    </span>
                    <span className="font-extrabold text-slate-800">
                      {selectedUser.progress.percent}%
                    </span>
                    <span className="block text-slate-500">
                      Tahap {selectedUser.progress.maxUnlockedStep}/10
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase tracking-wider text-slate-500">
                      Status Aktivitas
                    </span>
                    <span className="font-bold text-slate-800">
                      {selectedUser.progress.status}
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase tracking-wider text-slate-500">
                      Rata-rata Nilai
                    </span>
                    <span className="font-extrabold text-slate-800">
                      {selectedUser.grades
                        ? Math.round(
                            (selectedUser.grades.lkpd +
                              selectedUser.grades.eksperimen +
                              selectedUser.grades.produk +
                              selectedUser.grades.presentasi) /
                              4,
                          )
                        : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase tracking-wider text-slate-500">
                      Login Terakhir
                    </span>
                    <span className="font-bold text-slate-800">
                      {selectedUser.lastLoginAt
                        ? new Date(selectedUser.lastLoginAt).toLocaleString('id-ID')
                        : 'belum pernah'}
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="u-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    id="u-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label htmlFor="u-email" className="block text-xs font-bold text-slate-700 mb-1">
                    Email *
                  </label>
                  <input
                    id="u-email"
                    type="email"
                    required
                    disabled={Boolean(form.id)}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                {form.id ? (
                  <label className="sm:col-span-2 flex items-start gap-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.resetPassword}
                      onChange={(e) => setForm({ ...form, resetPassword: e.target.checked })}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span>
                      Kirim email reset password ke pengguna
                      <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                        Password tidak diubah langsung; pengguna mengatur password baru melalui
                        tautan email Firebase.
                      </span>
                    </span>
                  </label>
                ) : (
                  <div>
                    <label
                      htmlFor="u-password"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      Password *
                    </label>
                    <input
                      id="u-password"
                      type="text"
                      required
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="minimal 8 karakter"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="u-role" className="block text-xs font-bold text-slate-700 mb-1">
                    Peran *
                  </label>
                  <select
                    id="u-role"
                    value={form.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as Role;
                      setForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              role: nextRole,
                              ...(nextRole === 'siswa'
                                ? {}
                                : { className: '', groupName: '', groupMembers: '' }),
                            }
                          : prev,
                      );
                    }}
                    aria-describedby="u-role-hint"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="siswa">Siswa</option>
                    <option value="guru">Guru IPA</option>
                    <option value="superadmin">Super Admin</option>
                  </select>
                </div>

                <p
                  id="u-role-hint"
                  className="sm:col-span-2 flex items-start gap-2 text-[11px] leading-relaxed text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                >
                  <CircleCheck
                    className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500"
                    aria-hidden="true"
                  />
                  <span>{ROLE_HINT[form.role]}</span>
                </p>

                {form.role !== 'superadmin' ? (
                  <div className="sm:col-span-2">
                    <label htmlFor="u-school" className="block text-xs font-bold text-slate-700 mb-1">
                      Sekolah
                    </label>
                    <select
                      id="u-school"
                      value={form.schoolId}
                      onChange={(e) => setForm({ ...form, schoolId: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    >
                      <option value="">— pilih sekolah (opsional) —</option>
                      {schools.map((school) => (
                        <option key={school.id} value={school.id}>
                          {school.name} ({school.code})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {form.role === 'siswa' ? (
                  <>
                    <div>
                      <label
                        htmlFor="u-class"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Kelas
                      </label>
                      <input
                        id="u-class"
                        type="text"
                        value={form.className}
                        onChange={(e) => setForm({ ...form, className: e.target.value })}
                        placeholder="Contoh: VII-A"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="u-group"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Nama Kelompok
                      </label>
                      <input
                        id="u-group"
                        type="text"
                        value={form.groupName}
                        onChange={(e) => setForm({ ...form, groupName: e.target.value })}
                        placeholder="Contoh: Kelompok 4 - Hijau Lestari"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="u-members"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Anggota Kelompok
                      </label>
                      <input
                        id="u-members"
                        type="text"
                        value={form.groupMembers}
                        onChange={(e) => setForm({ ...form, groupMembers: e.target.value })}
                        placeholder="Pisahkan dengan koma"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </>
                ) : null}

                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  Akun aktif (dapat login)
                </label>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setForm(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    )}
                    {form.id ? 'Simpan Perubahan' : 'Buat Akun'}
                  </button>
                </div>

              </div>
            </div>
          </form>
        </div>
      ) : null}

    </div>
  );
}
