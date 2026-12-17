import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ModulePage } from './pages/ModulePage';
import { GuruPage } from './pages/GuruPage';
import { GuruStudentResultPage } from './pages/GuruStudentResultPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminClassesPage } from './pages/admin/AdminClassesPage';
import { AdminGroupsPage } from './pages/admin/AdminGroupsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminLogsPage } from './pages/admin/AdminLogsPage';
import { useAuthStore } from './store/useAuthStore';

function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-100 text-center px-4">
      <p className="text-5xl font-extrabold text-slate-300">404</p>
      <h1 className="text-lg font-bold text-slate-800">Halaman tidak ditemukan</h1>
      <p className="text-sm text-slate-500 max-w-md">
        Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.
      </p>
      <Link
        to="/"
        className="mt-2 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}

export default function App() {
  const restore = useAuthStore((s) => s.restore);

  useEffect(() => {
    void restore();
  }, [restore]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/modul"
          element={
            <ProtectedRoute roles={['siswa', 'guru', 'superadmin']}>
              <ModulePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/guru"
          element={
            <ProtectedRoute roles={['guru', 'superadmin']}>
              <GuruPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/guru/siswa/:studentId"
          element={
            <ProtectedRoute roles={['guru', 'superadmin']}>
              <GuruStudentResultPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['superadmin']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/users" replace />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="classes" element={<AdminClassesPage />} />
          <Route path="groups" element={<AdminGroupsPage />} />
          <Route path="overview" element={<AdminOverviewPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="logs" element={<AdminLogsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
