import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import {
  BrandLogo,
  CourseIcon,
  DashboardIcon,
  GradeIcon,
  MoonIcon,
  MoreIcon,
  ProfileIcon,
  ScheduleIcon,
  StudyIcon,
  SunIcon,
  TaskIcon,
} from './Icons.jsx';

const DESKTOP_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/courses', label: 'Mata Kuliah', Icon: CourseIcon },
  { to: '/schedule', label: 'Jadwal', Icon: ScheduleIcon },
  { to: '/tasks', label: 'Tugas', Icon: TaskIcon },
  { to: '/grades', label: 'IPK & Nilai', Icon: GradeIcon },
  { to: '/study', label: 'Fokus & Catatan', Icon: StudyIcon },
  { to: '/profile', label: 'Profil', Icon: ProfileIcon },
];

const MOBILE_PRIMARY_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/courses', label: 'Matkul', Icon: CourseIcon },
  { to: '/schedule', label: 'Jadwal', Icon: ScheduleIcon },
  { to: '/tasks', label: 'Tugas', Icon: TaskIcon },
];

const MOBILE_EXTRA_ITEMS = [
  { to: '/grades', label: 'IPK & Nilai', Icon: GradeIcon },
  { to: '/study', label: 'Fokus & Catatan', Icon: StudyIcon },
  { to: '/profile', label: 'Profil & Pengaturan', Icon: ProfileIcon },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function handleLogout() {
    setMobileMenuOpen(false);
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <header className="mobile-topbar no-print">
        <NavLink to="/dashboard" className="brand-mark">
          <BrandLogo size={26} />
          <span>GawiKuliah</span>
        </NavLink>
        <div className="card-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={toggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          >
            {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
          >
            Keluar
          </button>
        </div>
      </header>

      <aside className="desktop-sidebar no-print">
        <div>
          <NavLink to="/dashboard" className="brand-mark">
            <BrandLogo size={28} />
            <span>GawiKuliah</span>
          </NavLink>
          <nav className="sidebar-nav" aria-label="Menu utama">
            {DESKTOP_NAV_ITEMS.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `sidebar-link${isActive ? ' active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          {user && (
            <div className="sidebar-user-box">
              <p className="sidebar-user-name" title={user.nama}>
                {user.nama}
              </p>
              <p className="sidebar-user-email" title={user.email}>
                {user.email}
              </p>
            </div>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-full"
            onClick={toggleTheme}
          >
            {isDark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={handleLogout}
          >
            Keluar
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="mobile-drawer-backdrop no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            className="mobile-drawer"
            aria-label="Menu tambahan ponsel"
            onClick={(e) => e.stopPropagation()}
          >
            {MOBILE_EXTRA_ITEMS.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `sidebar-link${isActive ? ' active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      )}

      <nav className="mobile-bottomnav no-print" aria-label="Menu utama ponsel">
        {MOBILE_PRIMARY_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `bottomnav-link${isActive ? ' active' : ''}`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`bottomnav-link bottomnav-btn${mobileMenuOpen ? ' active' : ''}`}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          <MoreIcon size={18} />
          <span>Lainnya</span>
        </button>
      </nav>
    </>
  );
}

export default Navbar;
