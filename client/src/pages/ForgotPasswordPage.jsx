import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPasswordApi } from '../api/auth.js';
import { BrandLogo } from '../components/Icons.jsx';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [result, setResult] = useState(null);

  const trimmedEmail = email.trim();
  let emailError = '';
  if (!trimmedEmail) {
    emailError = 'Email wajib diisi.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    emailError = 'Format email tidak valid.';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched(true);
    setServerError('');

    if (emailError || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      const data = await forgotPasswordApi({ email: trimmedEmail });
      setResult(data || { requested: true });
    } catch (err) {
      setServerError(err?.message || 'Gagal memproses permintaan reset.');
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
          <h1>Lupa Password</h1>
          <p>Masukkan email terdaftar untuk membuat token reset password.</p>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="form-banner-error" role="alert">
              {serverError}
            </div>
          )}

          {result && (
            <div className="form-banner-success" role="status">
              <p style={{ margin: 0 }}>
                {result.email_fallback
                  ? 'Pengiriman email Brevo gagal (periksa log server / Authorised IPs). Sebagai fallback mode lokal, gunakan tautan di bawah ini (berlaku 30 menit).'
                  : result.dev_reset_token
                    ? 'Token reset password dibuat (mode lokal tanpa Brevo, berlaku 30 menit).'
                    : 'Jika email terdaftar, tautan reset password telah dikirim ke inbox atau folder spam Anda (berlaku 30 menit).'}
              </p>
              {result.dev_reset_token && (
                <p style={{ margin: '0.5rem 0 0' }}>
                  Mode lokal:{' '}
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(result.dev_reset_token)}`}
                  >
                    Lanjut atur ulang password
                  </Link>
                </p>
              )}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="forgot-email" className="form-label">
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              className={`form-input${touched && emailError ? ' form-input-error' : ''}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder="nama@kampus.ac.id"
              required
            />
            {touched && emailError && (
              <p className="field-error">{emailError}</p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={Boolean(emailError) || submitting}
          >
            {submitting ? 'Memproses...' : 'Buat Token Reset'}
          </button>
        </form>

        <p className="auth-footer">
          Sudah ingat password? <Link to="/login">Kembali ke login</Link>
        </p>
      </section>
    </main>
  );
}

export default ForgotPasswordPage;
