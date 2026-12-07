import type { Role } from './apiTypes';

const TOKEN_KEY = 'e-modul-ipa-esd-token';

export class ApiError extends Error {
  status: number;
  issues?: { path: string; message: string }[];

  constructor(status: number, message: string, issues?: { path: string; message: string }[]) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage tidak tersedia */
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token && options.auth !== false) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'Tidak dapat menghubungi server. Pastikan backend berjalan.');
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const data = payload as { error?: string; issues?: { path: string; message: string }[] } | null;
    throw new ApiError(
      response.status,
      data?.error ?? `Permintaan gagal (HTTP ${response.status}).`,
      data?.issues,
    );
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown, auth = true) =>
    request<T>(path, { method: 'POST', body, auth }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/**
 * Halaman pendaratan setelah login.
 * - Super admin : panel admin (kelola akun siswa/guru/super admin).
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

  // Super admin selalu bekerja di konsol admin. Halaman guru/modul tidak pernah
  // dijadikan halaman pendaratan agar perilakunya tidak tertukar dengan guru.
  if (role === 'superadmin') {
    if (from === '/admin' || from.startsWith('/admin/')) return from;
    return home;
  }

  if (role === 'guru' && isTeacherArea(from)) return from;
  if (isModuleArea(from)) return from;

  return home;
}
