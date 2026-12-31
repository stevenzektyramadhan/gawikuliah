import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { registerApi } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { BrandLogo } from '../components/Icons.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Spinner from '../components/Spinner.jsx';

export function RegisterPage() {
  const { isAuthenticated, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [nama, setNama] = useState('');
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
  const trimmedNama = nama.trim();
  const trimmedEmail = email.trim();

  if (!trimmedNama) {
    errors.nama = 'Nama wajib diisi.';
  } else if (trimmedNama.length < 2) {
    errors.nama = 'Nama minimal 2 karakter.';
  } else if (trimmedNama.length > 100) {
    errors.nama = 'Nama maksimal 100 karakter.';
  }

  if (!trimmedEmail) {
    errors.email = 'Email wajib diisi.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Format email tidak valid.';
  }

  if (!password) {
    errors.password = 'Password wajib diisi.';
  } else if (password.length < 8) {
    errors.password = 'Password minimal 8 karakter.';
  } else if (password.length > 72) {
    errors.password = 'Password maksimal 72 karakter.';
  }

  const isValid = Object.keys(errors).length === 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched({ nama: true, email: true, password: true });
    setServerError('');

    if (!isValid || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      await registerApi({
        nama: trimmedNama,
        email: trimmedEmail,
        password,
      });
      showToast('Akun berhasil dibuat. Silakan masuk.', 'success', {
        persistOnNavigate: true,
      });
      navigate('/login', { replace: true });
    } catch (err) {
      const firstDetail = err?.details?.[0]?.message;
      setServerError(firstDetail || err?.message || 'Pendaftaran gagal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <BrandLogo size={34} />
          <span>GawiKuliah</span>
        </div>
        <div className="auth-header">
          <h1>Daftar Akun</h1>
          <p>Buat akun GawiKuliah baru untuk mulai mencatat kuliahmu.</p>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="form-banner-error" role="alert">
              {serverError}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="register-nama" className="form-label">
              Nama Lengkap
            </label>
            <input
              id="register-nama"
              type="text"
              autoComplete="name"
              className={`form-input${touched.nama && errors.nama ? ' form-input-error' : ''}`}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, nama: true }))}
              placeholder="Contoh: Budi Santoso"
              maxLength={100}
              required
            />
            {touched.nama && errors.nama && (
              <p className="field-error">{errors.nama}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="register-email" className="form-label">
              Email
            </label>
            <input
              id="register-email"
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
            <label htmlFor="register-password" className="form-label">
              Password
            </label>
            <PasswordInput
              id="register-password"
              autoComplete="new-password"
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
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={!isValid || submitting}
          >
            {submitting ? 'Mendaftar...' : 'Daftar'}
          </button>
        </form>

        <p className="auth-footer">
          Sudah punya akun? <Link to="/login">Masuk di sini</Link>
        </p>
      </section>
    </main>
  );
}

export default RegisterPage;
