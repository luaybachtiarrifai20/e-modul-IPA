import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  School,
  Users,
  UsersRound,
} from 'lucide-react';
import { useAuthStore, ROLE_LABEL } from '../../store/useAuthStore';
import { cn } from '../../lib/cn';

const NAV_ITEMS = [
  { to: '/admin/users', label: 'Manajemen Pengguna', icon: Users, end: false },
  { to: '/admin/classes', label: 'Manajemen Kelas', icon: School, end: false },
  { to: '/admin/groups', label: 'Manajemen Kelompok', icon: UsersRound, end: false },
  { to: '/admin/overview', label: 'Ringkasan Sistem', icon: LayoutDashboard, end: false },
  { to: '/admin/settings', label: 'Pengaturan Sekolah', icon: Settings, end: false },
  { to: '/admin/logs', label: 'Audit Log', icon: Activity, end: false },
];

export function AdminLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans flex">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-slate-900 text-slate-200">
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="block font-extrabold text-sm text-white">Super Admin</span>
              <span className="block text-[11px] text-slate-400">E-Modul IPA ESD</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Navigasi super admin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors',
                    isActive
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white',
                  )
                }
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Keluar
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-5 h-5 text-rose-600 lg:hidden" aria-hidden="true" />
              <h1 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
                Panel Super Admin
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right leading-tight hidden sm:block">
                <span className="block text-xs font-bold text-slate-800">{user?.name}</span>
                <span className="block text-[10px] text-slate-500">{user?.email}</span>
              </div>
              <span className="text-[10px] font-bold border rounded-full px-2 py-0.5 bg-rose-100 text-rose-800 border-rose-200">
                {user ? ROLE_LABEL[user.role] : ''}
              </span>
            </div>
          </div>

          <nav className="lg:hidden flex gap-1 px-3 pb-2 overflow-x-auto" aria-label="Navigasi super admin">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap',
                    isActive
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
