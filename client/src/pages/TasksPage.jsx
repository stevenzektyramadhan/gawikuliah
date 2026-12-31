import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCoursesApi } from '../api/courses.js';
import {
  createTaskApi,
  deleteTaskApi,
  getTasksApi,
  restoreTaskApi,
  sendTaskRemindersApi,
  updateSubtaskApi,
  updateTaskApi,
  updateTaskStatusApi,
} from '../api/tasks.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useToast } from '../components/Toast.jsx';
import {
  PRIORITY_OPTIONS,
  SORT_OPTIONS,
  STATUS_OPTIONS,
} from '../utils/constants.js';
import { getLocalNow } from '../utils/date.js';
import { notifyUpcomingDeadlines } from '../utils/notifications.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { MailIcon, PlusIcon, PrintIcon } from '../components/Icons.jsx';
import Modal from '../components/Modal.jsx';
import { ListSkeleton } from '../components/Skeleton.jsx';
import TaskCalendar from '../components/TaskCalendar.jsx';
import TaskCard from '../components/TaskCard.jsx';
import TaskForm from '../components/TaskForm.jsx';
import TaskKanban from '../components/TaskKanban.jsx';

export function TasksPage() {
  const { showToast } = useToast();

  const [courses, setCourses] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('list');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const debouncedQuery = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortBy, setSortBy] = useState('deadline_asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState('10');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const activeFilterCount =
    (statusFilter ? 1 : 0) +
    (courseFilter ? 1 : 0) +
    (priorityFilter ? 1 : 0) +
    (overdueOnly ? 1 : 0) +
    (sortBy !== 'deadline_asc' ? 1 : 0);

  const hasActiveFilters = Boolean(debouncedQuery.trim() || activeFilterCount > 0);

  const formCourses = useMemo(() => {
    const active = courses.filter((c) => !c.is_archived);
    if (!editingTask?.course_id) return active;
    if (active.some((c) => c.id === editingTask.course_id)) return active;
    const archivedMatch = courses.find((c) => c.id === editingTask.course_id);
    return archivedMatch ? [...active, archivedMatch] : active;
  }, [courses, editingTask]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        sort: sortBy,
      };
      if (statusFilter) params.status = statusFilter;
      if (courseFilter) params.course_id = courseFilter;
      if (priorityFilter) params.prioritas = priorityFilter;
      if (debouncedQuery.trim()) params.q = debouncedQuery.trim();
      if (overdueOnly) {
        params.terlambat = 'true';
        params.now = getLocalNow();
      }
      if (viewMode === 'list' && pageSize !== 'all') {
        params.page = page;
        params.limit = Number(pageSize);
      }

      const data = await getTasksApi(params);
      const nextTasks = data.tasks || [];
      setTasks(nextTasks);
      if (data.pagination) {
        setPagination(data.pagination);
      }
      setHasLoaded(true);
      notifyUpcomingDeadlines(nextTasks);
    } catch (err) {
      setError(err?.message || 'Gagal memuat daftar tugas.');
    } finally {
      setLoading(false);
    }
  }, [
    sortBy,
    statusFilter,
    courseFilter,
    priorityFilter,
    debouncedQuery,
    overdueOnly,
    viewMode,
    page,
    pageSize,
  ]);

  useEffect(() => {
    let active = true;
    getCoursesApi()
      .then((res) => {
        if (active) {
          setCourses(res.courses || []);
        }
      })
      .catch(() => {
        // Daftar mata kuliah opsional untuk dropdown tugas
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  function resetFilters() {
    setSearchInput('');
    setStatusFilter('');
    setCourseFilter('');
    setPriorityFilter('');
    setOverdueOnly(false);
    setSortBy('deadline_asc');
    setPage(1);
  }

  function openAddModal() {
    setEditingTask(null);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(task) {
    setEditingTask(task);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSendEmailReminders() {
    if (sendingReminders) return;
    setSendingReminders(true);
    try {
      const res = await sendTaskRemindersApi(getLocalNow());
      if (res.sent) {
        showToast(`Pengingat ${res.count} deadline dikirim ke emailmu.`);
      } else if (res.count === 0) {
        showToast('Tidak ada tugas jatuh tempo dalam 24 jam ke depan.');
      } else {
        showToast(
          `Ditemukan ${res.count} deadline mendatang (pengiriman email Brevo nonaktif).`
        );
      }
    } catch (err) {
      showToast(err?.message || 'Gagal mengirim pengingat email.', 'error');
    } finally {
      setSendingReminders(false);
    }
  }

  async function handleFormSubmit(payload) {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingTask) {
        await updateTaskApi(editingTask.id, payload);
        showToast('Tugas berhasil diperbarui.');
      } else {
        await createTaskApi(payload);
        showToast('Tugas berhasil ditambahkan.');
      }
      setModalOpen(false);
      await loadTasks();
    } catch (err) {
      const msg =
        err?.details?.[0]?.message ||
        err?.message ||
        'Gagal menyimpan tugas.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(task, nextStatus) {
    setUpdatingTaskId(task.id);
    try {
      const data = await updateTaskStatusApi(task.id, nextStatus);
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? data.task : item))
      );
      showToast('Status tugas diperbarui.');
      if (statusFilter || overdueOnly) {
        await loadTasks();
      }
    } catch (err) {
      showToast(err?.message || 'Gagal mengubah status tugas.', 'error');
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleToggleSubtask(task, subtask) {
    setUpdatingTaskId(task.id);
    try {
      const data = await updateSubtaskApi(task.id, subtask.id, {
        is_done: !subtask.is_done,
      });
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? data.task : item))
      );
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui sub-tugas.', 'error');
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleUndoDeleteTask(task) {
    setUpdatingTaskId(task.id);
    try {
      await restoreTaskApi(task.id);
      await loadTasks();
      showToast(`Tugas "${task.judul}" dikembalikan.`);
    } catch (err) {
      showToast(
        err?.message || `Gagal mengembalikan tugas "${task.judul}".`,
        'error'
      );
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTask) {
      return;
    }
    const target = deletingTask;
    setDeleting(true);
    try {
      await deleteTaskApi(target.id);
      setDeletingTask(null);
      await loadTasks();
      showToast(`Tugas "${target.judul}" dihapus.`, 'success', {
        action: {
          label: 'Urungkan',
          onClick: () => handleUndoDeleteTask(target),
        },
      });
    } catch (err) {
      showToast(err?.message || 'Gagal menghapus tugas.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Daftar Tugas</h1>
          <p className="page-subtitle">
            Pantau deadline, kelola checklist, papan Kanban, atau kalender bulanan.
          </p>
        </div>
        <div className="card-actions no-print">
          <div
            className="status-pills"
            role="group"
            aria-label="Mode tampilan tugas"
          >
            <button
              type="button"
              className={`status-pill${viewMode === 'list' ? ' active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              Daftar
            </button>
            <button
              type="button"
              className={`status-pill${viewMode === 'kanban' ? ' active' : ''}`}
              onClick={() => setViewMode('kanban')}
            >
              Kanban
            </button>
            <button
              type="button"
              className={`status-pill${viewMode === 'calendar' ? ' active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              Kalender
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={openAddModal}
          >
            <PlusIcon size={16} />
            <span>Tambah Tugas</span>
          </button>
        </div>
      </header>

      <section
        className="card toolbar-card no-print"
        aria-label="Filter dan urutan tugas"
      >
        <div className="task-filter-top">
          <div className="form-field task-search-field">
            <label htmlFor="task-search" className="form-label">
              Cari Tugas
            </label>
            <input
              id="task-search"
              type="search"
              className="form-input"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Cari judul atau deskripsi..."
            />
          </div>

          <div className="task-filter-mobile-actions">
            <button
              type="button"
              className={`btn ${activeFilterCount > 0 ? 'btn-primary' : 'btn-secondary'}`}
              aria-expanded={mobileFiltersOpen}
              aria-controls="task-filters-panel"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
            >
              <span>
                Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
            {(hasActiveFilters || searchInput) && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={resetFilters}
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        <div
          className="filter-chip-row"
          role="group"
          aria-label="Filter cepat status tugas"
        >
          <button
            type="button"
            className={`filter-chip${!statusFilter && !overdueOnly ? ' active' : ''}`}
            onClick={() => {
              setStatusFilter('');
              setOverdueOnly(false);
              setPage(1);
            }}
          >
            Semua
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`filter-chip${statusFilter === opt.value && !overdueOnly ? ' active' : ''}`}
              onClick={() => {
                setStatusFilter(opt.value);
                setOverdueOnly(false);
                setPage(1);
              }}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            className={`filter-chip${overdueOnly ? ' active' : ''}`}
            onClick={() => {
              setOverdueOnly((prev) => !prev);
              setStatusFilter('');
              setPage(1);
            }}
          >
            Terlambat
          </button>
        </div>

        <div
          id="task-filters-panel"
          className={`task-filters-collapsible${mobileFiltersOpen ? ' open' : ''}`}
        >
        <div className="toolbar-grid toolbar-grid-3">
          <div className="form-field">
            <label htmlFor="filter-status" className="form-label">
              Status
            </label>
            <select
              id="filter-status"
              className="form-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua status</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="filter-course" className="form-label">
              Mata Kuliah
            </label>
            <select
              id="filter-course"
              className="form-select"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua mata kuliah</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="filter-priority" className="form-label">
              Prioritas
            </label>
            <select
              id="filter-priority"
              className="form-select"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua prioritas</option>
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="toolbar-bottom">
          <div className="toolbar-inline">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => {
                  setOverdueOnly(e.target.checked);
                  setPage(1);
                }}
              />
              <span>Terlambat saja</span>
            </label>

            <div className="form-field" style={{ minWidth: '12rem' }}>
              <label htmlFor="sort-tasks" className="sr-only">
                Urutkan tugas
              </label>
              <select
                id="sort-tasks"
                className="form-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Urut: {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {viewMode === 'list' && (
              <div className="form-field" style={{ minWidth: '8.5rem' }}>
                <label htmlFor="page-size-tasks" className="sr-only">
                  Jumlah per halaman
                </label>
                <select
                  id="page-size-tasks"
                  className="form-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="10">10 / halaman</option>
                  <option value="20">20 / halaman</option>
                  <option value="all">Semua</option>
                </select>
              </div>
            )}
          </div>

          <div className="card-actions">
            <button
              type="button"
              className="btn btn-ghost card-icon-btn"
              disabled={sendingReminders}
              onClick={handleSendEmailReminders}
              title="Kirim ringkasan deadline 24 jam ke email"
            >
              <MailIcon size={15} />
              <span>{sendingReminders ? 'Mengirim...' : 'Email Pengingat'}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost card-icon-btn"
              onClick={() => window.print()}
            >
              <PrintIcon size={15} />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetFilters}
              disabled={!hasActiveFilters && !searchInput}
            >
              Reset Filter
            </button>
          </div>
        </div>
        </div>
      </section>

      {loading && !hasLoaded && (
        <ListSkeleton count={3} label="Memuat daftar tugas..." />
      )}

      {!loading && error && !hasLoaded && (
        <section className="state-box" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={loadTasks}
          >
            Coba lagi
          </button>
        </section>
      )}

      {!loading && error && hasLoaded && (
        <div className="form-banner-error" role="alert" style={{ marginBottom: 'var(--space-4)' }}>
          {error}{' '}
          <button type="button" className="btn btn-ghost" onClick={loadTasks}>
            Coba lagi
          </button>
        </div>
      )}

      {hasLoaded && !(error && tasks.length === 0) && tasks.length === 0 && viewMode === 'list' && (
        hasActiveFilters ? (
          <EmptyState
            title="Tidak ada tugas yang cocok"
            description="Coba ubah kata kunci pencarian atau reset filter yang aktif."
            actionLabel="Reset filter"
            onAction={resetFilters}
          />
        ) : (
          <EmptyState
            title="Belum ada tugas"
            description="Catat tugas kuliah beserta deadline-nya agar tidak ada yang terlewat."
            actionLabel="Tambah tugas"
            onAction={openAddModal}
          />
        )
      )}

      {hasLoaded && viewMode === 'list' && tasks.length > 0 && (
        <>
          <section className="task-list" aria-label="Daftar tugas">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                updatingStatus={updatingTaskId === task.id}
                onStatusChange={handleStatusChange}
                onToggleSubtask={handleToggleSubtask}
                onEdit={openEditModal}
                onDelete={setDeletingTask}
              />
            ))}
          </section>

          {pageSize !== 'all' && pagination.total_pages > 1 && (
            <nav className="pagination-bar no-print" aria-label="Navigasi halaman tugas">
              <span className="attendance-note">
                Menampilkan {tasks.length} dari {pagination.total} tugas (Halaman{' '}
                {pagination.page} / {pagination.total_pages})
              </span>
              <div className="card-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ‹ Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={pagination.page >= pagination.total_pages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.total_pages, p + 1))
                  }
                >
                  Berikutnya ›
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      {hasLoaded && viewMode === 'kanban' && (
        <TaskKanban
          tasks={tasks}
          updatingTaskId={updatingTaskId}
          onStatusChange={handleStatusChange}
          onEdit={openEditModal}
          onDelete={setDeletingTask}
        />
      )}

      {hasLoaded && viewMode === 'calendar' && (
        <TaskCalendar
          tasks={tasks}
          updatingTaskId={updatingTaskId}
          onStatusChange={handleStatusChange}
          onToggleSubtask={handleToggleSubtask}
          onEdit={openEditModal}
          onDelete={setDeletingTask}
        />
      )}

      <Modal
        isOpen={modalOpen}
        title={editingTask ? 'Edit Tugas' : 'Tambah Tugas'}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <TaskForm
          key={editingTask ? `edit-task-${editingTask.id}` : 'create-task'}
          courses={formCourses}
          initialData={editingTask}
          submitting={submitting}
          serverError={formError}
          onSubmit={handleFormSubmit}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingTask)}
        title="Hapus Tugas"
        message={
          deletingTask
            ? `Yakin ingin menghapus tugas "${deletingTask.judul}"? Kamu masih bisa menekan "Urungkan" sesaat setelah menghapus, sebelum data dibersihkan permanen dalam 30 hari.`
            : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeletingTask(null)}
      />
    </div>
  );
}

export default TasksPage;
