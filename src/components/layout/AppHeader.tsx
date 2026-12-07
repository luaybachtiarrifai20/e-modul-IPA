import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Recycle,
  RotateCcw,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useAuthStore, ROLE_LABEL } from '../../store/useAuthStore';
import { TOTAL_STEPS } from '../../lib/data/learning-steps';
import { cn } from '../../lib/cn';
import type { Role } from '../../lib/apiTypes';

interface AppHeaderProps {
  mobileMenuOpen?: boolean;
  onToggleMenu?: () => void;
  mobilePanelOpen?: boolean;
  onTogglePanel?: () => void;
  /** Tampilkan progres tahap, reset data, dan tombol panel ESD (mode siswa). */
  showStepControls?: boolean;
}

const ROLE_STYLE: Record<Role, string> = {
  siswa: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  guru: 'bg-purple-100 text-purple-800 border-purple-200',
  superadmin: 'bg-rose-100 text-rose-800 border-rose-200',
};

interface NavItem {
  to: string;
  label: string;
  icon: typeof BookOpen;
  end: boolean;
}

/** Navigasi cepat: siswa memakai alur tahapan; guru memakai pengalih Mode
 *  Siswa / Mode Guru; super admin memakai tautan konsol admin. */
function buildNavItems(role: Role | undefined): NavItem[] {
  if (role !== 'superadmin') return [];
  return [{ to: '/admin', label: 'Konsol Admin', icon: LayoutDashboard, end: false }];
}

/** Pengalih tampilan antara modul (Mode Siswa) dan dasbor fasilitator (Mode Guru). */
function ModeSwitch() {
  return (
    <nav
      className="hidden md:flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-2xl p-1"
      aria-label="Mode tampilan"
    >
      <NavLink
        to="/modul"
        end
        className={({ isActive }) =>
          cn(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors',
            isActive
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
              : 'text-slate-600 hover:text-slate-900',
          )
        }
      >
        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
        Mode Siswa
      </NavLink>
      <NavLink
        to="/guru"
        className={({ isActive }) =>
          cn(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors',
            isActive
              ? 'bg-purple-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900',
          )
        }
      >
        <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
        Mode Guru
      </NavLink>
    </nav>
  );
}

export function AppHeader({
  mobileMenuOpen = false,
  onToggleMenu,
  mobilePanelOpen = false,
  onTogglePanel,
  showStepControls = false,
}: AppHeaderProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const maxUnlockedStep = useModuleStore((s) => s.maxUnlockedStep);
  const resetAll = useModuleStore((s) => s.resetAll);

  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = buildNavItems(user?.role);
  // Pengalih Mode Siswa/Mode Guru hanya untuk guru — super admin memakai konsol admin.
  const showModeSwitch = user?.role === 'guru';
  const canResetProgress = showStepControls && user?.role === 'siswa';

  const progressPercentage = Math.round((maxUnlockedStep / TOTAL_STEPS) * 100);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs print:hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onToggleMenu ? (
            <button
              type="button"
              onClick={onToggleMenu}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Menu Tahapan"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          ) : null}

          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-xs shrink-0">
            <Recycle className="w-6 h-6" aria-hidden="true" />
          </div>

          <div className="leading-tight min-w-0">
            <span className="font-extrabold text-sm sm:text-base text-slate-900 block truncate">
              E-Modul IPA Berbasis ESD
            </span>
            <span className="text-[11px] text-slate-500 hidden sm:block truncate">
              Pengelolaan Sampah &amp; Keterampilan Proses Sains (KPS)
            </span>
          </div>
        </div>

        {navItems.length > 0 ? (
          <nav
            className="hidden md:flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-2xl p-1"
            aria-label="Navigasi utama"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors',
                      isActive
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900',
                    )
                  }
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        ) : null}

        {showModeSwitch ? <ModeSwitch /> : null}

        {showStepControls ? (
          <div className="hidden md:flex items-center gap-3 bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-2xl">
            <span className="text-xs font-semibold text-slate-600">Progres Belajar:</span>
            <div
              className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progres belajar"
            >
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            <span className="text-xs font-extrabold text-emerald-700">{progressPercentage}%</span>
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          {canResetProgress ? (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Reset seluruh data pembelajaran pada perangkat ini (identitas, LKPD, eksperimen, kuis)?',
                  )
                ) {
                  resetAll();
                }
              }}
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
              title="Reset data pembelajaran"
              aria-label="Reset data pembelajaran"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          ) : null}

          {onTogglePanel ? (
            <button
              type="button"
              onClick={onTogglePanel}
              className="xl:hidden p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Info ESD & 12 KPS"
              aria-expanded={mobilePanelOpen}
            >
              <Leaf className="w-4 h-4" />
              <span className="hidden sm:inline">ESD &amp; KPS</span>
            </button>
          ) : null}

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-2xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <span className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                  {user.role === 'superadmin' ? (
                    <ShieldCheck className="w-4 h-4 text-rose-600" aria-hidden="true" />
                  ) : (
                    <UserRound className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  )}
                </span>
                <span className="hidden sm:block text-left leading-tight max-w-[10rem]">
                  <span className="block text-xs font-bold text-slate-800 truncate">
                    {user.name}
                  </span>
                  <span className="block text-[10px] text-slate-500 truncate">{user.email}</span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-slate-200 shadow-lg p-2 z-50"
                >
                  <div className="px-2 py-2 border-b border-slate-100 mb-1">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {user.name}
                    </p>
                    <span
                      className={cn(
                        'inline-block mt-1 text-[10px] font-bold border rounded-full px-2 py-0.5',
                        ROLE_STYLE[user.role],
                      )}
                    >
                      {ROLE_LABEL[user.role]}
                    </span>
                  </div>

                  {showModeSwitch ? (
                    <div className="md:hidden border-b border-slate-100 pb-1 mb-1 space-y-0.5">
                      <NavLink
                        to="/modul"
                        end
                        onClick={() => setMenuOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'w-full flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold cursor-pointer',
                            isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-50',
                          )
                        }
                      >
                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                        Mode Siswa (Modul)
                      </NavLink>
                      <NavLink
                        to="/guru"
                        onClick={() => setMenuOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'w-full flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold cursor-pointer',
                            isActive ? 'bg-purple-50 text-purple-800' : 'text-slate-700 hover:bg-slate-50',
                          )
                        }
                      >
                        <GraduationCap className="w-4 h-4" aria-hidden="true" />
                        Mode Guru (Dasbor)
                      </NavLink>
                    </div>
                  ) : null}

                  {navItems.length > 0 ? (
                    <div className="md:hidden border-b border-slate-100 pb-1 mb-1 space-y-0.5">
                      {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            onClick={() => setMenuOpen(false)}
                            className={({ isActive }) =>
                              cn(
                                'w-full flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold cursor-pointer',
                                isActive
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'text-slate-700 hover:bg-slate-50',
                              )
                            }
                          >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                            {item.label}
                          </NavLink>
                        );
                      })}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Keluar (Logout)
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

      </div>
    </header>
  );
}
