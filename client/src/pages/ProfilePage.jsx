import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  changePasswordApi,
  deleteAccountApi,
  updateProfileApi,
} from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  getNotificationEnabled,
  isNotificationSupported,
  requestNotificationPermission,
  setNotificationEnabled,
} from '../utils/notifications.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [nama, setNama] = useState(user?.nama || '');
  const [emailReminders, setEmailReminders] = useState(
    Boolean(user?.email_reminders)
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const [notifEnabled, setNotifEnabled] = useState(getNotificationEnabled);
  const notifSupported = isNotificationSupported();

  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const trimmedNama = nama.trim();
  const namaInvalid = trimmedNama.length < 2 || trimmedNama.length > 100;

  const passwordFormInvalid =
    !currentPassword ||
    newPassword.length < 8 ||
    newPassword.length > 72 ||
    newPassword !== confirmNewPassword;

  async function handleSaveProfile(event) {
    event.preventDefault();
    if (namaInvalid || savingProfile) return;

    setSavingProfile(true);
    try {
      const data = await updateProfileApi({
        nama: trimmedNama,
        email_reminders: emailReminders,
      });
      updateUser(data.user);
      showToast('Profil berhasil diperbarui.');
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    setPasswordError('');
    if (passwordFormInvalid || savingPassword) return;

    setSavingPassword(true);
    try {
      await changePasswordApi({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('Password berhasil diubah.');
    } catch (err) {
      const msg =
        err?.details?.[0]?.message ||
        err?.message ||
        'Gagal mengubah password.';
      setPasswordError(msg);
      showToast(msg, 'error');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleToggleEmailReminders() {
    const nextVal = !emailReminders;
    setEmailReminders(nextVal);
    if (namaInvalid) return;
    try {
      const data = await updateProfileApi({
        nama: trimmedNama,
        email_reminders: nextVal,
      });
      updateUser(data.user);
      showToast(
        nextVal
          ? 'Pengingat email deadline H-1 diaktifkan.'
          : 'Pengingat email deadline H-1 dinonaktifkan.'
      );
    } catch (err) {
      setEmailReminders(!nextVal);
      showToast(err?.message || 'Gagal menyimpan preferensi email.', 'error');
    }
  }

  async function handleToggleNotifications() {
    if (!notifSupported) {
      showToast('Browser kamu tidak mendukung notifikasi.', 'error');
      return;
    }

    if (notifEnabled) {
      setNotificationEnabled(false);
      setNotifEnabled(false);
      showToast('Pengingat deadline dinonaktifkan.');
      return;
    }

    if (Notification.permission === 'granted') {
      setNotificationEnabled(true);
      setNotifEnabled(true);
      showToast('Pengingat deadline diaktifkan.');
      return;
    }

    const permission = await requestNotificationPermission();
    if (permission === 'granted') {
      setNotifEnabled(true);
      showToast('Izin notifikasi diberikan dan pengingat aktif.');
    } else {
      showToast('Izin notifikasi ditolak oleh browser.', 'error');
    }
  }

  function handleTestNotification() {
    if (!notifSupported || Notification.permission !== 'granted') {
      showToast('Aktifkan izin notifikasi terlebih dahulu.', 'error');
      return;
    }
    new Notification('GawiKuliah', {
      body: 'Notifikasi pengingat deadline berfungsi dengan baik.',
    });
  }

  async function handleConfirmDeleteAccount() {
    if (!deletePassword || deletingAccount) return;
    setDeletingAccount(true);
    try {
      await deleteAccountApi({ password: deletePassword });
      showToast('Akunmu berhasil dihapus.', 'success', {
        persistOnNavigate: true,
      });
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      showToast(err?.message || 'Gagal menghapus akun.', 'error');
      setConfirmDeleteOpen(false);
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Profil & Pengaturan</h1>
          <p className="page-subtitle">
            Kelola informasi akun, preferensi tampilan, dan keamanan.
          </p>
        </div>
      </header>

      <div className="profile-grid">
        <section className="card" aria-labelledby="profile-info-heading">
          <h2 id="profile-info-heading" className="section-title">
            Informasi Akun
          </h2>
          <form
            className="form"
            style={{ marginTop: 'var(--space-4)' }}
            onSubmit={handleSaveProfile}
          >
            <div className="form-field">
              <label htmlFor="profile-email" className="form-label">
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                className="form-input"
                value={user?.email || ''}
                disabled
              />
              <p className="field-hint">Email akun tidak dapat diubah.</p>
            </div>

            <div className="form-field">
              <label htmlFor="profile-nama" className="form-label">
                Nama Lengkap
              </label>
              <input
                id="profile-nama"
                type="text"
                className="form-input"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                minLength={2}
                maxLength={100}
                required
              />
              {namaInvalid && (
                <p className="field-error">Nama minimal 2 karakter.</p>
              )}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={namaInvalid || savingProfile}
              >
                {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
              </button>
            </div>
          </form>
        </section>

        <section className="card" aria-labelledby="preferences-heading">
          <h2 id="preferences-heading" className="section-title">
            Preferensi Aplikasi
          </h2>
          <div className="simple-list" style={{ marginTop: 'var(--space-4)' }}>
            <div className="preference-row">
              <div>
                <p className="preference-title">Mode Tampilan</p>
                <p className="preference-desc">
                  Saat ini menggunakan tema {isDark ? 'gelap' : 'terang'}.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={toggleTheme}
              >
                {isDark ? 'Ganti ke Terang' : 'Ganti ke Gelap'}
              </button>
            </div>

            <div className="preference-row">
              <div>
                <p className="preference-title">Pengingat Email Deadline (Brevo)</p>
                <p className="preference-desc">
                  Kirim pengingat otomatis via email saat ada tugas jatuh tempo dalam 24 jam.
                </p>
              </div>
              <button
                type="button"
                className={`btn ${emailReminders ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleToggleEmailReminders}
              >
                {emailReminders ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div className="preference-row">
              <div>
                <p className="preference-title">Notifikasi Deadline</p>
                <p className="preference-desc">
                  {notifSupported
                    ? 'Ingatkan tugas yang jatuh tempo dalam 24 jam.'
                    : 'Browser kamu tidak mendukung Web Notifications.'}
                </p>
              </div>
              <div className="card-actions">
                <button
                  type="button"
                  className={`btn ${notifEnabled ? 'btn-primary' : 'btn-secondary'}`}
                  disabled={!notifSupported}
                  onClick={handleToggleNotifications}
                >
                  {notifEnabled ? 'Aktif' : 'Nonaktif'}
                </button>
                {notifEnabled && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleTestNotification}
                  >
                    Uji
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="password-heading">
          <h2 id="password-heading" className="section-title">
            Ubah Password
          </h2>
          <form
            className="form"
            style={{ marginTop: 'var(--space-4)' }}
            onSubmit={handleChangePassword}
            noValidate
          >
            {passwordError && (
              <div className="form-banner-error" role="alert">
                {passwordError}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="current-password" className="form-label">
                Password Saat Ini
              </label>
              <PasswordInput
                id="current-password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="new-password" className="form-label">
                Password Baru
              </label>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="confirm-new-password" className="form-label">
                Konfirmasi Password Baru
              </label>
              <PasswordInput
                id="confirm-new-password"
                autoComplete="new-password"
                hasError={Boolean(
                  confirmNewPassword && confirmNewPassword !== newPassword
                )}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
              />
              {confirmNewPassword && confirmNewPassword !== newPassword && (
                <p className="field-error">Konfirmasi password tidak cocok.</p>
              )}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={passwordFormInvalid || savingPassword}
              >
                {savingPassword ? 'Menyimpan...' : 'Ubah Password'}
              </button>
            </div>
          </form>
        </section>

        <section className="card danger-zone-card" aria-labelledby="danger-heading">
          <h2 id="danger-heading" className="section-title">
            Hapus Akun
          </h2>
          <p className="page-subtitle" style={{ marginBottom: 'var(--space-3)' }}>
            Menghapus akun akan menghapus seluruh mata kuliah, jadwal, dan tugasmu secara permanen.
          </p>
          <div className="form">
            <div className="form-field">
              <label htmlFor="delete-account-password" className="form-label">
                Konfirmasi Password
              </label>
              <PasswordInput
                id="delete-account-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Masukkan password kamu"
              />
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-danger"
                disabled={!deletePassword}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Hapus Akun Permanen
              </button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title="Hapus Akun Permanen"
        message="Seluruh data mata kuliah, jadwal, dan tugasmu akan dihapus permanen. Tindakan ini tidak bisa dibatalkan."
        confirmLabel="Ya, Hapus Akun"
        loading={deletingAccount}
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => !deletingAccount && setConfirmDeleteOpen(false)}
      />
    </div>
  );
}

export default ProfilePage;
