import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { loginApi } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BrandLogo,
  GradeIcon,
  ScheduleIcon,
  TaskIcon,
} from '../components/Icons.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Spinner from '../components/Spinner.jsx';

export function LoginPage() {
  const { isAuthenticated, loading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  if (loading) {
    return (
      <main className="auth-page">
        <Spinner label="Memeriksa sesi..." />
      </main>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const errors = {};
  const trimmedEmail = email.trim();
  if (!trimmedEmail) {
    errors.email = 'Email wajib diisi.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Format email tidak valid.';
  }

  if (!password) {
    errors.password = 'Password wajib diisi.';
  }

  const isValid = Object.keys(errors).length === 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched({ email: true, password: true });
    setServerError('');

    if (!isValid || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      const data = await loginApi({ email: trimmedEmail, password });
      login(data.token, data.user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err?.message || 'Login gagal. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-split">
        <section className="auth-intro" aria-label="Tentang GawiKuliah">
          <div className="auth-brand">
            <BrandLogo size={34} />
            <span>GawiKuliah</span>
          </div>
          <h2 className="auth-intro-title">
            Atur kuliah lebih tenang dalam satu tempat
          </h2>
          <p className="auth-intro-desc">
            Satu aplikasi ringan untuk membantu kamu mengatur tugas, jadwal, kehadiran, dan target IPK.
          </p>
          <ul className="auth-feature-list">
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <TaskIcon size={18} />
              </span>
              <div>
                <strong>Tugas & Deadline</strong>
                <span>Prioritas, checklist, Kanban, dan kalender bulanan.</span>
              </div>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <ScheduleIcon size={18} />
              </span>
              <div>
                <strong>Jadwal & Kehadiran</strong>
                <span>Jadwal mingguan bebas bentrok serta pantau hadir & absen.</span>
              </div>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <GradeIcon size={18} />
              </span>
              <div>
                <strong>IPK & Catatan</strong>
                <span>Hitung IPS/IPK, simulasi nilai ujian, Pomodoro, dan catatan belajar.</span>
              </div>
            </li>
          </ul>
        </section>

        <section className="auth-card">
          <div className="auth-header">
            <h1>Masuk ke Akun</h1>
            <p>Kelola mata kuliah, jadwal mingguan, dan deadline tugasmu.</p>
          </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="form-banner-error" role="alert">
              {serverError}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="login-email" className="form-label">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className={`form-input${touched.email && errors.email ? ' form-input-error' : ''}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
              placeholder="nama@kampus.ac.id"
              required
            />
            {touched.email && errors.email && (
              <p className="field-error">{errors.email}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="login-password" className="form-label">
              Password
            </label>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              hasError={Boolean(touched.password && errors.password)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
              placeholder="Minimal 8 karakter"
              required
            />
            {touched.password && errors.password && (
              <p className="field-error">{errors.password}</p>
            )}
            <div className="auth-inline-link">
              <Link to="/forgot-password">Lupa password?</Link>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={!isValid || submitting}
          >
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <p className="auth-footer">
          Belum punya akun? <Link to="/register">Daftar di sini</Link>
        </p>
        </section>
      </div>
    </main>
  );
}

export default LoginPage;
