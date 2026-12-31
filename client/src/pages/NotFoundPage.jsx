import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="auth-page">
      <section className="auth-card" style={{ textAlign: 'center' }}>
        <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>
          404 — Halaman Tidak Ditemukan
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.25rem' }}>
          Alamat halaman yang kamu buka tidak tersedia.
        </p>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="btn btn-primary"
        >
          {isAuthenticated ? 'Kembali ke Dashboard' : 'Kembali ke Login'}
        </Link>
      </section>
    </main>
  );
}

export default NotFoundPage;
