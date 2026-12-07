import { useEffect, useState } from 'react';
import { CircleAlert, CircleCheck, Loader2, Save, Settings } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { SettingsResponse } from '../../lib/apiTypes';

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

  useEffect(() => {
    api
      .get<SettingsResponse>('/admin/settings')
      .then((response) => setSettings(response.settings))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Gagal memuat pengaturan.'),
      )
      .finally(() => setLoading(false));
  }, []);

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
