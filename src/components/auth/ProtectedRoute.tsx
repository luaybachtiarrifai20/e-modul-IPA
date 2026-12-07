import type { ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { homePathForRole } from '../../lib/api';
import type { Role } from '../../lib/apiTypes';

interface ProtectedRouteProps {
  roles: Role[];
  children: ReactElement;
}

export function ProtectedRoute({ roles, children }: ProtectedRouteProps) {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const location = useLocation();

  if (!user) {
    if (status === 'loading' || status === 'idle') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100">
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span className="w-4 h-4 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
            Memuat sesi...
          </div>
        </div>
      );
    }
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!roles.includes(user.role)) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  return children;
}
