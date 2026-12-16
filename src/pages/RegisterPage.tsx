import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  Leaf,
  Loader2,
  Lock,
  Mail,
  Recycle,
  ShieldCheck,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { resolveLandingPath } from '../lib/api';
import { cn } from '../lib/cn';
import type { RegisterResponse, Role } from '../lib/apiTypes';

type RegisterRole = Extract<Role, 'siswa' | 'guru'>;

const ROLE_OPTIONS: {
  value: RegisterRole;
  label: string;
  desc: string;
  icon: typeof Users;
  accent: string;
}[] = [
  {
    value: 'siswa',
    label: 'Siswa',
    desc: 'Mengerjakan modul, LKPD, eksperimen, dan melihat rapor.',
    icon: Users,
    accent: 'border-emerald-400 bg-emerald-50 text-emerald-900 ring-emerald-300',
  },
  {
    value: 'guru',
    label: 'Guru IPA',
    desc: 'Memantau progres, membimbing, dan menilai rubrik siswa.',
    icon: GraduationCap,
    accent: 'border-purple-400 bg-purple-50 text-purple-900 ring-purple-300',
  },
];

export function RegisterPage() {
  const user = useAuthStore((s) => s.user);
  const register = useAuthStore((s) => s.register);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const initialRole: RegisterRole = roleParam === 'guru' ? 'guru' : 'siswa';

  const [role, setRole] = useState<RegisterRole>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [classCode, setClassCode] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<RegisterResponse | null>(null);

  if (user) return <Navigate to={resolveLandingPath(user.role)} replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearError();
    setLocalError(null);

    if (password.length < 8) {
      setLocalError('Password minimal 8 karakter.');
      return;
    }
    if (password !== confirm) {
      setLocalError('Konfirmasi password belum sama.');
      return;
    }
    if (role === 'guru' && !schoolCode.trim()) {
      setLocalError('Kode sekolah wajib diisi untuk pendaftaran guru.');
      return;
    }
    if (role === 'siswa' && !classCode.trim()) {
      setLocalError('Kode kelas wajib diisi untuk pendaftaran siswa.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        ...(role === 'guru'
          ? { schoolCode: schoolCode.trim() }
          : {
              classCode: classCode.trim(),
              groupName: groupName.trim(),
              groupMembers: groupMembers.trim(),
            }),
      });
      // Akun belum aktif: menunggu persetujuan super admin.
      setSubmitted(result);
    } catch {
      /* pesan error sudah disimpan di store */
    } finally {
      setSubmitting(false);
    }
  };

  const message = localError ?? error;

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl p-8 text-center space-y-4">
          <span className="inline-flex w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 items-center justify-center">
            <Clock className="w-7 h-7" aria-hidden="true" />
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">Pendaftaran terkirim</h1>
          <p className="text-sm text-slate-600 leading-relaxed">{submitted.message}</p>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left text-xs space-y-1.5">
            <p>
              <span className="font-bold text-slate-700">Nama:</span> {submitted.user.name}
            </p>
            <p>
              <span className="font-bold text-slate-700">Email:</span> {submitted.user.email}
            </p>
            <p>
              <span className="font-bold text-slate-700">Peran:</span>{' '}
              {submitted.user.role === 'guru' ? 'Guru IPA' : 'Siswa'}
            </p>
            <p className="flex items-center gap-1.5 text-amber-800 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Status: menunggu persetujuan super admin
            </p>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Anda akan dapat masuk setelah super admin menyetujui pendaftaran ini. Silakan hubungi
            administrator sekolah bila lebih dari 1×24 jam.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl w-full sm:w-auto"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Ke Halaman Masuk
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold px-4 py-2.5 rounded-xl w-full sm:w-auto"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden shadow-xl bg-white">
        <div className="relative bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div className="space-y-4 relative z-10">
            <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 px-3 py-1 rounded-full text-xs font-medium">
              <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Education for Sustainable Development</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Daftar &amp; mulai belajar IPA yang berkelanjutan
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85 leading-relaxed">
              Buat akun siswa untuk mengerjakan e-modul, atau akun guru untuk memantau dan menilai
              aktivitas siswa di kelas.
            </p>
            <ul className="space-y-2 text-xs text-emerald-50/90">
              {[
                '10 tahap pembelajaran berbasis masalah',
                'Tiga pilar ESD & 12 indikator KPS',
                'Progres tersimpan otomatis di server sekolah',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 pt-8">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-200 hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Kembali ke beranda
            </Link>
          </div>
        </div>

        <div className="p-8 sm:p-10 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Buat Akun Baru</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Pilih peran Anda, lalu lengkapi data di bawah ini.
              </p>
            </div>
            <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Recycle className="w-5 h-5" aria-hidden="true" />
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Daftar sebagai">
            {ROLE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = role === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setRole(option.value);
                    clearError();
                    setLocalError(null);
                  }}
                  className={cn(
                    'rounded-2xl border p-3 text-left transition-colors cursor-pointer',
                    active
                      ? `${option.accent} ring-1 shadow-xs`
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                  )}
                >
                  <span className="flex items-center gap-2 text-xs font-extrabold">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {option.label}
                  </span>
                  <span className="block text-[11px] mt-1 leading-snug opacity-80">
                    {option.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {message ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{message}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap
              </label>
              <div className="relative">
                <UserRound
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={3}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Contoh: Nadia Putri"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@ecoschool.id"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="minimal 8 karakter"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Konfirmasi Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    placeholder="ulangi password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {role === 'guru' ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                <label
                  htmlFor="reg-school-code"
                  className="block text-[11px] font-bold text-slate-700"
                >
                  Kode Sekolah *
                </label>
                <input
                  id="reg-school-code"
                  type="text"
                  required
                  value={schoolCode}
                  onChange={(event) => setSchoolCode(event.target.value.toUpperCase())}
                  placeholder="Contoh: SCH-AB12CD"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-500">
                  Minta kode sekolah kepada super admin. Akun guru akan terhubung ke sekolah
                  tersebut setelah disetujui.
                </p>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
                <div>
                  <label
                    htmlFor="reg-class-code"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    Kode Kelas *
                  </label>
                  <input
                    id="reg-class-code"
                    type="text"
                    required
                    value={classCode}
                    onChange={(event) => setClassCode(event.target.value.toUpperCase())}
                    placeholder="Contoh: KLS-AB12CD"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Minta kode kelas kepada guru IPA Anda. Kelas dan sekolah akan terisi otomatis
                    dari kode tersebut.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-group"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Kelompok (opsional)
                    </label>
                    <input
                      id="reg-group"
                      type="text"
                      value={groupName}
                      onChange={(event) => setGroupName(event.target.value)}
                      placeholder="Kelompok 4 - Hijau Lestari"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-members"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Anggota (opsional)
                    </label>
                    <input
                      id="reg-members"
                      type="text"
                      value={groupMembers}
                      onChange={(event) => setGroupMembers(event.target.value)}
                      placeholder="pisahkan dengan koma"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}


            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{submitting ? 'Mendaftarkan...' : `Daftar sebagai ${role === 'guru' ? 'Guru IPA' : 'Siswa'}`}</span>
            </button>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Dengan mendaftar, Anda menyetujui data aktivitas belajar disimpan di server sekolah
              untuk keperluan penilaian guru. Akun super admin hanya dapat dibuat oleh
              administrator.
            </p>

          </form>

          <p className="text-[11px] text-slate-500 text-center">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-bold text-emerald-700 hover:text-emerald-900">
              Masuk di sini
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
}
