import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCoursesApi } from '../api/courses.js';
import {
  createScheduleApi,
  deleteScheduleApi,
  getSchedulesApi,
  restoreScheduleApi,
  updateScheduleApi,
} from '../api/schedules.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatTimeId } from '../utils/date.js';
import { downloadSchedulesIcs } from '../utils/ics.js';
import { useToast } from '../components/Toast.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { DownloadIcon, PlusIcon, PrintIcon } from '../components/Icons.jsx';
import Modal from '../components/Modal.jsx';
import ScheduleForm from '../components/ScheduleForm.jsx';
import ScheduleGrid from '../components/ScheduleGrid.jsx';
import { ScheduleSkeleton } from '../components/Skeleton.jsx';

export function SchedulePage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const { data, initialLoading, hasLoaded, error, refetch } = useFetch(
    async () => {
      const [schedData, courseData] = await Promise.all([
        getSchedulesApi(),
        getCoursesApi({ archived: 'false' }),
      ]);
      return {
        schedules: schedData.schedules || [],
        courses: courseData.courses || [],
      };
    },
    { schedules: [], courses: [] }
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [deletingSchedule, setDeletingSchedule] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const schedules = data?.schedules || [];
  const courses = data?.courses || [];

  const formCourses = useMemo(() => {
    if (!editingSchedule) return courses;
    const exists = courses.some((c) => c.id === editingSchedule.course_id);
    if (exists) return courses;
    return [
      ...courses,
      { id: editingSchedule.course_id, nama: editingSchedule.course_nama },
    ];
  }, [courses, editingSchedule]);

  function openAddModal() {
    setEditingSchedule(null);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(schedule) {
    setEditingSchedule(schedule);
    setFormError('');
    setModalOpen(true);
  }

  function handleExportIcs() {
    if (schedules.length === 0) return;
    downloadSchedulesIcs(schedules);
    showToast('Jadwal berhasil diekspor ke file .ics.');
  }

  async function handleFormSubmit(payload) {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingSchedule) {
        await updateScheduleApi(editingSchedule.id, payload);
        showToast('Jadwal kuliah berhasil diperbarui.');
      } else {
        await createScheduleApi(payload);
        showToast('Jadwal kuliah berhasil ditambahkan.');
      }
      setModalOpen(false);
      await refetch();
    } catch (err) {
      const msg =
        err?.details?.[0]?.message ||
        err?.message ||
        'Gagal menyimpan jadwal kuliah.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUndoDeleteSchedule(schedule) {
    try {
      await restoreScheduleApi(schedule.id);
      await refetch();
      showToast(`Jadwal "${schedule.course_nama}" dikembalikan.`);
    } catch (err) {
      showToast(
        err?.message || `Gagal mengembalikan jadwal "${schedule.course_nama}".`,
        'error'
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deletingSchedule) {
      return;
    }
    const target = deletingSchedule;
    setDeleting(true);
    try {
      await deleteScheduleApi(target.id);
      setDeletingSchedule(null);
      await refetch();
      showToast(`Jadwal "${target.course_nama}" dihapus.`, 'success', {
        action: {
          label: 'Urungkan',
          onClick: () => handleUndoDeleteSchedule(target),
        },
      });
    } catch (err) {
      showToast(err?.message || 'Gagal menghapus jadwal.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Jadwal Mingguan</h1>
          <p className="page-subtitle">
            Atur jadwal kuliah Senin sampai Minggu tanpa bentrok.
          </p>
        </div>
        <div className="card-actions no-print">
          {schedules.length > 0 && (
            <>
              <button
                type="button"
                className="btn btn-secondary card-icon-btn"
                onClick={() => window.print()}
              >
                <PrintIcon size={15} />
                <span>Cetak / PDF</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary card-icon-btn"
                onClick={handleExportIcs}
              >
                <DownloadIcon size={15} />
                <span>Ekspor .ics</span>
              </button>
            </>
          )}
          {courses.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={openAddModal}
            >
              <PlusIcon size={16} />
              <span>Tambah Jadwal</span>
            </button>
          )}
        </div>
      </header>

      {initialLoading && (
        <ScheduleSkeleton label="Memuat jadwal kuliah..." />
      )}

      {!initialLoading && error && !hasLoaded && (
        <section className="state-box" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={refetch}>
            Coba lagi
          </button>
        </section>
      )}

      {hasLoaded && courses.length === 0 && (
        <EmptyState
          title="Belum ada mata kuliah aktif"
          description="Tambahkan minimal satu mata kuliah aktif terlebih dahulu sebelum membuat jadwal kuliah."
          actionLabel="Ke Halaman Mata Kuliah"
          onAction={() => navigate('/courses')}
        />
      )}

      {hasLoaded && courses.length > 0 && schedules.length === 0 && (
        <EmptyState
          title="Jadwal kuliah masih kosong"
          description="Mulai susun jadwal kuliah mingguan agar mudah memantau kelas hari ini."
          actionLabel="Tambah jadwal"
          onAction={openAddModal}
        />
      )}

      {hasLoaded && schedules.length > 0 && (
        <ScheduleGrid
          schedules={schedules}
          onEdit={openEditModal}
          onDelete={setDeletingSchedule}
        />
      )}

      <Modal
        isOpen={modalOpen}
        title={editingSchedule ? 'Edit Jadwal Kuliah' : 'Tambah Jadwal Kuliah'}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <ScheduleForm
          key={
            editingSchedule
              ? `edit-sched-${editingSchedule.id}`
              : 'create-sched'
          }
          courses={formCourses}
          initialData={editingSchedule}
          submitting={submitting}
          serverError={formError}
          onSubmit={handleFormSubmit}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingSchedule)}
        title="Hapus Jadwal Kuliah"
        message={
          deletingSchedule
            ? `Yakin ingin menghapus jadwal "${deletingSchedule.course_nama}" (${formatTimeId(deletingSchedule.jam_mulai)}–${formatTimeId(deletingSchedule.jam_selesai)})? Kamu masih bisa menekan "Urungkan" sesaat setelah menghapus (dihapus permanen setelah 30 hari).`
            : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeletingSchedule(null)}
      />
    </div>
  );
}

export default SchedulePage;
