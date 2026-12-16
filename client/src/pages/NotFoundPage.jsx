import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="auth-page">
      <section className="auth-card" style={{ textAlign: 'center' }}>
        <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>
          404 — Halaman Tidak Ditemukan
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.25rem' }}>
          Alamat halaman yang Anda buka tidak tersedia.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          Kembali ke Dashboard
        </Link>
      </section>
    </main>
  );
}

export default NotFoundPage;
