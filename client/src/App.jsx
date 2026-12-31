import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Spinner from './components/Spinner.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import GradesPage from './pages/GradesPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import StudyPage from './pages/StudyPage.jsx';
import TasksPage from './pages/TasksPage.jsx';

function RootRedirect() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <main className="auth-page">
        <Spinner label="Memeriksa sesi..." />
      </main>
    );
  }

  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard • GawiKuliah',
  '/courses': 'Mata Kuliah • GawiKuliah',
  '/schedule': 'Jadwal • GawiKuliah',
  '/tasks': 'Tugas • GawiKuliah',
  '/grades': 'IPK & Nilai • GawiKuliah',
  '/study': 'Fokus & Catatan • GawiKuliah',
  '/profile': 'Profil & Pengaturan • GawiKuliah',
  '/login': 'Masuk • GawiKuliah',
  '/register': 'Daftar • GawiKuliah',
  '/forgot-password': 'Lupa Password • GawiKuliah',
  '/reset-password': 'Atur Ulang Password • GawiKuliah',
};

function RouteTitleSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title =
      ROUTE_TITLES[pathname] || 'Halaman Tidak Ditemukan • GawiKuliah';
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <>
      <RouteTitleSync />
      <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/grades" element={<GradesPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

export default App;
