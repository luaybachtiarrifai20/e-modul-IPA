import { useCallback, useEffect, useState } from 'react';
import { Activity, CircleAlert, Loader2, RefreshCw, Search } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { AuditLogsResponse } from '../../lib/apiTypes';
import { cn } from '../../lib/cn';

const LIMITS = [25, 50, 100, 200];

const ACTION_STYLE = (action: string): string => {
  if (action.startsWith('admin.')) return 'bg-rose-100 text-rose-800 border-rose-200';
  if (action.startsWith('guru.')) return 'bg-purple-100 text-purple-800 border-purple-200';
  if (action.includes('failed') || action.includes('blocked')) {
    return 'bg-amber-100 text-amber-800 border-amber-200';
  }
  return 'bg-emerald-100 text-emerald-800 border-emerald-200';
};

export function AdminLogsPage() {
  const [logs, setLogs] = useState<AuditLogsResponse['logs']>([]);
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<AuditLogsResponse>(`/admin/audit-logs?limit=${limit}`);
      setLogs(response.logs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat audit log.');
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    void load();
  }, [load]);

  const keyword = query.trim().toLowerCase();
  const filtered = keyword
    ? logs.filter((log) =>
        [log.action, log.actor_email ?? '', log.detail ?? '', log.target ?? '']
          .join(' ')
          .toLowerCase()
          .includes(keyword),
      )
    : logs;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Audit Log Sistem</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Riwayat aktivitas autentikasi, penilaian guru, dan perubahan data oleh super admin.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            aria-label="Jumlah log"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            {LIMITS.map((value) => (
              <option key={value} value={value}>
                {value} terbaru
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
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-rose-600" aria-hidden="true" />
            {filtered.length} aktivitas
          </h3>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari aksi / pelaku..."
              aria-label="Cari log"
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-slim">
          <table className="w-full text-left border-collapse text-xs min-w-[760px]">
            <thead>
              <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <th className="p-3 font-bold">Waktu</th>
                <th className="p-3 font-bold">Aksi</th>
                <th className="p-3 font-bold">Pelaku</th>
                <th className="p-3 font-bold">Target</th>
                <th className="p-3 font-bold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" aria-hidden="true" />
                    Memuat audit log...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    Tidak ada aktivitas yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 align-top">
                    <td className="p-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="p-3">
                      <span
                        className={cn(
                          'text-[10px] font-bold border rounded-full px-2 py-0.5',
                          ACTION_STYLE(log.action),
                        )}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700">{log.actor_email ?? 'sistem'}</td>
                    <td className="p-3 text-slate-600 max-w-[12rem] truncate">
                      {log.target ?? '-'}
                    </td>
                    <td className="p-3 text-slate-600 max-w-[20rem]">{log.detail ?? '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
