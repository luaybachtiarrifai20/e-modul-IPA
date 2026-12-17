import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CircleAlert,
  CircleCheck,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type {
  AdminClass,
  AdminClassesResponse,
  AdminGroup,
  AdminGroupMutationResponse,
  AdminGroupsResponse,
} from '../../lib/apiTypes';
import { AdminManagementNav } from './AdminManagementNav';
import { cn } from '../../lib/cn';

interface GroupFormState {
  id?: string;
  classId: string;
  name: string;
  members: string;
}

export function AdminGroupsPage() {
  const [groups, setGroups] = useState<AdminGroup[]>([]);
  const [classes, setClasses] = useState<AdminClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');

  const [form, setForm] = useState<GroupFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [groupsResponse, classesResponse] = await Promise.all([
        api.get<AdminGroupsResponse>('/admin/groups'),
        api.get<AdminClassesResponse>('/admin/classes'),
      ]);
      setGroups(groupsResponse.groups);
      setClasses(classesResponse.classes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar kelompok.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const schools = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of classes) map.set(item.schoolId, item.schoolName);
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [classes]);

  const classesBySchool = useMemo(() => {
    const map = new Map<string, { schoolName: string; classes: AdminClass[] }>();
    for (const item of classes) {
      if (!map.has(item.schoolId)) {
        map.set(item.schoolId, { schoolName: item.schoolName, classes: [] });
      }
      map.get(item.schoolId)?.classes.push(item);
    }
    return [...map.values()];
  }, [classes]);

  const classesForFilter = useMemo(
    () =>
      classes.filter((item) => (schoolFilter ? item.schoolId === schoolFilter : true)),
    [classes, schoolFilter],
  );

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return groups.filter((item) => {
      const matchSchool = schoolFilter ? item.schoolId === schoolFilter : true;
      const matchClass = classFilter ? item.classId === classFilter : true;
      const matchQuery = keyword
        ? [item.name, item.className, item.schoolName, item.members.join(' ')]
            .join(' ')
            .toLowerCase()
            .includes(keyword)
        : true;
      return matchSchool && matchClass && matchQuery;
    });
  }, [groups, query, schoolFilter, classFilter]);

  const openCreate = () => {
    setFormError(null);
    setForm({
      classId: classFilter || classes[0]?.id || '',
      name: '',
      members: '',
    });
  };

  const openEdit = (item: AdminGroup) => {
    setFormError(null);
    setForm({
      id: item.id,
      classId: item.classId,
      name: item.name,
      members: item.members.join(', '),
    });
  };

  const submitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (!form.classId) {
      setFormError('Kelas wajib dipilih.');
      return;
    }
    setSaving(true);
    setFormError(null);

    const payload = {
      classId: form.classId,
      name: form.name.trim(),
      members: form.members.trim(),
    };

    try {
      if (form.id) {
        const response = await api.patch<AdminGroupMutationResponse>(
          `/admin/groups/${form.id}`,
          payload,
        );
        setNotice(`Kelompok ${response.group.name} berhasil diperbarui.`);
      } else {
        const response = await api.post<AdminGroupMutationResponse>('/admin/groups', payload);
        setNotice(`Kelompok ${response.group.name} berhasil dibuat.`);
      }
      setForm(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        const issues = err.issues?.map((issue) => `${issue.path}: ${issue.message}`).join(', ');
        setFormError(issues ? `${err.message} (${issues})` : err.message);
      } else {
        setFormError('Gagal menyimpan kelompok.');
      }
    } finally {
      setSaving(false);
    }
  };

  const removeGroup = async (item: AdminGroup) => {
    const linked =
      item.studentCount > 0
        ? ` ${item.studentCount} siswa terdaftar pada kelompok ini akan dilepas dari kelompok.`
        : '';
    if (!window.confirm(`Hapus kelompok ${item.name}?${linked}`)) return;
    setError(null);
    try {
      await api.delete(`/admin/groups/${item.id}`);
      setNotice(`Kelompok ${item.name} dihapus.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus kelompok.');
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
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Manajemen Kelompok</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kelola kelompok belajar siswa per kelas &amp; sekolah: nama kelompok, kelas, dan
            daftar anggotanya.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Kelompok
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
              placeholder="Cari nama kelompok, kelas, sekolah, atau anggota..."
              aria-label="Cari kelompok"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <select
            value={schoolFilter}
            onChange={(event) => {
              setSchoolFilter(event.target.value);
              setClassFilter('');
            }}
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
          <select
            value={classFilter}
            onChange={(event) => setClassFilter(event.target.value)}
            aria-label="Filter kelas"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="">Semua Kelas</option>
            {classesForFilter.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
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
                <th className="p-3 font-bold">Nama Kelompok</th>
                <th className="p-3 font-bold">Kelas</th>
                <th className="p-3 font-bold">Sekolah</th>
                <th className="p-3 font-bold">Anggota</th>
                <th className="p-3 font-bold text-center">Siswa</th>
                <th className="p-3 font-bold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" aria-hidden="true" />
                    Memuat kelompok...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400">
                    {groups.length === 0
                      ? 'Belum ada kelompok terdaftar.'
                      : 'Tidak ada kelompok yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-rose-50/40">
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                        <UsersRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {item.name}
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        {item.memberCount} anggota
                      </span>
                    </td>
                    <td className="p-3 text-slate-700">{item.className}</td>
                    <td className="p-3 text-slate-600">{item.schoolName}</td>
                    <td className="p-3 text-slate-600 max-w-[18rem]">
                      {item.members.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.members.map((member) => (
                            <span
                              key={member}
                              className="inline-flex text-[10px] font-semibold bg-slate-100 border border-slate-200 text-slate-700 rounded-full px-2 py-0.5"
                            >
                              {member}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">belum ada anggota</span>
                      )}
                    </td>
                    <td className="p-3 text-center font-bold text-slate-700">
                      {item.studentCount}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Edit kelompok"
                          aria-label={`Edit kelompok ${item.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeGroup(item)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Hapus kelompok"
                          aria-label={`Hapus kelompok ${item.name}`}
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
                  {form.id ? 'Edit Kelompok' : 'Tambah Kelompok Baru'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kelompok terikat pada satu kelas di satu sekolah.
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
                <label htmlFor="g-class" className="block text-xs font-bold text-slate-700 mb-1">
                  Kelas *
                </label>
                <select
                  id="g-class"
                  required
                  value={form.classId}
                  onChange={(event) => setForm({ ...form, classId: event.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="">— pilih kelas —</option>
                  {classesBySchool.map((school) => (
                    <optgroup key={school.schoolName} label={school.schoolName}>
                      {school.classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="g-name" className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Kelompok *
                </label>
                <input
                  id="g-name"
                  type="text"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Contoh: Kelompok 5 - Daur Ulang"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label
                  htmlFor="g-members"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Anggota Kelompok
                </label>
                <textarea
                  id="g-members"
                  rows={3}
                  value={form.members}
                  onChange={(event) => setForm({ ...form, members: event.target.value })}
                  placeholder="Pisahkan dengan koma. Contoh: Nadia Putri, Rafi Ahmad"
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Anggota boleh berisi nama siswa yang belum memiliki akun.
                </p>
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
                  {form.id ? 'Simpan Perubahan' : 'Buat Kelompok'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
