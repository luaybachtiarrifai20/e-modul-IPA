import { firebaseRequest } from './firebaseApi';
import { ApiError } from './apiError';
import type { Role } from './apiTypes';

export { ApiError };

export const api = {
  get: <T>(path: string) => firebaseRequest<T>('GET', path),
  post: <T>(path: string, body?: unknown, auth = true) => {
    void auth;
    return firebaseRequest<T>('POST', path, body);
  },
  put: <T>(path: string, body?: unknown) => firebaseRequest<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => firebaseRequest<T>('PATCH', path, body),
  delete: <T>(path: string) => firebaseRequest<T>('DELETE', path),
};

/**
 * Halaman pendaratan setelah login.
 * - Super admin : panel admin (kelola akun, kelas, kelompok).
 * - Guru        : dasbor fasilitator (monitoring, bimbingan & penilaian rubrik).
 * - Siswa       : modul pembelajaran.
 */
export function homePathForRole(role: Role): string {
  if (role === 'superadmin') return '/admin';
  if (role === 'guru') return '/guru';
  return '/modul';
}

/** Apakah sebuah path berada di area guru (`/guru`, `/guru/siswa/:id`, `/guru?...`). */
function isTeacherArea(path: string): boolean {
  return path === '/guru' || path.startsWith('/guru/') || path.startsWith('/guru?');
}

/** Apakah sebuah path berada di area modul (`/modul`, `/modul?cek=<id>`). */
function isModuleArea(path: string): boolean {
  return path === '/modul' || path.startsWith('/modul/') || path.startsWith('/modul?');
}

/**
 * Tujuan setelah login. Halaman asal (`from`) hanya dipakai bila memang relevan
 * untuk peran tersebut, supaya guru/super admin tidak mendarat di halaman modul
 * hanya karena sebelumnya terlempar dari `/`.
 */
export function resolveLandingPath(role: Role, from?: string | null): string {
  const home = homePathForRole(role);
  if (!from || from === '/login' || from === '/register') return home;
  if (from === '/' || from.startsWith('/?')) return home;

  if (role === 'superadmin') {
    if (from === '/admin' || from.startsWith('/admin/')) return from;
    return home;
  }

  if (role === 'guru' && isTeacherArea(from)) return from;
  if (isModuleArea(from)) return from;

  return home;
}
