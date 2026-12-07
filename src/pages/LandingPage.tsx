import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  GraduationCap,
  Leaf,
  LogIn,
  Recycle,
  ShieldCheck,
  Sparkles,
  Target,
  UserPlus,
  Users,
} from 'lucide-react';
import { PollutionIllustration } from '../components/illustrations/PollutionIllustration';
import { ESD_PILLARS } from '../lib/data/esd-pillars';
import { KPS_LIST } from '../lib/data/kps';
import { LEARNING_STEPS } from '../lib/data/learning-steps';
import { homePathForRole } from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';
import { cn } from '../lib/cn';

const HIGHLIGHTS = [
  {
    icon: Leaf,
    title: 'Tiga Pilar ESD',
    text: 'Setiap tahap mengaitkan pembelajaran dengan pilar lingkungan, sosial, dan ekonomi.',
    accent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    icon: FlaskConical,
    title: '12 Indikator KPS',
    text: 'Melatih keterampilan proses sains: mengamati, mengklasifikasi, hingga menerapkan konsep.',
    accent: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  {
    icon: ClipboardList,
    title: 'LKPD & Eksperimen Digital',
    text: 'Isi data observasi, catat hasil penguraian sampah, dan susun kesimpulan 3R langsung di aplikasi.',
    accent: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  {
    icon: Target,
    title: 'Penilaian Guru & Rapor',
    text: 'Guru memantau progres, mengirim arahan, dan memberi nilai empat rubrik yang langsung tampil di rapor siswa.',
    accent: 'bg-purple-50 text-purple-800 border-purple-200',
  },
];

const AUDIENCES = [
  {
    icon: GraduationCap,
    title: 'Siswa',
    role: 'siswa' as const,
    text: 'Mengerjakan 10 tahap modul, mengisi LKPD, melakukan eksperimen, membuat produk 3R, lalu melihat rapor.',
    points: ['Belajar bertahap & tersimpan otomatis', 'Kuis evaluasi + refleksi', 'Rapor rubrik dari guru'],
    cta: 'Daftar sebagai Siswa',
  },
  {
    icon: Users,
    title: 'Guru IPA',
    role: 'guru' as const,
    text: 'Memantau progres kelompok, mengirim arahan bimbingan, memeriksa hasil pekerjaan siswa, dan menilai rubrik.',
    points: ['Dasbor fasilitator & monitoring', 'Cek modul baca-saja per siswa', 'Penilaian 4 rubrik + umpan balik'],
    cta: 'Daftar sebagai Guru',
  },
];


/**
 * Halaman publik (landing page) yang menjelaskan e-modul.
 * Menampilkan penjelasan singkat, fitur utama, alur 10 tahap, dan tombol
 * Masuk / Daftar. Pengguna yang sudah login mendapat tombol menuju dasbornya.
 */
export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const startPath = user ? homePathForRole(user.role) : '/register';
  const startLabel =
    user?.role === 'superadmin'
      ? 'Buka Konsol Admin'
      : user?.role === 'guru'
        ? 'Buka Dasbor Guru'
        : 'Lanjutkan Belajar';

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-sm shrink-0">
              <Recycle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="block font-extrabold text-sm sm:text-base text-slate-900 truncate">
                E-Modul IPA Berbasis ESD
              </span>
              <span className="block text-[11px] text-slate-500 truncate">
                Pengelolaan Sampah &amp; Keterampilan Proses Sains
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <Link
                to={startPath}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl"
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                {startLabel}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-slate-700 hover:text-emerald-700 bg-white border border-slate-200 hover:border-emerald-300 text-xs sm:text-sm font-bold px-3.5 py-2.5 rounded-xl"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold px-3.5 py-2.5 rounded-xl"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 px-3 py-1 rounded-full text-xs font-semibold">
                <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                Education for Sustainable Development
              </span>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">
                E-Modul IPA Berbasis ESD
                <span className="block text-emerald-300">Pengelolaan Sampah</span>
              </h1>

              <p className="text-sm sm:text-base text-emerald-50/90 leading-relaxed max-w-xl">
                Media pembelajaran IPA yang mengajak siswa menyelidiki sampah di sekitar sekolah
                melalui 10 tahap pembelajaran berbasis masalah, mengembangkan keterampilan proses
                sains (KPS), dan menumbuhkan sikap peduli lingkungan, sosial, serta ekonomi.
              </p>

              <ul className="space-y-2 text-xs sm:text-sm text-emerald-50/95">
                {[
                  'Modul interaktif 10 tahap dengan LKPD, eksperimen, dan produk 3R',
                  'Dasbor guru untuk memantau progres, membimbing, dan menilai rubrik',
                  'Progres tersimpan otomatis di server sekolah — bisa dilanjutkan kapan saja',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {user ? (
                  <Link
                    to={startPath}
                    className="inline-flex items-center gap-2 bg-white text-emerald-900 hover:bg-emerald-50 text-sm font-bold px-5 py-3 rounded-xl"
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    {startLabel}
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-2 bg-white text-emerald-900 hover:bg-emerald-50 text-sm font-bold px-5 py-3 rounded-xl"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      Daftar Sekarang
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white text-sm font-bold px-5 py-3 rounded-xl"
                    >
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      Masuk ke Akun
                    </Link>
                  </>
                )}
              </div>

              <p className="text-[11px] text-emerald-100/70">
                Siswa dan guru dapat mendaftar sendiri. Akun super admin hanya dibuat oleh
                administrator sekolah.
              </p>
            </div>

            <div className="bg-white/10 border border-white/20 rounded-3xl p-3 sm:p-4 backdrop-blur-sm">
              <div className="bg-white rounded-2xl p-3 shadow-lg">
                <PollutionIllustration />
                <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-2">
                    <span className="block text-lg font-extrabold text-slate-900">10</span>
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Tahap belajar
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2 py-2">
                    <span className="block text-lg font-extrabold text-emerald-800">3</span>
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                      Pilar ESD
                    </span>
                  </div>
                  <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-2 py-2">
                    <span className="block text-lg font-extrabold text-indigo-800">12</span>
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                      Indikator KPS
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Isi Modul
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Belajar IPA yang bermakna dan berkelanjutan
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Setiap aktivitas dirancang agar siswa tidak hanya memahami konsep, tetapi juga
              berlatih keterampilan proses sains dan menerapkannya untuk lingkungan sekolah.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-shadow"
                >
                  <span
                    className={cn(
                      'w-10 h-10 rounded-xl border flex items-center justify-center',
                      item.accent,
                    )}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 mt-3">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{item.text}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5">
              <h3 className="font-bold text-sm text-emerald-900 flex items-center gap-2">
                <Leaf className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                Tiga pilar ESD yang dikembangkan
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
                {ESD_PILLARS.map((pillar) => (
                  <div
                    key={pillar.id}
                    className="bg-white rounded-xl border border-emerald-200 p-2.5 text-[11px] text-slate-600"
                  >
                    <span className="block font-bold uppercase tracking-wide text-emerald-800">
                      {pillar.title}
                    </span>
                    <span className="block mt-1 leading-snug">{pillar.points[0]}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5">
              <h3 className="font-bold text-sm text-indigo-900 flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                12 indikator Keterampilan Proses Sains
              </h3>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {KPS_LIST.map((kps) => (
                  <span
                    key={kps.id}
                    className="text-[11px] font-semibold bg-white border border-indigo-200 text-indigo-800 rounded-full px-2.5 py-1"
                  >
                    {kps.id}. {kps.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 border border-purple-200 px-3 py-1 rounded-full">
                <BookOpenCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Alur Pembelajaran
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                10 tahap dari masalah nyata hingga karya
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Siswa mengamati sampah di sekolah, menyusun hipotesis, bereksperimen, merancang
                solusi 3R, mempresentasikan karya, lalu mengevaluasi hasil belajarnya.
              </p>
            </div>

            <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 mt-8">
              {LEARNING_STEPS.map((step) => (
                <li
                  key={step.id}
                  className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs"
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold">
                    {step.id}
                  </span>
                  <span className="block text-xs font-bold text-slate-800 mt-2 leading-snug">
                    {step.shortTitle}
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {step.subtitle}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Untuk siapa modul ini?
            </h2>
            <p className="text-sm text-slate-600">
              Satu aplikasi untuk siswa, guru IPA, dan pengelola sekolah.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
            {AUDIENCES.map((audience) => {
              const Icon = audience.icon;
              return (
                <div
                  key={audience.title}
                  className="flex flex-col bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
                >
                  <span className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-extrabold text-base text-slate-900 mt-3">
                    {audience.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{audience.text}</p>
                  <ul className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                    {audience.points.map((point) => (
                      <li key={point} className="flex items-start gap-1.5">
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={`/register?role=${audience.role}`}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    {audience.cta}
                  </Link>
                </div>
              );
            })}

            <div className="flex flex-col bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 shadow-xs">
              <span className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="font-extrabold text-base mt-3">Pengelola Sekolah</h3>
              <p className="text-xs text-slate-300 leading-relaxed mt-1.5">
                Super admin mengelola akun siswa, guru, dan admin lain, mengatur identitas sekolah,
                serta memantau seluruh aktivitas sistem.
              </p>
              <ul className="mt-3 space-y-1.5 text-[11px] text-slate-300">
                {[
                  'CRUD akun semua peran',
                  'Pengaturan sekolah & tahun ajaran',
                  'Audit log aktivitas pengguna',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-1.5">
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/login"
                className="mt-4 inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Masuk sebagai Admin
              </Link>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
          <div className="rounded-3xl bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-900 text-white p-6 sm:p-10 text-center space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 border border-white/25 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Mulai perjalanan belajar
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Siap menjadikan sampah di sekolah sebagai proyek IPA?
            </h2>
            <p className="text-sm text-emerald-50/90 max-w-2xl mx-auto leading-relaxed">
              Daftar sebagai siswa untuk mulai mengerjakan modul, atau sebagai guru untuk memantau
              dan menilai aktivitas siswa. Gratis dan langsung bisa dipakai di kelas.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Link
                to={user ? startPath : '/register'}
                className="inline-flex items-center gap-2 bg-white text-emerald-900 hover:bg-emerald-50 text-sm font-bold px-5 py-3 rounded-xl"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                {user ? startLabel : 'Daftar Sekarang'}
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white text-sm font-bold px-5 py-3 rounded-xl"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Masuk ke Akun
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
          <span>
            E-Modul IPA Berbasis ESD &bull; Pengelolaan Sampah &amp; Keterampilan Proses Sains
          </span>
          <div className="flex items-center gap-3">
            <Link to="/login" className="font-bold text-emerald-700 hover:text-emerald-900">
              Masuk
            </Link>
            <Link to="/register" className="font-bold text-emerald-700 hover:text-emerald-900">
              Daftar
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
