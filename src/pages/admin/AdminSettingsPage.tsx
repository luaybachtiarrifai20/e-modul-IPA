import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  Loader2,
  Plus,
  Save,
  School,
  Settings,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type {
  SchoolMutationResponse,
  SchoolRecord,
  SchoolsResponse,
  SettingsResponse,
} from '../../lib/apiTypes';

const FIELDS: { key: string; label: string; hint: string }[] = [
  { key: 'school_name', label: 'Nama Sekolah', hint: 'Tampil pada rapor dan halaman login.' },
  { key: 'module_title', label: 'Judul Modul', hint: 'Judul utama e-modul pembelajaran.' },
  { key: 'academic_year', label: 'Tahun Ajaran', hint: 'Contoh: 2025/2026.' },
  {
    key: 'teacher_name',
    label: 'Guru Penanggung Jawab',
    hint: 'Nama guru yang tampil di dokumen.',
  },
];

const TOGGLES: { key: string; label: string; hint: string }[] = [
  {
    key: 'allow_student_registration',
    label: 'Izinkan pendaftaran siswa mandiri',
    hint: 'Jika aktif, siswa dapat membuat akun sendiri (belum diimplementasikan di UI).',
  },
  {
    key: 'maintenance_mode',
    label: 'Mode pemeliharaan',
    hint: 'Menandai sistem sedang dalam perawatan.',
  },
];

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [schools, setSchools] = useState<SchoolRecord[]>([]);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [schoolError, setSchoolError] = useState<string | null>(null);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolCode, setNewSchoolCode] = useState('');
  const [schoolSaving, setSchoolSaving] = useState(false);

  useEffect(() => {
    api
      .get<SettingsResponse>('/admin/settings')
      .then((response) => setSettings(response.settings))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Gagal memuat pengaturan.'),
      )
      .finally(() => setLoading(false));
  }, []);

  const loadSchools = useCallback(async () => {
    setSchoolsLoading(true);
    setSchoolError(null);
    try {
      const response = await api.get<SchoolsResponse>('/admin/schools');
      setSchools(response.schools);
    } catch (err) {
      setSchoolError(err instanceof ApiError ? err.message : 'Gagal memuat daftar sekolah.');
    } finally {
      setSchoolsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchools();
  }, [loadSchools]);

  const createSchool = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newSchoolName.trim();
    if (name.length < 2) {
      setSchoolError('Nama sekolah minimal 2 karakter.');
      return;
    }
    setSchoolSaving(true);
    setSchoolError(null);
    try {
      const response = await api.post<SchoolMutationResponse>('/admin/schools', {
        name,
        ...(newSchoolCode.trim() ? { code: newSchoolCode.trim() } : {}),
      });
      setSchools((prev) => [...prev, response.school]);
      setNewSchoolName('');
      setNewSchoolCode('');
      setNotice(`Sekolah ${response.school.name} ditambahkan. Kode sekolah: ${response.school.code}`);
    } catch (err) {
      setSchoolError(err instanceof ApiError ? err.message : 'Gagal menambah sekolah.');
    } finally {
      setSchoolSaving(false);
    }
  };

  const toggleSchoolActive = async (school: SchoolRecord) => {
    setSchoolError(null);
    try {
      const response = await api.patch<SchoolMutationResponse>(
        `/admin/schools/${school.id}`,
        { isActive: !school.isActive },
      );
      setSchools((prev) =>
        prev.map((item) => (item.id === response.school.id ? response.school : item)),
      );
      setNotice(`Sekolah ${response.school.name} ${response.school.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setSchoolError(err instanceof ApiError ? err.message : 'Gagal mengubah status sekolah.');
    }
  };

  const deleteSchool = async (school: SchoolRecord) => {
    if (!window.confirm(`Hapus sekolah ${school.name}? Tindakan ini permanen.`)) return;
    setSchoolError(null);
    try {
      await api.delete(`/admin/schools/${school.id}`);
      setSchools((prev) => prev.filter((item) => item.id !== school.id));
      setNotice(`Sekolah ${school.name} dihapus.`);
    } catch (err) {
      setSchoolError(err instanceof ApiError ? err.message : 'Gagal menghapus sekolah.');
    }
  };

  const copySchoolCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Kode sekolah ${code} disalin ke clipboard.`);
    } catch {
      setNotice(`Kode sekolah: ${code}`);
    }
  };

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await api.put<SettingsResponse>('/admin/settings', settings);
      setSettings(response.settings);
      setNotice('Pengaturan sekolah berhasil disimpan.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      {notice ? (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs">
          <CircleCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div>
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Pengaturan Sekolah</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Identitas lembaga dan preferensi sistem e-modul.
        </p>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <School className="w-4 h-4 text-rose-600" aria-hidden="true" />
            Daftar Sekolah &amp; Kode Pendaftaran Guru
          </h3>
          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            Setiap sekolah memiliki kode unik. Guru menggunakan kode sekolah saat mendaftar,
            lalu guru dapat membuat kelas dengan kode kelas untuk pendaftaran siswa.
          </p>
        </div>

        {schoolError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{schoolError}</span>
          </div>
        ) : null}

        <form onSubmit={createSchool} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-6">
            <label htmlFor="new-school-name" className="block text-[11px] font-bold text-slate-700 mb-1">
              Nama Sekolah *
            </label>
            <input
              id="new-school-name"
              type="text"
              value={newSchoolName}
              onChange={(event) => setNewSchoolName(event.target.value)}
              placeholder="Contoh: SMP Negeri 2 Harapan"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="new-school-code" className="block text-[11px] font-bold text-slate-700 mb-1">
              Kode (opsional)
            </label>
            <input
              id="new-school-code"
              type="text"
              value={newSchoolCode}
              onChange={(event) => setNewSchoolCode(event.target.value.toUpperCase())}
              placeholder="otomatis"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={schoolSaving || newSchoolName.trim().length < 2}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              {schoolSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
              Tambah Sekolah
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {schoolsLoading ? (
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Memuat daftar sekolah...
            </p>
          ) : schools.length === 0 ? (
            <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl px-3 py-3">
              Belum ada sekolah. Tambahkan sekolah pertama untuk mendapatkan kode pendaftaran guru.
            </p>
          ) : (
            schools.map((school) => (
              <div
                key={school.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-800">{school.name}</span>
                    <span
                      className={`text-[10px] font-bold rounded-full border px-1.5 py-0.5 ${
                        school.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {school.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    {school.classCount} kelas &middot; {school.teacherCount} guru &middot;{' '}
                    {school.studentCount} siswa
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <code className="text-[11px] font-extrabold tracking-wider text-rose-700 bg-rose-100 border border-rose-200 rounded-lg px-2 py-1">
                    {school.code}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copySchoolCode(school.code)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                    title="Salin kode sekolah"
                    aria-label={`Salin kode sekolah ${school.name}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleSchoolActive(school)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-amber-600 hover:border-amber-200 cursor-pointer"
                    title={school.isActive ? 'Nonaktifkan sekolah' : 'Aktifkan sekolah'}
                    aria-label={`${school.isActive ? 'Nonaktifkan' : 'Aktifkan'} ${school.name}`}
                  >
                    {school.isActive ? (
                      <Ban className="w-3.5 h-3.5" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSchool(school)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                    title="Hapus sekolah"
                    aria-label={`Hapus sekolah ${school.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <form
        onSubmit={save}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4"
      >
        <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
          <Settings className="w-4 h-4 text-rose-600" aria-hidden="true" />
          Identitas Lembaga
        </h3>

        {loading ? (
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Memuat pengaturan...
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`set-${field.key}`}
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {field.label}
                </label>
                <input
                  id={`set-${field.key}`}
                  type="text"
                  value={settings[field.key] ?? ''}
                  onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">{field.hint}</p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h3 className="font-bold text-sm text-slate-800">Preferensi Sistem</h3>
          {TOGGLES.map((toggle) => (
            <label
              key={toggle.key}
              className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={settings[toggle.key] === 'true'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    [toggle.key]: e.target.checked ? 'true' : 'false',
                  })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>
                <span className="block text-xs font-bold text-slate-800">{toggle.label}</span>
                <span className="block text-[11px] text-slate-500">{toggle.hint}</span>
              </span>
            </label>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            Simpan Pengaturan
          </button>
        </div>

      </form>
    </div>
  );
}
