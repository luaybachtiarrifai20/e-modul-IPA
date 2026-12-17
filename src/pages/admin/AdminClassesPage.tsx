import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CircleAlert,
  CircleCheck,
  Copy,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  School as SchoolIcon,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type {
  AdminClass,
  AdminClassMutationResponse,
  AdminClassesResponse,
  AdminUser,
  AdminUsersResponse,
  SchoolRecord,
  SchoolsResponse,
} from '../../lib/apiTypes';
import { AdminManagementNav } from './AdminManagementNav';
import { cn } from '../../lib/cn';

interface ClassFormState {
  id?: string;
  schoolId: string;
  name: string;
  code: string;
  teacherId: string;
}

export function AdminClassesPage() {
  const [classes, setClasses] = useState<AdminClass[]>([]);
  const [schools, setSchools] = useState<SchoolRecord[]>([]);
  const [teachers, setTeachers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');

  const [form, setForm] = useState<ClassFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<AdminClassesResponse>('/admin/classes');
      setClasses(response.classes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar kelas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .get<SchoolsResponse>('/admin/schools')
      .then((response) => setSchools(response.schools))
      .catch(() => {
        /* daftar sekolah dipakai untuk filter & formulir */
      });
    api
      .get<AdminUsersResponse>('/admin/users?role=guru')
      .then((response) =>
        setTeachers(
          response.users.filter(
            (user) => user.approvalStatus === 'approved' && user.isActive,
          ),
        ),
      )
      .catch(() => {
        /* daftar guru opsional pada formulir kelas */
      });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return classes.filter((item) => {
      const matchSchool = schoolFilter ? item.schoolId === schoolFilter : true;
      const matchQuery = keyword
        ? [item.name, item.code, item.schoolName, item.teacherName ?? '']
            .join(' ')
            .toLowerCase()
            .includes(keyword)
        : true;
      return matchSchool && matchQuery;
    });
  }, [classes, query, schoolFilter]);

  const openCreate = () => {
    setFormError(null);
    setForm({
      schoolId: schoolFilter || schools[0]?.id || '',
      name: '',
      code: '',
      teacherId: '',
    });
  };

  const openEdit = (item: AdminClass) => {
    setFormError(null);
    setForm({
      id: item.id,
      schoolId: item.schoolId,
      name: item.name,
      code: item.code,
      teacherId: item.teacherId ?? '',
    });
  };

  const submitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (!form.schoolId) {
      setFormError('Sekolah wajib dipilih.');
      return;
    }
    setSaving(true);
    setFormError(null);

    const payload: Record<string, unknown> = {
      schoolId: form.schoolId,
      name: form.name.trim(),
      teacherId: form.teacherId,
    };
    if (form.code.trim()) payload.code = form.code.trim().toUpperCase();

    try {
      if (form.id) {
        const response = await api.patch<AdminClassMutationResponse>(
          `/admin/classes/${form.id}`,
          payload,
        );
        setNotice(`Kelas ${response.class.name} berhasil diperbarui.`);
      } else {
        const response = await api.post<AdminClassMutationResponse>('/admin/classes', payload);
        setNotice(
          `Kelas ${response.class.name} dibuat. Kode kelas: ${response.class.code}`,
        );
      }
      setForm(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        const issues = err.issues?.map((issue) => `${issue.path}: ${issue.message}`).join(', ');
        setFormError(issues ? `${err.message} (${issues})` : err.message);
      } else {
        setFormError('Gagal menyimpan kelas.');
      }
    } finally {
      setSaving(false);
    }
  };

  const removeClass = async (item: AdminClass) => {
    if (!window.confirm(`Hapus kelas ${item.name} (${item.code})?`)) return;
    setError(null);
    try {
      await api.delete(`/admin/classes/${item.id}`);
      setNotice(`Kelas ${item.name} dihapus.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus kelas.');
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Kode kelas ${code} disalin ke clipboard.`);
    } catch {
      setNotice(`Kode kelas: ${code}`);
    }
  };

  const teachersForSchool = form
    ? teachers.filter((teacher) => !teacher.schoolId || teacher.schoolId === form.schoolId)
    : [];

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
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Manajemen Kelas</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kelola data kelas setiap sekolah: nama kelas, kode pendaftaran siswa, guru pengampu,
            dan jumlah siswa/kelompok.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Kelas
        </button>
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
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama kelas, kode, sekolah, atau guru..."
              aria-label="Cari kelas"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <select
            value={schoolFilter}
            onChange={(event) => setSchoolFilter(event.target.value)}
            aria-label="Filter sekolah"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="">Semua Sekolah</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>
                {school.name}
              </option>
            ))}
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
          <table className="w-full text-left border-collapse text-xs min-w-[860px]">
            <thead>
              <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <th className="p-3 font-bold">Nama Kelas</th>
                <th className="p-3 font-bold">Kode Kelas</th>
                <th className="p-3 font-bold">Sekolah</th>
                <th className="p-3 font-bold">Guru Pengampu</th>
                <th className="p-3 font-bold text-center">Siswa</th>
                <th className="p-3 font-bold text-center">Kelompok</th>
                <th className="p-3 font-bold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" aria-hidden="true" />
                    Memuat kelas...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    {classes.length === 0
                      ? 'Belum ada kelas terdaftar.'
                      : 'Tidak ada kelas yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-rose-50/40">
                    <td className="p-3">
                      <span className="font-bold text-slate-800 block">{item.name}</span>
                      <span className="text-[11px] text-slate-500">
                        Dibuat {new Date(item.createdAt).toLocaleDateString('id-ID')}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <code className="text-[11px] font-extrabold tracking-wider text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5">
                          {item.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => void copyCode(item.code)}
                          className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Salin kode kelas"
                          aria-label={`Salin kode kelas ${item.name}`}
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-slate-700">{item.schoolName}</td>
                    <td className="p-3 text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {item.teacherName ?? '—'}
                      </span>
                    </td>
                    <td className="p-3 text-center font-bold text-slate-700">
                      {item.studentCount}
                    </td>
                    <td className="p-3 text-center font-bold text-slate-700">
                      {item.groupCount}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Edit kelas"
                          aria-label={`Edit kelas ${item.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeClass(item)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Hapus kelas"
                          aria-label={`Hapus kelas ${item.name}`}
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
            className="w-full max-w-xl bg-white rounded-3xl shadow-2xl my-6"
          >
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  {form.id ? 'Edit Kelas' : 'Tambah Kelas Baru'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kode kelas dipakai siswa untuk mendaftar.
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

            <div className="p-5 space-y-3">
              {formError ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div>
                <label htmlFor="c-school" className="block text-xs font-bold text-slate-700 mb-1">
                  Sekolah *
                </label>
                <div className="relative">
                  <SchoolIcon
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <select
                    id="c-school"
                    required
                    value={form.schoolId}
                    onChange={(event) =>
                      setForm({ ...form, schoolId: event.target.value, teacherId: '' })
                    }
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="">— pilih sekolah —</option>
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name} ({school.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="c-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Kelas *
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    placeholder="Contoh: VII-A"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <div>
                  <label htmlFor="c-code" className="block text-xs font-bold text-slate-700 mb-1">
                    Kode Kelas
                  </label>
                  <input
                    id="c-code"
                    type="text"
                    value={form.code}
                    onChange={(event) =>
                      setForm({ ...form, code: event.target.value.toUpperCase() })
                    }
                    placeholder={form.id ? 'KLS-XXXXXX' : 'otomatis jika kosong'}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Huruf/angka/tanda hubung, 4-24 karakter.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="c-teacher"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Guru Pengampu (opsional)
                </label>
                <select
                  id="c-teacher"
                  value={form.teacherId}
                  onChange={(event) => setForm({ ...form, teacherId: event.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="">— tanpa guru pengampu —</option>
                  {teachersForSchool.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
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
                  {form.id ? 'Simpan Perubahan' : 'Buat Kelas'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
