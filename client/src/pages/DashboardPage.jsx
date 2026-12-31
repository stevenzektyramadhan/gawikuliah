import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardSummaryApi } from '../api/dashboard.js';
import { updateTaskStatusApi } from '../api/tasks.js';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/constants.js';
import {
  formatDateTimeId,
  formatTimeId,
  formatTodayLongId,
  getLocalNow,
  getScheduleTimeStatus,
} from '../utils/date.js';
import { notifyUpcomingDeadlines } from '../utils/notifications.js';
import { useToast } from '../components/Toast.jsx';
import DeadlineBadge from '../components/DeadlineBadge.jsx';
import {
  CheckIcon,
  CourseIcon,
  PlusIcon,
  ScheduleIcon,
  StudyIcon,
} from '../components/Icons.jsx';
import { DashboardSkeleton } from '../components/Skeleton.jsx';

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

const SCHEDULE_STATUS_BADGE = {
  live: { label: 'Sedang Berlangsung', className: 'badge-live' },
  upcoming: { label: 'Berikutnya', className: 'badge-primary' },
  done: { label: 'Selesai', className: 'badge-neutral' },
};

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, initialLoading, hasLoaded, error, refetch } = useFetch(
    () => getDashboardSummaryApi(getLocalNow()),
    null
  );
  const [completingTaskId, setCompletingTaskId] = useState(null);

  useEffect(() => {
    if (data?.deadline_terdekat?.length) {
      notifyUpcomingDeadlines(data.deadline_terdekat);
    }
  }, [data]);

  async function handleQuickComplete(task) {
    setCompletingTaskId(task.id);
    try {
      await updateTaskStatusApi(task.id, 'done');
      showToast(`"${task.judul}" ditandai selesai.`);
      await refetch();
    } catch (err) {
      showToast(err?.message || 'Gagal menyelesaikan tugas.', 'error');
    } finally {
      setCompletingTaskId(null);
    }
  }

  const showOnboarding =
    data &&
    data.total_matkul_aktif === 0 &&
    data.total_tugas === 0 &&
    data.jadwal_hari_ini.length === 0;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Halo{user?.nama ? `, ${user.nama}` : ''} • {formatTodayLongId()}
          </p>
        </div>
        {data && (
          <div className="badge badge-primary badge-lg">
            {data.total_matkul_aktif} Mata Kuliah Aktif • {data.total_sks} SKS
          </div>
        )}
      </header>

      <nav className="quick-actions" aria-label="Aksi cepat">
        <Link to="/tasks" className="quick-action-pill quick-action-primary">
          <PlusIcon size={16} />
          <span>Kelola Tugas</span>
        </Link>
        <Link to="/courses" className="quick-action-pill">
          <CourseIcon size={16} />
          <span>Mata Kuliah</span>
        </Link>
        <Link to="/schedule" className="quick-action-pill">
          <ScheduleIcon size={16} />
          <span>Jadwal</span>
        </Link>
        <Link to="/study" className="quick-action-pill">
          <StudyIcon size={16} />
          <span>Mulai Fokus</span>
        </Link>
      </nav>

      {initialLoading && (
        <DashboardSkeleton label="Memuat ringkasan dashboard..." />
      )}

      {!initialLoading && error && !hasLoaded && (
        <section className="state-box" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={refetch}>
            Coba lagi
          </button>
        </section>
      )}

      {hasLoaded && data && (
        <>
          {showOnboarding && (
            <section
              className="card onboarding-card"
              aria-label="Panduan memulai"
            >
              <h2 className="section-title">
                Selamat datang di GawiKuliah
              </h2>
              <p className="page-subtitle" style={{ marginBottom: 'var(--space-3)' }}>
                Mulai atur semester kamu dalam 3 langkah singkat:
              </p>
              <div className="onboarding-steps">
                <Link to="/courses" className="onboarding-step">
                  <span className="badge badge-primary">1</span>
                  <span>Tambah Mata Kuliah</span>
                </Link>
                <Link to="/schedule" className="onboarding-step">
                  <span className="badge badge-primary">2</span>
                  <span>Susun Jadwal Mingguan</span>
                </Link>
                <Link to="/tasks" className="onboarding-step">
                  <span className="badge badge-primary">3</span>
                  <span>Catat Tugas & Deadline</span>
                </Link>
              </div>
            </section>
          )}

          <section className="stats-grid" aria-label="Statistik tugas">
            <div className="card stat-card">
              <span className="stat-label">Total Tugas</span>
              <span className="stat-value">{data.total_tugas}</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Belum Selesai</span>
              <span className="stat-value">{data.belum_selesai}</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Terlambat</span>
              <span
                className={`stat-value${data.terlambat > 0 ? ' stat-value-danger' : ''}`}
              >
                {data.terlambat}
              </span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Persentase Selesai</span>
              <span className="stat-value stat-value-success">
                {data.persen_selesai}%
              </span>
              <div className="progress-track" aria-hidden="true">
                <div
                  className="progress-fill progress-success"
                  style={{ width: `${data.persen_selesai}%` }}
                />
              </div>
            </div>
          </section>

          <div className="dashboard-sections">
            <section className="card" aria-labelledby="today-schedule-heading">
              <div className="section-header">
                <h2 id="today-schedule-heading" className="section-title">
                  Jadwal Hari Ini
                </h2>
                <Link to="/schedule" className="btn btn-ghost">
                  Lihat semua
                </Link>
              </div>

              {data.jadwal_hari_ini.length === 0 ? (
                <div className="state-box state-box-compact">
                  <p>Tidak ada kuliah hari ini</p>
                  <Link to="/schedule" className="btn btn-secondary">
                    <PlusIcon size={15} />
                    <span>Tambah Jadwal</span>
                  </Link>
                </div>
              ) : (
                <div className="simple-list">
                  {data.jadwal_hari_ini.map((item) => {
                    const statusKey = getScheduleTimeStatus(
                      item.jam_mulai,
                      item.jam_selesai
                    );
                    const statusMeta = statusKey
                      ? SCHEDULE_STATUS_BADGE[statusKey]
                      : null;

                    return (
                      <article
                        key={item.id}
                        className={`schedule-block${statusKey === 'live' ? ' schedule-block-live' : ''}`}
                        style={{ '--course-color': item.warna }}
                      >
                        <div className="task-card-top">
                          <h3 className="schedule-block-title">
                            {item.course_nama}
                          </h3>
                          {statusMeta && (
                            <span className={`badge ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                          )}
                        </div>
                        <div className="schedule-block-time">
                          {formatTimeId(item.jam_mulai)} –{' '}
                          {formatTimeId(item.jam_selesai)}
                        </div>
                        {item.ruangan && (
                          <div className="schedule-block-room">
                            Ruangan: {item.ruangan}
                          </div>
                        )}
                        {isSafeHttpUrl(item.link_kelas) && (
                          <a
                            href={item.link_kelas}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="schedule-link-inline"
                          >
                            Buka link kelas ↗
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="card" aria-labelledby="upcoming-tasks-heading">
              <div className="section-header">
                <h2 id="upcoming-tasks-heading" className="section-title">
                  Deadline Terdekat
                </h2>
                <Link to="/tasks" className="btn btn-ghost">
                  Lihat semua
                </Link>
              </div>

              {data.deadline_terdekat.length === 0 ? (
                <div className="state-box state-box-compact">
                  <p>Tidak ada tugas yang menunggu deadline.</p>
                  <Link to="/tasks" className="btn btn-secondary">
                    <PlusIcon size={15} />
                    <span>Tambah Tugas</span>
                  </Link>
                </div>
              ) : (
                <div className="simple-list">
                  {data.deadline_terdekat.map((task) => (
                    <article key={task.id} className="simple-list-item">
                      <div className="task-card-top">
                        <h3
                          className="schedule-block-title"
                          style={{ fontSize: '0.95rem' }}
                        >
                          {task.judul}
                        </h3>
                        <DeadlineBadge
                          deadline={task.deadline}
                          status={task.status}
                        />
                      </div>
                      <div className="task-meta-row">
                        <span className="course-chip">
                          <span
                            className="course-dot"
                            style={{
                              backgroundColor:
                                task.course_warna ||
                                'var(--color-text-secondary)',
                            }}
                            aria-hidden="true"
                          />
                          {task.course_nama || 'Tanpa mata kuliah'}
                        </span>
                        <span className="badge badge-neutral">
                          {PRIORITY_LABELS[task.prioritas] || task.prioritas}
                        </span>
                        <span className="badge badge-neutral">
                          {STATUS_LABELS[task.status] || task.status}
                        </span>
                      </div>
                      <div className="dashboard-task-footer">
                        <span className="attendance-note">
                          {formatDateTimeId(task.deadline)}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary attendance-btn"
                          disabled={completingTaskId === task.id}
                          onClick={() => handleQuickComplete(task)}
                          aria-label={`Tandai ${task.judul} selesai`}
                        >
                          <CheckIcon size={15} />
                          <span>
                            {completingTaskId === task.id
                              ? 'Menyimpan...'
                              : 'Selesai'}
                          </span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export default DashboardPage;
