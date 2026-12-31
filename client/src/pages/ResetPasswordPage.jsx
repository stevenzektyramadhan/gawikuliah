import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPasswordApi } from '../api/auth.js';
import { useToast } from '../components/Toast.jsx';
import { BrandLogo } from '../components/Icons.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const urlToken = searchParams.get('token') || '';
  const hasUrlToken = Boolean(urlToken.trim());
  const [token, setToken] = useState(urlToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const errors = {};
  if (!token.trim()) {
    errors.token = 'Kode reset wajib diisi.';
  }
  if (password.length < 8) {
    errors.password = 'Password baru minimal 8 karakter.';
  } else if (password.length > 72) {
    errors.password = 'Password baru maksimal 72 karakter.';
  }
  if (confirmPassword !== password) {
    errors.confirm = 'Konfirmasi password tidak cocok.';
  }

  const isValid = Object.keys(errors).length === 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched({ token: true, password: true, confirm: true });
    setServerError('');

    if (!isValid || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordApi({ token: token.trim(), password });
      showToast('Password berhasil diatur ulang. Silakan masuk.', 'success', {
        persistOnNavigate: true,
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setServerError(
        err?.details?.[0]?.message ||
          err?.message ||
          'Gagal mengatur ulang password.'
      );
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
          <h1>Atur Ulang Password</h1>
          <p>Buat password baru untuk akun GawiKuliah-mu.</p>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="form-banner-error" role="alert">
              <p style={{ margin: 0 }}>{serverError}</p>
              <p style={{ margin: '0.5rem 0 0' }}>
                <Link to="/forgot-password">Minta tautan reset baru</Link>
              </p>
            </div>
          )}

          {hasUrlToken ? (
            <div className="form-banner-success" role="status">
              Tautan reset terdeteksi. Silakan buat password baru di bawah ini.
            </div>
          ) : (
            <div className="form-field">
              <label htmlFor="reset-token" className="form-label">
                Kode Reset
              </label>
              <input
                id="reset-token"
                type="text"
                className={`form-input${touched.token && errors.token ? ' form-input-error' : ''}`}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, token: true }))}
                placeholder="Tempel kode reset dari emailmu"
                required
              />
              {touched.token && errors.token && (
                <p className="field-error">{errors.token}</p>
              )}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="reset-password" className="form-label">
              Password Baru
            </label>
            <PasswordInput
              id="reset-password"
              autoComplete="new-password"
              hasError={Boolean(touched.password && errors.password)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() =>
                setTouched((prev) => ({ ...prev, password: true }))
              }
              placeholder="Minimal 8 karakter"
              required
            />
            {touched.password && errors.password && (
              <p className="field-error">{errors.password}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="reset-confirm" className="form-label">
              Konfirmasi Password Baru
            </label>
            <PasswordInput
              id="reset-confirm"
              autoComplete="new-password"
              hasError={Boolean(touched.confirm && errors.confirm)}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, confirm: true }))}
              placeholder="Ulangi password baru"
              required
            />
            {touched.confirm && errors.confirm && (
              <p className="field-error">{errors.confirm}</p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={!isValid || submitting}
          >
            {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
          </button>
        </form>

        <p className="auth-footer">
          <Link to="/login">Kembali ke login</Link>
        </p>
      </section>
    </main>
  );
}

export default ResetPasswordPage;
