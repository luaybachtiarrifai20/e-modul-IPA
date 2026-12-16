import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  BookOpenCheck,
  Check,
  CircleAlert,
  ClipboardList,
  Copy,
  Eye,
  GraduationCap,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  School,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { GuruEsdKpsAside } from '../components/guru/GuruEsdKpsAside';
import { api, ApiError } from '../lib/api';
import type {
  GuruClass,
  GuruClassesResponse,
  GuruStudent,
  GuruStudentDetailResponse,
  GuruStudentsResponse,
} from '../lib/apiTypes';
import { useAuthStore } from '../store/useAuthStore';
import { cn } from '../lib/cn';

type GradeField = 'lkpd' | 'eksperimen' | 'produk' | 'presentasi';

const GRADE_FIELDS: { key: GradeField; label: string }[] = [
  { key: 'lkpd', label: '1. Skor LKPD Digital (0-100)' },
  { key: 'eksperimen', label: '2. Skor Eksperimen & Analisis' },
  { key: 'produk', label: '3. Skor Produk 3R + ESD' },
  { key: 'presentasi', label: '4. Skor Presentasi & Komunikasi' },
];

const EMPTY_GRADES: Record<GradeField, number> = {
  lkpd: 0,
  eksperimen: 0,
  produk: 0,
  presentasi: 0,
};

interface PreviewInfo {
  observationCount: number;
  obsPhoto: string;
  hypothesis: string;
  productTitle: string;
  productFile: string;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function buildPreview(state: Record<string, unknown> | null): PreviewInfo {
  const observations = Array.isArray(state?.observationRows) ? state?.observationRows : [];
  const product =
    state?.studentProduct && typeof state.studentProduct === 'object'
      ? (state.studentProduct as Record<string, unknown>)
      : {};

  return {
    observationCount: observations.length,
    obsPhoto: textOf(state?.obsPhotoName),
    hypothesis: textOf(state?.hypothesis),
    productTitle: textOf(product.title),
    productFile: textOf(product.fileName),
  };
}

function scrollToPanel(id: string) {
  if (typeof document === 'undefined') return;
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function StudentSelect({
  id,
  value,
  onChange,
  students,
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  students: GuruStudent[];
  ariaLabel: string;
}) {
  return (
    <div className="relative">
      <GraduationCap
        className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel}
        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
      >
        <option value="">— pilih siswa —</option>
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name} · {student.className ?? '-'} · {student.progress.percent}%
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Dasbor fasilitator guru IPA.
 *
 * Tiga bagian utama: (1) pemantauan progres aktivitas kelompok, (2) panel ESD/KPS,
 * (3) panel Bimbingan & Arahan serta Penilaian Rubrik — masing-masing memiliki
 * pemilih siswa sendiri dan tautan ke halaman hasil siswa terpilih.
 */
export function GuruPage() {
  const user = useAuthStore((s) => s.user);
  const [searchParams] = useSearchParams();
  const studentParam = searchParams.get('student');
  const panelParam = searchParams.get('panel');

  const [students, setStudents] = useState<GuruStudent[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [school, setSchool] = useState<GuruClassesResponse['school']>(null);
  const [guruClasses, setGuruClasses] = useState<GuruClass[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classError, setClassError] = useState<string | null>(null);
  const [newClassName, setNewClassName] = useState('');
  const [classSaving, setClassSaving] = useState(false);

  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('');

  // Panel bimbingan & arahan
  const [guidanceId, setGuidanceId] = useState('');
  const [guidanceDraft, setGuidanceDraft] = useState('');
  const [guidanceSaving, setGuidanceSaving] = useState(false);
  const [preview, setPreview] = useState<PreviewInfo | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Panel penilaian rubrik
  const [gradeId, setGradeId] = useState('');
  const [gradeDraft, setGradeDraft] = useState<Record<GradeField, number>>(EMPTY_GRADES);
  const [noteDraft, setNoteDraft] = useState('');
  const [gradeSaving, setGradeSaving] = useState(false);

  const appliedParamRef = useRef<string | null>(null);
  const defaultedRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<GuruStudentsResponse>('/guru/students');
      setStudents(response.students);
      setClasses(response.classes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat data siswa.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadClasses = useCallback(async () => {
    setClassesLoading(true);
    setClassError(null);
    try {
      const response = await api.get<GuruClassesResponse>('/guru/classes');
      setSchool(response.school);
      setGuruClasses(response.classes);
    } catch (err) {
      setClassError(err instanceof ApiError ? err.message : 'Gagal memuat daftar kelas.');
    } finally {
      setClassesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  const createClass = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newClassName.trim();
    if (!name) {
      setClassError('Nama kelas wajib diisi.');
      return;
    }
    setClassSaving(true);
    setClassError(null);
    try {
      const response = await api.post<{ class: GuruClass | null }>('/guru/classes', { name });
      if (response.class) {
        setGuruClasses((prev) =>
          [...prev, response.class as GuruClass].sort((a, b) => a.name.localeCompare(b.name, 'id')),
        );
        setNotice(`Kelas ${response.class.name} dibuat. Kode kelas: ${response.class.code}`);
      }
      setNewClassName('');
      await load();
    } catch (err) {
      setClassError(err instanceof ApiError ? err.message : 'Gagal membuat kelas.');
    } finally {
      setClassSaving(false);
    }
  };

  const removeClass = async (cls: GuruClass) => {
    if (!window.confirm(`Hapus kelas ${cls.name} (${cls.code})?`)) return;
    setClassError(null);
    try {
      await api.delete(`/guru/classes/${cls.id}`);
      setGuruClasses((prev) => prev.filter((item) => item.id !== cls.id));
      setNotice(`Kelas ${cls.name} dihapus.`);
      await load();
    } catch (err) {
      setClassError(err instanceof ApiError ? err.message : 'Gagal menghapus kelas.');
    }
  };

  const copyCode = async (code: string, label: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`${label} ${code} disalin ke clipboard.`);
    } catch {
      setNotice(`${label}: ${code}`);
    }
  };

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return students.filter((student) => {
      const matchClass = classFilter ? student.className === classFilter : true;
      const matchQuery = keyword
        ? [student.name, student.email, student.groupName ?? '']
            .join(' ')
            .toLowerCase()
            .includes(keyword)
        : true;
      return matchClass && matchQuery;
    });
  }, [students, query, classFilter]);

  const gradeStudent = students.find((student) => student.id === gradeId) ?? null;
  const guidanceStudent = students.find((student) => student.id === guidanceId) ?? null;

  // Pilihan awal / dari tautan (?student=<id>&panel=penilaian|bimbingan).
  useEffect(() => {
    if (students.length === 0) return;

    if (studentParam && appliedParamRef.current !== studentParam) {
      const target = students.find((student) => student.id === studentParam);
      if (target) {
        appliedParamRef.current = studentParam;
        defaultedRef.current = true;
        setGradeId(target.id);
        if (panelParam === 'bimbingan') setGuidanceId(target.id);
        window.setTimeout(
          () => scrollToPanel(panelParam === 'bimbingan' ? 'panel-bimbingan' : 'panel-penilaian'),
          80,
        );
      }
      return;
    }

    if (!defaultedRef.current && !gradeId && !guidanceId) {
      defaultedRef.current = true;
      setGradeId(students[0].id);
      setGuidanceId(students[0].id);
    }
  }, [students, studentParam, panelParam, gradeId, guidanceId]);

  // Sinkronkan formulir dengan siswa yang dipilih pada masing-masing panel.
  useEffect(() => {
    if (!gradeStudent) return;
    setGradeDraft({ ...gradeStudent.grades });
    setNoteDraft(gradeStudent.appreciationNote);
  }, [gradeStudent]);

  useEffect(() => {
    if (!guidanceStudent) return;
    setGuidanceDraft(guidanceStudent.guidance);
  }, [guidanceStudent]);

  // Pratinjau isian modul siswa untuk panel bimbingan.
  useEffect(() => {
    if (!guidanceId) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    api
      .get<GuruStudentDetailResponse>(`/guru/students/${guidanceId}`)
      .then((response) => {
        if (!cancelled) setPreview(buildPreview(response.state));
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [guidanceId]);

  const averageDraft = Math.round(
    (gradeDraft.lkpd + gradeDraft.eksperimen + gradeDraft.produk + gradeDraft.presentasi) / 4,
  );

  const gradedCount = students.filter(
    (student) =>
      student.grades.lkpd +
        student.grades.eksperimen +
        student.grades.produk +
        student.grades.presentasi >
      0,
  ).length;

  const saveGrades = async () => {
    if (!gradeStudent) return;
    setGradeSaving(true);
    setError(null);
    try {
      await api.put(`/guru/students/${gradeStudent.id}/grades`, {
        ...gradeDraft,
        appreciationNote: noteDraft,
      });
      setNotice(`Penilaian untuk ${gradeStudent.name} tersimpan ke rapor siswa.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan nilai.');
    } finally {
      setGradeSaving(false);
    }
  };

  const saveGuidance = async () => {
    if (!guidanceStudent) return;
    setGuidanceSaving(true);
    setError(null);
    try {
      await api.put(`/guru/students/${guidanceStudent.id}/guidance`, {
        guidance: guidanceDraft,
      });
      setNotice(`Arahan bimbingan untuk ${guidanceStudent.name} berhasil dikirim.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim arahan.');
    } finally {
      setGuidanceSaving(false);
    }
  };

  const focusGrade = (student: GuruStudent) => {
    setGradeId(student.id);
    scrollToPanel('panel-penilaian');
  };

  const focusGuidance = (student: GuruStudent) => {
    setGuidanceId(student.id);
    scrollToPanel('panel-bimbingan');
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans">
      <AppHeader />

      {notice ? (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs sm:text-sm print:hidden">
          <Check className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <section className="rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white p-5 sm:p-7 shadow-md">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-purple-500/30 border border-purple-300/30 px-3 py-1 rounded-full text-purple-200">
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              Panel Fasilitator &amp; Penilaian Guru IPA
            </span>
            <h1 className="text-lg sm:text-2xl font-extrabold leading-snug">
              Monitoring Aktivitas Siswa, Bimbingan &amp; Penilaian Rubrik
            </h1>
            <p className="text-xs sm:text-sm text-purple-100/85 max-w-3xl leading-relaxed">
              Memantau keterlaksanaan langkah pembelajaran berbasis ESD, memberikan arahan selama
              observasi/eksperimen, serta menilai proses &amp; produk karya siswa. Saat membuka
              modul pada Mode Siswa, tampilannya bersifat baca-saja: Anda dapat melihat jawaban
              siswa tanpa mengubah isian atau mengunggah berkas. Selamat datang,{' '}
              {user?.name ?? 'Guru'}.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <span className="text-[11px] font-semibold bg-white/10 border border-white/20 rounded-full px-3 py-1">
                {students.length} siswa
              </span>
              <span className="text-[11px] font-semibold bg-white/10 border border-white/20 rounded-full px-3 py-1">
                {classes.length} kelas
              </span>
              <span className="text-[11px] font-semibold bg-emerald-500/25 border border-emerald-300/40 rounded-full px-3 py-1">
                {gradedCount} siswa sudah dinilai
              </span>
              <Link
                to="/modul"
                className="inline-flex items-center gap-1.5 bg-white text-purple-900 hover:bg-purple-50 text-[11px] font-bold px-3.5 py-2 rounded-xl"
                title="Buka modul dalam mode baca-saja, lalu pilih siswa untuk melihat jawabannya"
              >
                <BookOpenCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Buka Modul (Baca-saja)
              </Link>
            </div>
          </div>
        </section>

        {error ? (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-base text-slate-800 flex items-center gap-2">
                <School className="w-5 h-5 text-purple-600" aria-hidden="true" />
                Kelas Saya &amp; Kode Pendaftaran Siswa
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {school ? (
                  <>
                    Anda terdaftar di <strong>{school.name}</strong>. Bagikan{' '}
                    <strong>kode kelas</strong> kepada siswa agar mereka dapat mendaftar dan
                    otomatis masuk ke kelas &amp; sekolah yang sama.
                  </>
                ) : (
                  'Akun super admin tidak terikat pada satu sekolah; daftar ini menampilkan seluruh kelas.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadClasses()}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Muat ulang daftar kelas"
              aria-label="Muat ulang daftar kelas"
            >
              <RefreshCw
                className={cn('w-4 h-4', classesLoading && 'animate-spin')}
                aria-hidden="true"
              />
            </button>
          </div>

          {school ? (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-slate-500 uppercase tracking-wider">Sekolah:</span>
              <span className="font-bold text-slate-800">{school.name}</span>
              <span className="text-slate-400">&middot;</span>
              <span className="font-bold text-slate-500 uppercase tracking-wider">
                Kode Sekolah:
              </span>
              <code className="font-extrabold tracking-wider text-slate-700 bg-slate-100 border border-slate-200 rounded-lg px-2 py-0.5">
                {school.code}
              </code>
            </div>
          ) : null}

          {classError ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{classError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              {classesLoading ? (
                <p className="text-xs text-slate-400 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Memuat daftar kelas...
                </p>
              ) : guruClasses.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl px-3 py-3">
                  Belum ada kelas. Buat kelas baru agar siswa dapat mendaftar dengan kode kelas.
                </p>
              ) : (
                guruClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-800 block truncate">
                        {cls.name}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {cls.studentCount} siswa
                        {!school ? ` · ${cls.schoolName}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <code className="text-[11px] font-extrabold tracking-wider text-purple-700 bg-purple-100 border border-purple-200 rounded-lg px-2 py-1">
                        {cls.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyCode(cls.code, 'Kode kelas')}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-purple-700 hover:border-purple-200 cursor-pointer"
                        title="Salin kode kelas"
                        aria-label={`Salin kode kelas ${cls.name}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {school && cls.studentCount === 0 ? (
                        <button
                          type="button"
                          onClick={() => void removeClass(cls)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          title="Hapus kelas"
                          aria-label={`Hapus kelas ${cls.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>

            {school ? (
              <form
                onSubmit={createClass}
                className="rounded-xl border border-dashed border-purple-300 bg-purple-50/40 p-3.5 space-y-2"
              >
                <label
                  htmlFor="new-class-name"
                  className="block text-xs font-bold text-slate-700"
                >
                  Buat Kelas Baru
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="new-class-name"
                    type="text"
                    value={newClassName}
                    onChange={(event) => setNewClassName(event.target.value)}
                    placeholder="Contoh: VII-A"
                    className="flex-1 min-w-[10rem] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={classSaving || newClassName.trim().length === 0}
                    className="inline-flex items-center gap-1.5 bg-purple-700 hover:bg-purple-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-[11px] font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                  >
                    {classSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    Buat Kelas
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Kode kelas unik dibuat otomatis dan dapat disalin untuk dibagikan kepada siswa.
                </p>
              </form>
            ) : null}
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-9 space-y-6 min-w-0">
            <section className="bg-white rounded-2xl border border-slate-200 shadow-xs">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-base text-slate-800 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-purple-600" aria-hidden="true" />
                  Pemantauan Progres Aktivitas Kelompok
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Cari siswa / kelompok..."
                      aria-label="Cari siswa atau kelompok"
                      className="pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-44 sm:w-52 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <select
                    value={classFilter}
                    onChange={(event) => setClassFilter(event.target.value)}
                    aria-label="Filter kelas"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                  >
                    <option value="">Semua Kelas</option>
                    {classes.map((className) => (
                      <option key={className} value={className}>
                        {className}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => void load()}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title="Muat ulang data"
                    aria-label="Muat ulang data"
                  >
                    <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto scrollbar-slim">
                <table className="w-full text-left border-collapse text-xs min-w-[860px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <th className="p-3 font-bold">Nama Kelompok</th>
                      <th className="p-3 font-bold">Perwakilan Siswa</th>
                      <th className="p-3 font-bold">Progres E-Modul</th>
                      <th className="p-3 font-bold">Status Aktivitas</th>
                      <th className="p-3 font-bold text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          <Loader2 className="w-4 h-4 animate-spin inline mr-2" aria-hidden="true" />
                          Memuat data siswa...
                        </td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          Tidak ada siswa yang cocok dengan filter.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((student) => {
                        const active = student.progress.percent > 0 && student.progress.percent < 100;
                        return (
                          <tr key={student.id} className="hover:bg-slate-50">
                            <td className="p-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-slate-800">
                                  {student.groupName ?? 'Tanpa kelompok'}
                                </span>
                                {active ? (
                                  <span className="text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200 rounded-full px-1.5 py-0.5">
                                    Aktif
                                  </span>
                                ) : null}
                              </div>
                              <span className="text-[11px] text-slate-500">
                                {student.className ?? '-'}
                              </span>
                            </td>
                            <td className="p-3">
                              <span className="font-semibold text-slate-800 block">
                                {student.name}
                              </span>
                              <span className="text-[11px] text-slate-500">{student.email}</span>
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-2">
                                <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-600"
                                    style={{ width: `${student.progress.percent}%` }}
                                  />
                                </div>
                                <span className="font-bold text-emerald-700">
                                  {student.progress.percent}%
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  (Tahap {student.progress.maxUnlockedStep}/10)
                                </span>
                              </div>
                            </td>
                            <td className="p-3">
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold whitespace-nowrap">
                                {student.progress.status}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => focusGrade(student)}
                                  className="p-1.5 rounded-lg border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 cursor-pointer"
                                  title={`Nilai ${student.name}`}
                                  aria-label={`Nilai ${student.name}`}
                                >
                                  <ClipboardList className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => focusGuidance(student)}
                                  className="p-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                                  title={`Kirim arahan ke ${student.name}`}
                                  aria-label={`Kirim arahan ke ${student.name}`}
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </button>
                                <Link
                                  to={`/guru/siswa/${student.id}`}
                                  className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  title={`Lihat hasil ${student.name}`}
                                  aria-label={`Lihat hasil ${student.name}`}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                  to={`/modul?cek=${student.id}`}
                                  className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                  title={`Cek modul ${student.name} (baca-saja)`}
                                  aria-label={`Cek modul ${student.name} (baca-saja)`}
                                >
                                  <BookOpenCheck className="w-3.5 h-3.5" />
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>

                </table>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section
              id="panel-bimbingan"
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3 scroll-mt-24"
            >
              <div>
                <h2 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-purple-600" aria-hidden="true" />
                  Bimbingan &amp; Arahan Aktivitas Siswa
                </h2>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Pesan ini langsung tampil pada panel informasi siswa selama tahap observasi dan
                  eksperimen berlangsung.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[11rem]">
                    <StudentSelect
                      id="guidance-student"
                      value={guidanceId}
                      onChange={setGuidanceId}
                      students={students}
                      ariaLabel="Pilih siswa untuk bimbingan"
                    />
                  </div>
                  {guidanceStudent ? (
                    <Link
                      to={`/guru/siswa/${guidanceStudent.id}`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1.5 rounded-xl"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      Hasil siswa
                    </Link>
                  ) : null}
                </div>
              </div>

              <textarea
                rows={4}
                value={guidanceDraft}
                onChange={(event) => setGuidanceDraft(event.target.value)}
                aria-label="Arahan bimbingan untuk siswa"
                placeholder="Tulis arahan untuk siswa terpilih..."
                disabled={!guidanceStudent}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:bg-slate-50 disabled:text-slate-400"
              />

              <button
                type="button"
                onClick={() => void saveGuidance()}
                disabled={
                  !guidanceStudent || guidanceDraft.trim().length === 0 || guidanceSaving
                }
                className="inline-flex items-center gap-1.5 bg-purple-700 hover:bg-purple-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-[11px] font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                {guidanceSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Kirim Arahan ke Siswa
              </button>

              {guidanceStudent ? (
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 text-[11px] space-y-1">
                  <p className="font-bold text-slate-700">
                    Pratinjau Isian {guidanceStudent.name}:
                  </p>
                  {previewLoading ? (
                    <p className="text-slate-400 flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      Memuat isian modul siswa...
                    </p>
                  ) : preview ? (
                    <>
                      <p className="text-slate-600">
                        <span className="font-semibold text-slate-700">Data Observasi LKPD:</span>{' '}
                        {preview.observationCount} jenis sampah tercatat
                        {preview.obsPhoto ? ` (${preview.obsPhoto})` : ''}.
                      </p>
                      <p className="text-slate-600">
                        <span className="font-semibold text-slate-700">Hipotesis:</span>{' '}
                        &ldquo;{preview.hypothesis || 'belum diisi'}&rdquo;
                      </p>
                      <p className="text-slate-600">
                        <span className="font-semibold text-slate-700">Produk Diunggah:</span>{' '}
                        {preview.productTitle || 'belum ada produk'}
                        {preview.productFile ? ` (${preview.productFile})` : ''}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Progres {guidanceStudent.progress.percent}% (
                        {guidanceStudent.progress.maxUnlockedStep}/10 tahap) &middot;{' '}
                        {guidanceStudent.progress.status}
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-400">
                      Siswa ini belum menyimpan data modul, atau server sedang tidak dapat dihubungi.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Pilih siswa terlebih dahulu untuk melihat pratinjau isian modulnya.
                </p>
              )}
            </section>

            <section
              id="panel-penilaian"
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3 scroll-mt-24"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    Penilaian Proses &amp; Hasil Siswa
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Empat rubrik penilaian yang langsung tercatat pada rapor siswa.
                  </p>
                </div>
                <span className="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                  Rata-rata: {averageDraft}/100
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[11rem]">
                  <StudentSelect
                    id="grade-student"
                    value={gradeId}
                    onChange={setGradeId}
                    students={students}
                    ariaLabel="Pilih siswa untuk dinilai"
                  />
                </div>
                {gradeStudent ? (
                  <Link
                    to={`/guru/siswa/${gradeStudent.id}`}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-xl"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Hasil siswa
                  </Link>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {GRADE_FIELDS.map((field) => (
                  <div key={field.key} className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`grade-${field.key}`}
                      className="text-[11px] font-bold text-slate-700 leading-snug"
                    >
                      {field.label}
                    </label>
                    <input
                      id={`grade-${field.key}`}
                      type="number"
                      min={0}
                      max={100}
                      value={gradeDraft[field.key]}
                      disabled={!gradeStudent}
                      onChange={(event) =>
                        setGradeDraft((prev) => ({
                          ...prev,
                          [field.key]: Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                        }))
                      }
                      className="w-20 shrink-0 px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label
                  htmlFor="appreciation-note"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  Umpan Balik &amp; Apresiasi Akhir (Tampil di Rapor Siswa):
                </label>
                <textarea
                  id="appreciation-note"
                  rows={3}
                  value={noteDraft}
                  disabled={!gradeStudent}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void saveGrades()}
                  disabled={!gradeStudent || gradeSaving}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-[11px] font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  {gradeSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  Simpan Penilaian ke Rapor Siswa
                </button>

                {gradeStudent ? (
                  <span className="text-[10px] text-slate-500">
                    {gradeStudent.name} &middot; {gradeStudent.className ?? '-'} &middot; progres{' '}
                    {gradeStudent.progress.percent}%
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">
                    Pilih siswa untuk mengisi rubrik penilaian.
                  </span>
                )}
              </div>
            </section>
            </div>
          </div>

          <aside className="xl:col-span-3">
            <GuruEsdKpsAside />
          </aside>
        </div>

      </main>
    </div>
  );
}
