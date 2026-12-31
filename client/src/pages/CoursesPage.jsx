import { useMemo, useState } from 'react';
import {
  archiveCourseApi,
  createCourseApi,
  deleteCourseApi,
  getCoursesApi,
  restoreCourseApi,
  updateCourseApi,
  updateCourseAttendanceApi,
} from '../api/courses.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../components/Toast.jsx';
import CourseCard from '../components/CourseCard.jsx';
import CourseForm from '../components/CourseForm.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PlusIcon } from '../components/Icons.jsx';
import Modal from '../components/Modal.jsx';
import { CardGridSkeleton } from '../components/Skeleton.jsx';

export function CoursesPage() {
  const { showToast } = useToast();
  const { data, initialLoading, hasLoaded, error, refetch } = useFetch(
    getCoursesApi,
    {
      courses: [],
    }
  );

  const [semesterFilter, setSemesterFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [updatingId, setUpdatingId] = useState(null);
  const [resettingCourse, setResettingCourse] = useState(null);
  const [resettingAttendance, setResettingAttendance] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const allCourses = data?.courses || [];

  const semesterOptions = useMemo(() => {
    const set = new Set();
    allCourses.forEach((c) => {
      if (c.semester) set.add(c.semester);
    });
    return Array.from(set).sort();
  }, [allCourses]);

  const filteredCourses = useMemo(() => {
    return allCourses.filter((course) => {
      if (!showArchived && course.is_archived) {
        return false;
      }
      if (semesterFilter && course.semester !== semesterFilter) {
        return false;
      }
      return true;
    });
  }, [allCourses, showArchived, semesterFilter]);

  const activeStats = useMemo(() => {
    const active = allCourses.filter((c) => !c.is_archived);
    const totalSks = active.reduce((sum, c) => sum + Number(c.sks || 0), 0);
    return { count: active.length, totalSks };
  }, [allCourses]);

  function openAddModal() {
    setEditingCourse(null);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(course) {
    setEditingCourse(course);
    setFormError('');
    setModalOpen(true);
  }

  async function handleFormSubmit(payload) {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingCourse) {
        await updateCourseApi(editingCourse.id, payload);
        showToast('Mata kuliah berhasil diperbarui.');
      } else {
        await createCourseApi(payload);
        showToast('Mata kuliah berhasil ditambahkan.');
      }
      setModalOpen(false);
      await refetch();
    } catch (err) {
      const msg =
        err?.details?.[0]?.message ||
        err?.message ||
        'Gagal menyimpan mata kuliah.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUndoArchive(course) {
    setUpdatingId(course.id);
    try {
      await archiveCourseApi(course.id, false);
      await refetch();
      showToast(`"${course.nama}" diaktifkan kembali.`);
    } catch (err) {
      showToast(
        err?.message ||
          `Gagal mengembalikan "${course.nama}". Kamu bisa mengaktifkannya kembali dari filter arsip.`,
        'error'
      );
      await refetch();
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleToggleArchive(course) {
    setUpdatingId(course.id);
    const shouldArchive = !course.is_archived;
    try {
      await archiveCourseApi(course.id, shouldArchive);
      await refetch();
      if (shouldArchive) {
        showToast('Mata kuliah diarsipkan.', 'success', {
          action: {
            label: 'Urungkan',
            onClick: () => handleUndoArchive(course),
          },
        });
      } else {
        showToast(`"${course.nama}" diaktifkan kembali.`);
      }
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui status arsip.', 'error');
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleAttendance(course, action) {
    if (action === 'reset') {
      setResettingCourse(course);
      return;
    }
    setUpdatingId(course.id);
    try {
      await updateCourseAttendanceApi(course.id, action);
      showToast('Kehadiran diperbarui.');
      await refetch();
    } catch (err) {
      showToast(err?.message || 'Gagal mencatat kehadiran.', 'error');
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleConfirmResetAttendance() {
    if (!resettingCourse) {
      return;
    }
    const targetCourse = resettingCourse;
    setResettingAttendance(true);
    try {
      await updateCourseAttendanceApi(targetCourse.id, 'reset');
      setResettingCourse(null);
      await refetch();
      showToast(`Kehadiran "${targetCourse.nama}" berhasil direset ke 0.`);
    } catch (err) {
      showToast(err?.message || 'Gagal mereset kehadiran.', 'error');
    } finally {
      setResettingAttendance(false);
    }
  }

  async function handleUndoDeleteCourse(course) {
    setUpdatingId(course.id);
    try {
      const res = await restoreCourseApi(course.id);
      await refetch();
      if (res?.skipped_schedules > 0) {
        showToast(
          `Mata kuliah "${course.nama}" dikembalikan (${res.skipped_schedules} jadwal dilewati karena bentrok).`
        );
      } else {
        showToast(`Mata kuliah "${course.nama}" dikembalikan.`);
      }
    } catch (err) {
      showToast(
        err?.message || `Gagal mengembalikan "${course.nama}".`,
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCourse) {
      return;
    }
    const target = deletingCourse;
    setDeleting(true);
    try {
      await deleteCourseApi(target.id);
      setDeletingCourse(null);
      await refetch();
      showToast(`Mata kuliah "${target.nama}" dihapus.`, 'success', {
        action: {
          label: 'Urungkan',
          onClick: () => handleUndoDeleteCourse(target),
        },
      });
    } catch (err) {
      showToast(err?.message || 'Gagal menghapus mata kuliah.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Mata Kuliah</h1>
          <p className="page-subtitle">
            Kelola mata kuliah, semester, absensi, dan beban SKS
            {hasLoaded
              ? ` (${activeStats.count} aktif • ${activeStats.totalSks} SKS).`
              : '.'}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          <PlusIcon size={16} />
          <span>Tambah Mata Kuliah</span>
        </button>
      </header>

      {hasLoaded && allCourses.length > 0 && (
        <section className="card toolbar-card" aria-label="Filter mata kuliah">
          <div className="toolbar-inline" style={{ justifyContent: 'space-between' }}>
            <div className="toolbar-inline">
              {semesterOptions.length > 0 && (
                <div className="form-field" style={{ minWidth: '12rem' }}>
                  <label htmlFor="filter-semester" className="form-label">
                    Semester
                  </label>
                  <select
                    id="filter-semester"
                    className="form-select"
                    value={semesterFilter}
                    onChange={(e) => setSemesterFilter(e.target.value)}
                  >
                    <option value="">Semua semester</option>
                    {semesterOptions.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                />
                Tampilkan mata kuliah diarsipkan
              </label>
            </div>

            {(semesterFilter || showArchived) && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSemesterFilter('');
                  setShowArchived(false);
                }}
              >
                Reset filter
              </button>
            )}
          </div>
        </section>
      )}

      {initialLoading && (
        <CardGridSkeleton count={3} label="Memuat daftar mata kuliah..." />
      )}

      {!initialLoading && error && !hasLoaded && (
        <section className="state-box" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={refetch}>
            Coba lagi
          </button>
        </section>
      )}

      {hasLoaded && allCourses.length === 0 && (
        <EmptyState
          title="Belum ada mata kuliah"
          description="Tambahkan mata kuliah semester ini untuk mengelompokkan jadwal dan tugas."
          actionLabel="Tambah mata kuliah"
          onAction={openAddModal}
        />
      )}

      {hasLoaded && allCourses.length > 0 && filteredCourses.length === 0 && (
        <EmptyState
          title="Tidak ada mata kuliah yang cocok"
          description="Coba ubah filter semester atau aktifkan tampilan mata kuliah diarsipkan."
          actionLabel="Reset Filter"
          onAction={() => {
            setSemesterFilter('');
            setShowArchived(true);
          }}
        />
      )}

      {hasLoaded && filteredCourses.length > 0 && (
        <section className="grid-cards" aria-label="Daftar mata kuliah">
          {filteredCourses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              updatingId={updatingId}
              onEdit={openEditModal}
              onDelete={setDeletingCourse}
              onToggleArchive={handleToggleArchive}
              onAttendance={handleAttendance}
            />
          ))}
        </section>
      )}

      <Modal
        isOpen={modalOpen}
        title={editingCourse ? 'Edit Mata Kuliah' : 'Tambah Mata Kuliah'}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <CourseForm
          key={editingCourse ? `edit-${editingCourse.id}` : 'create-course'}
          initialData={editingCourse}
          submitting={submitting}
          serverError={formError}
          onSubmit={handleFormSubmit}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(resettingCourse)}
        title="Reset Kehadiran"
        message={
          resettingCourse
            ? `Yakin ingin mereset kehadiran "${resettingCourse.nama}"? Semua hitungan hadir dan absen akan kembali ke 0.`
            : ''
        }
        confirmLabel="Reset"
        loadingLabel="Mereset..."
        loading={resettingAttendance}
        onConfirm={handleConfirmResetAttendance}
        onCancel={() => !resettingAttendance && setResettingCourse(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingCourse)}
        title="Hapus Mata Kuliah"
        message={
          deletingCourse
            ? `Yakin ingin menghapus "${deletingCourse.nama}"? Jadwal terkait ikut disembunyikan dan tugasnya sementara menjadi "Tanpa mata kuliah". Kamu masih bisa menekan "Urungkan" sesaat setelah menghapus (dihapus permanen setelah 30 hari).`
            : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeletingCourse(null)}
      />
    </div>
  );
}

export default CoursesPage;
