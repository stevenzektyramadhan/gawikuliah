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
          <p>Kami akan mengirim tautan reset password ke emailmu.</p>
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
                  ? 'Pengiriman email sedang bermasalah di mode lokal. Gunakan tautan di bawah ini untuk melanjutkan (berlaku 30 menit).'
                  : result.dev_reset_token
                    ? 'Tautan reset password siap digunakan untuk mode lokal (berlaku 30 menit).'
                    : 'Jika emailmu terdaftar, kami sudah mengirim tautan reset password ke inbox atau folder spam. Tautan berlaku selama 30 menit.'}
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
            {submitting ? 'Mengirim...' : 'Kirim Tautan Reset'}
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
