import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CircleAlert,
  Clock,
  GraduationCap,
  Loader2,
  RefreshCw,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { AdminOverviewResponse } from '../../lib/apiTypes';
import { cn } from '../../lib/cn';

export function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .get<AdminOverviewResponse>('/admin/overview')
      .then(setData)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Gagal memuat ringkasan.'),
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const stats = data?.stats;

  const cards = [
    {
      label: 'Total Pengguna',
      value: stats?.totalUsers ?? 0,
      icon: Users,
      accent: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Siswa',
      value: stats?.siswa ?? 0,
      icon: GraduationCap,
      accent: 'text-emerald-700 bg-emerald-100',
    },
    {
      label: 'Guru',
      value: stats?.guru ?? 0,
      icon: Users,
      accent: 'text-purple-700 bg-purple-100',
    },
    {
      label: 'Super Admin',
      value: stats?.superadmin ?? 0,
      icon: ShieldCheck,
      accent: 'text-rose-700 bg-rose-100',
    },
    {
      label: 'Rata-rata Progres',
      value: `${stats?.avgProgress ?? 0}%`,
      icon: TrendingUp,
      accent: 'text-teal-700 bg-teal-100',
    },
    {
      label: 'Siswa Tuntas',
      value: stats?.completedStudents ?? 0,
      icon: Activity,
      accent: 'text-amber-700 bg-amber-100',
    },
    {
      label: 'Sudah Dinilai',
      value: stats?.gradedStudents ?? 0,
      icon: Activity,
      accent: 'text-indigo-700 bg-indigo-100',
    },
    {
      label: 'Jumlah Kelas',
      value: stats?.totalClasses ?? 0,
      icon: Users,
      accent: 'text-sky-700 bg-sky-100',
    },
    {
      label: 'Menunggu Persetujuan',
      value: stats?.pendingUsers ?? 0,
      icon: Clock,
      accent: 'text-amber-700 bg-amber-100',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Ringkasan Sistem</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Statistik penggunaan e-modul dan aktivitas terbaru pengguna.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} aria-hidden="true" />
          Muat Ulang
        </button>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <span className={cn('p-1.5 rounded-lg', card.accent)}>
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <span className="text-2xl font-extrabold text-slate-900">
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                ) : (
                  card.value
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <Activity className="w-4 h-4 text-rose-600" aria-hidden="true" />
              Aktivitas Terbaru
            </h3>
            <Link
              to="/admin/logs"
              className="text-[11px] font-bold text-rose-700 hover:text-rose-900 underline"
            >
              Lihat semua
            </Link>
          </div>
          <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto scrollbar-slim">
            {(data?.recentLogs ?? []).length === 0 ? (
              <li className="p-5 text-xs text-slate-400 text-center">Belum ada aktivitas.</li>
            ) : (
              data?.recentLogs.map((log) => (
                <li key={log.id} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800">{log.action}</p>
                    <p className="text-slate-500 truncate">
                      {log.actor_email ?? 'sistem'}
                      {log.detail ? ` — ${log.detail}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('id-ID')}
                  </span>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-800">Aksi Cepat</h3>
          <Link
            to="/admin"
            className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/50 text-xs font-bold text-slate-700"
          >
            <Users className="w-4 h-4 text-rose-600" aria-hidden="true" />
            Tambah / kelola pengguna
          </Link>
          <Link
            to="/admin"
            className="flex items-center gap-2.5 p-3 rounded-xl border border-amber-200 hover:border-amber-300 hover:bg-amber-50/60 text-xs font-bold text-slate-700"
          >
            <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
            Tinjau pendaftar baru ({stats?.pendingUsers ?? 0})
          </Link>
          <Link
            to="/admin/settings"
            className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/50 text-xs font-bold text-slate-700"
          >
            <Settings className="w-4 h-4 text-rose-600" aria-hidden="true" />
            Ubah pengaturan sekolah
          </Link>
          <Link
            to="/modul"
            className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 text-xs font-bold text-slate-700"
          >
            <GraduationCap className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            Pratinjau modul siswa
          </Link>
          <div className="text-[11px] text-slate-400 pt-1">
            Rata-rata progres dihitung dari {stats?.studentsWithProgress ?? 0} siswa yang sudah
            membuka modul.
          </div>
        </div>
      </div>

    </div>
  );
}
