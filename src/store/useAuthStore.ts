import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, ApiError } from '../lib/api';
import { logoutFirebase } from '../lib/firebaseApi';
import type { AuthUser, LoginResponse, RegisterPayload, RegisterResponse } from '../lib/apiTypes';
import type { Role } from '../lib/apiTypes';

interface AuthState {
  user: AuthUser | null;
  status: 'idle' | 'loading' | 'authenticated' | 'anonymous';
  error: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<RegisterResponse>;
  logout: () => void;
  restore: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      status: 'idle',
      error: null,

      login: async (email, password) => {
        set({ status: 'loading', error: null });
        try {
          const result = await api.post<LoginResponse>(
            '/auth/login',
            { email, password },
            false,
          );
          set({ user: result.user, status: 'authenticated', error: null });
          return result.user;
        } catch (error) {
          const message =
            error instanceof ApiError ? error.message : 'Gagal masuk. Coba lagi.';
          set({ status: 'anonymous', error: message, user: null });
          throw error;
        }
      },

      /**
       * Pendaftaran mandiri (siswa/guru) melalui Firebase Authentication.
       *
       * Akun hasil pendaftaran berstatus `pending`: sesi langsung diakhiri dan
       * akun harus disetujui super admin sebelum dapat login.
       */
      register: async (payload) => {
        set({ status: 'loading', error: null });
        try {
          const result = await api.post<RegisterResponse>('/auth/register', payload, false);
          set({ user: null, status: 'anonymous', error: null });
          return result;
        } catch (error) {
          let message = 'Gagal mendaftar. Coba lagi.';
          if (error instanceof ApiError) {
            const issue = error.issues?.[0]?.message;
            message = issue ? `${error.message} ${issue}` : error.message;
          }
          set({ status: 'anonymous', error: message, user: null });
          throw error;
        }
      },

      logout: () => {
        void logoutFirebase();
        set({ user: null, status: 'anonymous', error: null });
      },

      restore: async () => {
        set({ status: 'loading' });
        try {
          const result = await api.get<{ user: AuthUser }>('/auth/me');
          set({ user: result.user, status: 'authenticated', error: null });
        } catch {
          set({ user: null, status: 'anonymous' });
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'e-modul-ipa-esd-auth',
      partialize: (state) => ({ user: state.user }) as AuthState,
    },
  ),
);

export function hasRole(user: AuthUser | null, ...roles: Role[]): boolean {
  return Boolean(user && roles.includes(user.role));
}

export const ROLE_LABEL: Record<Role, string> = {
  siswa: 'Siswa',
  guru: 'Guru IPA',
  superadmin: 'Super Admin',
};
