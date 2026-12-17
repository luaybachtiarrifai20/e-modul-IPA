import { NavLink } from 'react-router-dom';
import { Layers, School, Users, UsersRound } from 'lucide-react';
import { cn } from '../../lib/cn';

const TABS = [
  { to: '/admin/users', label: 'Manajemen Pengguna', icon: Users },
  { to: '/admin/classes', label: 'Manajemen Kelas', icon: School },
  { to: '/admin/groups', label: 'Manajemen Kelompok', icon: UsersRound },
];

export function AdminManagementNav() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 px-2">
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          Manajemen
        </span>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors',
                  isActive
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tab.label}
            </NavLink>
          );
        })}
      </div>
    </div>
  );
}
