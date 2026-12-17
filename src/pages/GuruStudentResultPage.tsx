import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpenCheck,
  CircleAlert,
  ClipboardList,
  FlaskConical,
  Leaf,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  Target,
  Users,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { api, ApiError } from '../lib/api';
import type { GuruStudent, GuruStudentDetailResponse } from '../lib/apiTypes';
import { cn } from '../lib/cn';

type GradeKey = 'lkpd' | 'eksperimen' | 'produk' | 'presentasi';

const GRADE_META: { key: GradeKey; label: string; hint: string }[] = [
  { key: 'lkpd', label: 'Skor LKPD Digital', hint: 'Kelengkapan data observasi & analisis' },
  { key: 'eksperimen', label: 'Skor Eksperimen & Analisis', hint: 'Pengamatan penguraian sampah' },
  { key: 'produk', label: 'Skor Produk 3R + ESD', hint: 'Karya upcycling & nilai ESD' },
  { key: 'presentasi', label: 'Skor Presentasi & Komunikasi', hint: 'Penyajian hasil & refleksi' },
];

interface ObservationLike {
  wasteName?: string;
  category?: string;
  quantity?: string;
  location?: string;
  source?: string;
}

interface ExperimentLike {
  day?: string;
  organicCond?: string;
  plasticCond?: string;
  notes?: string;
}

interface ProductLike {
  type?: string;
  title?: string;
  description?: string;
  fileName?: string;
  submitted?: boolean;
}

function readArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function formatDateTime(value: string | null): string {
  if (!value) return 'belum pernah menyimpan';
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function ScoreBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const tone = clamped >= 85 ? 'bg-emerald-600' : clamped >= 70 ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <div
      className="h-2 w-full bg-slate-200 rounded-full overflow-hidden"
      role="img"
      aria-label={`Skor ${clamped} dari 100`}
    >
      <div
        className={cn('h-full rounded-full transition-all', tone)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}


/**
 * Halaman hasil belajar satu siswa (dibuka dari dasbor guru).
 *
 * Menampilkan rapor lengkap: progres modul, empat skor rubrik, umpan balik,
 * arahan guru, serta ringkasan pekerjaan siswa (LKPD, eksperimen, produk, kuis).
 */
export function GuruStudentResultPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const [student, setStudent] = useState<GuruStudent | null>(null);
  const [state, setState] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<GuruStudentDetailResponse>(`/guru/students/${studentId}`);
      setStudent(response.student);
      setState(response.state);
    } catch (err) {
      setStudent(null);
      setError(err instanceof ApiError ? err.message : 'Gagal memuat hasil siswa.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const observations = readArray<ObservationLike>(state?.observationRows);
  const experiments = readArray<ExperimentLike>(state?.experimentLogs);
  const product = readRecord(state?.studentProduct) as ProductLike;
  const quizAnswered = Object.keys(readRecord(state?.quizAnswers)).length;
  const hypothesis = readText(state?.hypothesis);
  const problemStatement = readText(state?.problemStatement);
  const analysis3R = readText(state?.analysis3RConclusion);
  const reflection = readText(state?.reflectionText);
  const obsPhoto = readText(state?.obsPhotoName);
  const expPhoto = readText(state?.expPhotoName);
  const quizSubmitted = state?.quizSubmitted === true;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans">
      <AppHeader />

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/guru"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-purple-700 bg-white border border-slate-200 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Dasbor Guru
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-xl cursor-pointer"
            >
              <RefreshCw
                className={cn('w-3.5 h-3.5', loading && 'animate-spin')}
                aria-hidden="true"
              />
              Muat ulang
            </button>
            {student ? (
              <>
                <Link
                  to={`/guru?student=${student.id}&panel=penilaian`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white px-3.5 py-2 rounded-xl"
                >
                  <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                  Beri Nilai
                </Link>
                <Link
                  to={`/guru?student=${student.id}&panel=bimbingan`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl"
                >
                  <MessageSquareQuote className="w-3.5 h-3.5" aria-hidden="true" />
                  Kirim Arahan
                </Link>
                <Link
                  to={`/modul?cek=${student.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-xl"
                >
                  <BookOpenCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Buka Modul (Baca-saja)
                </Link>
              </>
            ) : null}
          </div>
        </div>

        {loading && !student ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" aria-hidden="true" />
            Memuat hasil belajar siswa...
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {student ? (
          <>
            <section className="rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white p-5 sm:p-7 shadow-md">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-purple-500/30 border border-purple-300/30 px-3 py-1 rounded-full text-purple-200">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    Rapor Hasil Belajar Siswa
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold">{student.name}</h1>
                  <p className="text-xs sm:text-sm text-purple-100/85">
                    {student.className ?? '-'} &middot; {student.groupName ?? 'Tanpa kelompok'}{' '}
                    &middot; {student.email}
                  </p>
                  <p className="text-[11px] text-purple-100/70">
                    Anggota kelompok: {student.groupMembers ?? '-'}
                  </p>
                </div>
                <div className="text-center bg-white/10 border border-white/20 rounded-2xl px-5 py-3">
                  <span className="text-3xl sm:text-4xl font-black block leading-none">
                    {student.average}
                  </span>
                  <span className="text-[11px] font-bold text-purple-200">rata-rata rubrik</span>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Progres E-Modul
                </p>
                <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                  {student.progress.percent}%
                </p>
                <div className="mt-2 h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${student.progress.percent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Tahap {student.progress.maxUnlockedStep}/10
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Status Aktivitas
                </p>
                <p className="text-sm font-extrabold text-slate-800 mt-1.5">
                  {student.progress.status}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {student.progress.hasState
                    ? 'Data modul siswa tersimpan di server.'
                    : 'Siswa belum menyimpan data modul.'}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Data Terkumpul
                </p>
                <p className="text-2xl font-extrabold text-purple-700 mt-1">
                  {observations.length}
                  <span className="text-xs font-bold text-slate-500"> baris LKPD</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {experiments.length} catatan eksperimen &middot; {quizAnswered} jawaban kuis
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Terakhir Diperbarui
                </p>
                <p className="text-sm font-extrabold text-slate-800 mt-1.5">
                  {formatDateTime(student.stateUpdatedAt)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Login terakhir: {formatDateTime(student.lastLoginAt)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-base text-slate-800 flex items-center gap-2">
                      <ClipboardList className="w-5 h-5 text-purple-600" aria-hidden="true" />
                      Penilaian Proses &amp; Hasil Siswa
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Empat rubrik penilaian guru (skala 0-100) yang tercatat pada rapor siswa.
                    </p>
                  </div>
                  <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                    Rata-rata: {student.average}/100
                  </span>
                </div>

                <div className="space-y-3">
                  {GRADE_META.map((field) => (
                    <div key={field.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-800">{field.label}</p>
                          <p className="text-[11px] text-slate-500">{field.hint}</p>
                        </div>
                        <span className="text-sm font-extrabold text-slate-900">
                          {student.grades[field.key]}
                        </span>
                      </div>
                      <ScoreBar value={student.grades[field.key]} />
                    </div>
                  ))}
                </div>
              </section>

              <div className="space-y-5">
                <section className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 shadow-xs">
                  <h2 className="font-bold text-sm text-emerald-900 flex items-center gap-2">
                    <Target className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    Umpan Balik &amp; Apresiasi Akhir
                  </h2>
                  <p className="text-xs text-emerald-900/90 leading-relaxed mt-2 whitespace-pre-line">
                    {student.appreciationNote || 'Guru belum menuliskan umpan balik untuk siswa ini.'}
                  </p>
                </section>

                <section className="bg-purple-50 rounded-2xl border border-purple-200 p-5 shadow-xs">
                  <h2 className="font-bold text-sm text-purple-900 flex items-center gap-2">
                    <MessageSquareQuote className="w-4 h-4 text-purple-700" aria-hidden="true" />
                    Bimbingan &amp; Arahan Guru
                  </h2>
                  <p className="text-xs text-purple-900/90 leading-relaxed mt-2 whitespace-pre-line">
                    {student.guidance || 'Belum ada arahan bimbingan yang dikirim ke siswa ini.'}
                  </p>
                </section>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100">
                  <h2 className="font-bold text-base text-slate-800 flex items-center gap-2">
                    <Leaf className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                    Ringkasan Pekerjaan Modul
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Data yang diisi siswa pada modul, ditampilkan apa adanya untuk keperluan
                    penilaian proses.
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Data Observasi LKPD ({observations.length})
                    </h3>
                    {observations.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Belum ada baris LKPD.</p>
                    ) : (
                      <div className="overflow-x-auto scrollbar-slim rounded-xl border border-slate-200">
                        <table className="w-full text-left text-[11px] border-collapse min-w-[430px]">
                          <thead>
                            <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                              <th className="p-2 font-bold">Jenis Sampah</th>
                              <th className="p-2 font-bold">Kategori</th>
                              <th className="p-2 font-bold">Jumlah</th>
                              <th className="p-2 font-bold">Lokasi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {observations.map((row, index) => (
                              <tr key={`${row.wasteName ?? 'baris'}-${index}`}>
                                <td className="p-2 text-slate-800">{row.wasteName ?? '-'}</td>
                                <td className="p-2 text-slate-600">{row.category ?? '-'}</td>
                                <td className="p-2 text-slate-600">{row.quantity ?? '-'}</td>
                                <td className="p-2 text-slate-600">{row.location ?? '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Tautan foto observasi: {obsPhoto || 'belum dilampirkan'} &middot; Tautan foto
                      eksperimen: {expPhoto || 'belum dilampirkan'}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Log Eksperimen ({experiments.length})
                    </h3>
                    {experiments.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Belum ada catatan eksperimen.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {experiments.map((log, index) => (
                          <li
                            key={`${log.day ?? 'hari'}-${index}`}
                            className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2.5"
                          >
                            <span className="font-bold text-slate-800">{log.day ?? '-'}</span>
                            <span className="text-slate-600">
                              {' '}
                              &mdash; organik: {log.organicCond ?? '-'}; plastik:{' '}
                              {log.plasticCond ?? '-'}
                            </span>
                            {log.notes ? (
                              <span className="block text-slate-500 mt-0.5">{log.notes}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
                <h2 className="font-bold text-base text-slate-800 flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-indigo-600" aria-hidden="true" />
                  Analisis, Produk &amp; Evaluasi
                </h2>

                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Rumusan Masalah
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">
                    {problemStatement || 'Belum diisi siswa.'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Hipotesis
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1 italic">
                    {hypothesis ? `"${hypothesis}"` : 'Belum diisi siswa.'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Kesimpulan Analisis 3R
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">
                    {analysis3R || 'Belum diisi siswa.'}
                  </p>
                </div>

                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3">
                  <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
                    Produk Karya Siswa
                  </h3>
                  <p className="text-xs font-bold text-indigo-900 mt-1">
                    {product.title || 'Belum ada produk'}
                    {product.type ? ` (${product.type})` : ''}
                  </p>
                  {product.description ? (
                    <p className="text-[11px] text-indigo-800/90 mt-1 leading-relaxed">
                      {product.description}
                    </p>
                  ) : null}
                  <p className="text-[11px] text-indigo-700 mt-1">
                    Tautan produk: {product.fileName || 'belum dilampirkan'} &middot; Status:{' '}
                    {product.submitted ? 'sudah dikumpulkan' : 'belum dikumpulkan'}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
                  <p>
                    <span className="font-bold text-slate-700">Kuis evaluasi:</span> {quizAnswered}{' '}
                    jawaban tercatat &middot; {quizSubmitted ? 'sudah submit' : 'belum submit'}
                  </p>
                  <p className="leading-relaxed">
                    <span className="font-bold text-slate-700">Refleksi siswa:</span>{' '}
                    {reflection || 'belum diisi.'}
                  </p>
                </div>
              </section>

            </div>

          </>
        ) : null}
      </main>
    </div>
  );
}
