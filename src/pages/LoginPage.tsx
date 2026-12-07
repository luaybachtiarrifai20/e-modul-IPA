import { useState } from 'react';
import { Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Leaf,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Recycle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { resolveLandingPath } from '../lib/api';
import type { Role } from '../lib/apiTypes';

interface DemoAccount {
  role: Role;
  label: string;
  email: string;
  password: string;
  icon: typeof Leaf;
  accent: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'superadmin',
    label: 'Super Admin',
    email: 'superadmin@ecoschool.id',
    password: 'SuperAdmin#2024',
    icon: ShieldCheck,
    accent: 'border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-400',
  },
  {
    role: 'guru',
    label: 'Guru IPA',
    email: 'guru@ecoschool.id',
    password: 'GuruIPA#2024',
    icon: GraduationCap,
    accent: 'border-purple-200 bg-purple-50 text-purple-800 hover:border-purple-400',
  },
  {
    role: 'siswa',
    label: 'Siswa',
    email: 'siswa@ecoschool.id',
    password: 'Siswa#2024',
    icon: Users,
    accent: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400',
  },
];

export function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const login = useAuthStore((s) => s.login);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={resolveLandingPath(user.role, from)} replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const account = await login(email.trim(), password);
      navigate(resolveLandingPath(account.role, from), { replace: true });
    } catch {
      /* pesan error sudah disimpan di store */
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (account: DemoAccount) => {
    clearError();
    setEmail(account.email);
    setPassword(account.password);
  };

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
              E-Modul IPA Berbasis ESD
              <span className="block text-emerald-300">Pengelolaan Sampah</span>
            </h1>
            <p className="text-emerald-100/85 text-sm leading-relaxed">
              Platform pembelajaran interaktif dengan 10 tahap penyelidikan ilmiah, 12
              Keterampilan Proses Sains (KPS), dan integrasi tiga pilar ESD: lingkungan, sosial,
              serta ekonomi.
            </p>
          </div>

          <ul className="mt-8 space-y-2.5 text-xs text-emerald-100/90 relative z-10">
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Siswa: 10 tahap modul + LKPD digital + rapor capaian
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Guru: monitoring progres &amp; penilaian rubrik
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Super Admin: kelola akun, pengaturan sekolah &amp; audit log
            </li>
          </ul>

          <div className="hidden sm:flex absolute right-6 bottom-6 opacity-10 pointer-events-none">
            <Recycle className="w-48 h-48 text-emerald-200" aria-hidden="true" />
          </div>
        </div>

        <div className="p-8 sm:p-10 space-y-6">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Masuk ke Akun Anda</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Gunakan email dan password yang diberikan administrator sekolah.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@ecoschool.id"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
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
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{submitting ? 'Memeriksa...' : 'Masuk'}</span>
            </button>
          </form>

          <div className="flex items-center gap-2">
            <span className="flex-1 h-px bg-slate-200" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              atau
            </span>
            <span className="flex-1 h-px bg-slate-200" />
          </div>

          <div className="space-y-2 text-center">
            <p className="text-xs text-slate-600">
              Belum punya akun?{' '}
              <Link
                to="/register"
                className="font-bold text-emerald-700 hover:text-emerald-900 underline"
              >
                Daftar sebagai siswa atau guru
              </Link>
            </p>
            <p className="text-[11px] text-slate-400">
              Akun super admin hanya dibuat oleh administrator sekolah.
            </p>
            <Link
              to="/"
              className="inline-block text-[11px] font-bold text-slate-500 hover:text-slate-800"
            >
              &larr; Kembali ke beranda
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Akun dummy untuk demo
              </span>
              <span className="flex-1 h-px bg-slate-200" />
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((account) => {
                const Icon = account.icon;
                return (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fillDemo(account)}
                    className={`flex items-center justify-between gap-2 border rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${account.accent}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold">{account.label}</span>
                        <span className="block text-[11px] opacity-80 truncate">
                          {account.email}
                        </span>
                      </span>
                    </span>
                    <span className="text-[10px] font-mono bg-white/70 border border-slate-200 rounded px-1.5 py-0.5 shrink-0">
                      {account.password}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">
              Klik salah satu kartu untuk mengisi form otomatis, lalu tekan Masuk.
            </p>
          </div>


        </div>
      </div>
    </div>
  );
}
