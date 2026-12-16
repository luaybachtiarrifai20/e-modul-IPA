import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpenCheck,
  CircleAlert,
  ClipboardList,
  Eye,
  GraduationCap,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserRoundSearch,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type {
  GuruStudentsResponse,
  ModuleReviewResponse,
  ReviewStudent,
  Role,
} from '../../lib/apiTypes';
import {
  applyReviewState,
  restoreModuleSnapshot,
  snapshotModuleState,
  useModuleStore,
} from '../../store/useModuleStore';
import { cn } from '../../lib/cn';

export interface ReviewModeInfo {
  active: boolean;
  studentName: string | null;
}

interface GuruReviewBarProps {
  role: Role;
  onModeChange: (info: ReviewModeInfo) => void;
}

interface ReviewInfo {
  hasState: boolean;
  updatedAt: string | null;
  progress: number;
  unlocked: number;
}

function formatDateTime(value: string | null): string {
  if (!value) return 'belum pernah menyimpan';
  return new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/**
 * Bilah "Mode Guru" pada halaman modul.
 *
 * Guru dapat memilih siswa lalu memeriksa isi modul siswa tersebut (Cek Modul).
 * Saat aktif, modul dikunci menjadi baca-saja oleh ModulePage dan data guru
 * sendiri dipulihkan begitu guru keluar dari mode ini.
 */
export function GuruReviewBar({ role, onModeChange }: GuruReviewBarProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('cek');

  const [students, setStudents] = useState<ReviewStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [loadingState, setLoadingState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<ReviewInfo | null>(null);

  const updateTeacherGrades = useModuleStore((s) => s.updateTeacherGrades);
  const setTeacherGuidance = useModuleStore((s) => s.setTeacherGuidance);
  const goToStep = useModuleStore((s) => s.goToStep);

  const snapshotRef = useRef<Record<string, unknown> | null>(null);
  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;

  const selected = useMemo(
    () => students.find((student) => student.id === selectedId) ?? null,
    [students, selectedId],
  );

  const loadStudents = () => {
    setLoadingStudents(true);
    setError(null);
    api
      .get<GuruStudentsResponse>('/guru/students')
      .then((response) => setStudents(response.students))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar siswa.'),
      )
      .finally(() => setLoadingStudents(false));
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get<GuruStudentsResponse>('/guru/students')
      .then((response) => {
        if (!cancelled) setStudents(response.students);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar siswa.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStudents(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectStudent = (studentId: string) => {
    const next = new URLSearchParams(searchParams);
    if (studentId) next.set('cek', studentId);
    else next.delete('cek');
    setSearchParams(next, { replace: true });
  };

  // Terapkan / lepaskan Mode Cek Modul sesuai siswa yang dipilih pada URL.
  useEffect(() => {
    if (!selectedId) {
      if (snapshotRef.current) {
        restoreModuleSnapshot(snapshotRef.current);
        snapshotRef.current = null;
      }
      setInfo(null);
      setLoadingState(false);
      onModeChangeRef.current({ active: false, studentName: null });
      return;
    }

    if (!selected) {
      if (!loadingStudents) {
        setError('Siswa yang dipilih tidak ditemukan. Silakan pilih siswa lain.');
        onModeChangeRef.current({ active: false, studentName: null });
      }
      return;
    }

    let cancelled = false;
    setLoadingState(true);
    setError(null);

    if (!snapshotRef.current) snapshotRef.current = snapshotModuleState();

    api
      .get<ModuleReviewResponse>(`/module-state/${selected.id}`)
      .then((response) => {
        if (cancelled) return;

        applyReviewState(response.state, {
          name: selected.name,
          className: selected.className ?? '-',
          groupName: selected.groupName ?? 'Tanpa kelompok',
          groupMembers: selected.groupMembers ?? '',
        });

        // Nilai rubrik & arahan milik siswa ikut ditampilkan pada rapor tahap 10.
        updateTeacherGrades({
          ...selected.grades,
          appreciationNote: selected.appreciationNote,
        });
        setTeacherGuidance(selected.guidance);
        goToStep(1);
        setInfo({
          hasState: Boolean(response.state),
          updatedAt: response.updatedAt,
          progress: selected.progress.percent,
          unlocked: selected.progress.maxUnlockedStep,
        });
        onModeChangeRef.current({ active: true, studentName: selected.name });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'Gagal memuat modul siswa.');
        onModeChangeRef.current({ active: false, studentName: null });
      })
      .finally(() => {
        if (!cancelled) setLoadingState(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedId,
    selected,
    loadingStudents,
    goToStep,
    updateTeacherGrades,
    setTeacherGuidance,
  ]);

  // Saat meninggalkan halaman modul, kembalikan state modul milik guru.
  useEffect(
    () => () => {
      if (snapshotRef.current) {
        restoreModuleSnapshot(snapshotRef.current);
        snapshotRef.current = null;
      }
    },
    [],
  );

  const reviewing = Boolean(selectedId && selected && info);
  const dashboardLabel = role === 'superadmin' ? 'Panel Admin' : 'Dasbor Penilaian';
  const dashboardPath = role === 'superadmin' ? '/admin' : '/guru';

  return (
    <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white border-b border-purple-700/40 print:hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              {role === 'superadmin' ? (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold flex flex-wrap items-center gap-1.5">
                <span>Mode Guru</span>
                {reviewing ? (
                  <span className="text-[10px] font-bold bg-amber-400 text-amber-950 px-1.5 py-0.5 rounded">
                    CEK MODUL &middot; BACA-SAJA
                  </span>
                ) : (
                  <span className="text-[10px] font-bold bg-emerald-400/90 text-emerald-950 px-1.5 py-0.5 rounded">
                    PRATINJAU
                  </span>
                )}
              </p>
              <p className="text-[11px] text-purple-100/85 leading-snug max-w-2xl">
                {reviewing
                  ? `Menampilkan isi modul milik ${selected?.name ?? 'siswa'}. Seluruh tahap dibuka untuk diperiksa, namun tidak dapat diubah.`
                  : 'Pratinjau baca-saja: guru tidak dapat mengubah jawaban atau mengunggah berkas. Pilih siswa di kanan untuk memeriksa hasil pekerjaannya (Cek Modul).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="guru-review-student"
              className="text-[11px] font-bold text-purple-100 whitespace-nowrap"
            >
              Cek Modul Siswa:
            </label>
            <div className="relative">
              <UserRoundSearch
                className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="guru-review-student"
                value={selectedId ?? ''}
                onChange={(event) => selectStudent(event.target.value)}
                className="pl-8 pr-3 py-2 rounded-xl text-xs bg-white text-slate-800 border border-white/40 min-w-[13rem] max-w-[19rem] focus:outline-none focus:ring-2 focus:ring-purple-400"
              >
                <option value="">— pilih siswa —</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} · {student.className ?? '-'} · {student.progress.percent}%
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={loadStudents}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
              title="Muat ulang daftar siswa"
              aria-label="Muat ulang daftar siswa"
            >
              <RefreshCw
                className={cn('w-4 h-4', loadingStudents && 'animate-spin')}
                aria-hidden="true"
              />
            </button>

            {selectedId ? (
              <button
                type="button"
                onClick={() => selectStudent('')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Selesai Cek
              </button>
            ) : (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                {dashboardLabel}
              </Link>
            )}
          </div>
        </div>

        {reviewing && selected && info ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px]">
            <span className="inline-flex items-center gap-1 bg-white/10 border border-white/20 rounded-full px-2.5 py-1 font-semibold">
              <GraduationCap className="w-3 h-3" aria-hidden="true" />
              {selected.name} · {selected.className ?? '-'} ·{' '}
              {selected.groupName ?? 'Tanpa kelompok'}
            </span>
            <span className="bg-emerald-500/25 border border-emerald-300/40 rounded-full px-2.5 py-1 font-semibold">
              Progres siswa: {info.progress}% ({info.unlocked}/10 tahap)
            </span>
            <span className="bg-white/10 border border-white/20 rounded-full px-2.5 py-1">
              Nilai rata-rata guru: {selected.average}
            </span>
            <span className="bg-white/10 border border-white/20 rounded-full px-2.5 py-1">
              Terakhir diperbarui: {formatDateTime(info.updatedAt)}
            </span>
            <Link
              to={`/guru?student=${selected.id}&panel=penilaian`}
              className="inline-flex items-center gap-1 bg-amber-400 hover:bg-amber-300 text-amber-950 rounded-full px-2.5 py-1 font-bold"
            >
              <BookOpenCheck className="w-3 h-3" aria-hidden="true" />
              Beri nilai siswa ini
            </Link>
            <Link
              to={`/guru/siswa/${selected.id}`}
              className="inline-flex items-center gap-1 bg-white/15 hover:bg-white/25 border border-white/30 rounded-full px-2.5 py-1 font-bold"
            >
              <ClipboardList className="w-3 h-3" aria-hidden="true" />
              Halaman hasil siswa
            </Link>
          </div>
        ) : null}

        {loadingState ? (
          <p className="text-[11px] text-purple-100 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            Memuat isi modul siswa...
          </p>
        ) : null}

        {reviewing && info && !info.hasState ? (
          <p className="text-[11px] text-amber-200 flex items-start gap-1.5">
            <CircleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            Siswa ini belum pernah menyimpan data modul. Yang tampil adalah contoh isi modul.
          </p>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-300/50 bg-rose-500/20 px-3 py-2 text-[11px] text-rose-50"
          >
            <CircleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

      </div>
    </div>
  );
}
