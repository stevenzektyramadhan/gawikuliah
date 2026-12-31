import { ArchiveIcon, EditIcon, TrashIcon } from './Icons.jsx';

export function CourseCard({
  course,
  updatingId = null,
  onEdit,
  onDelete,
  onToggleArchive,
  onAttendance,
}) {
  const hadir = course.hadir_count ?? 0;
  const tidakHadir = course.tidak_hadir_count ?? 0;
  const target = course.target_pertemuan ?? 14;
  const totalRecorded = hadir + tidakHadir;
  const percentage =
    totalRecorded === 0 ? 100 : Math.round((hadir / totalRecorded) * 100);
  const maxAbsen = Math.floor(target * 0.25);
  const sisaJatah = maxAbsen - tidakHadir;
  const isBusy = updatingId === course.id;

  return (
    <article
      className={`card course-card${course.is_archived ? ' course-card-archived' : ''}`}
      style={{ '--course-color': course.warna }}
    >
      <div>
        <div className="course-card-header">
          <h2 className="course-card-title">{course.nama}</h2>
          <div className="card-actions">
            <span className="badge badge-neutral">{course.sks} SKS</span>
            {course.nilai_huruf && (
              <span className="badge badge-success">
                Nilai: {course.nilai_huruf}
              </span>
            )}
            {course.is_archived && (
              <span className="badge badge-warning">Diarsipkan</span>
            )}
          </div>
        </div>
        <p className="course-meta">
          {course.dosen ? `Dosen: ${course.dosen}` : 'Dosen belum diisi'}
          {course.semester ? ` • ${course.semester}` : ''}
        </p>

        <div className="attendance-box">
          <div className="attendance-header">
            <span>
              Kehadiran: <strong>{hadir}</strong> hadir /{' '}
              <strong>{tidakHadir}</strong> absen
            </span>
            <span
              className={`badge ${
                totalRecorded === 0
                  ? 'badge-neutral'
                  : percentage >= 75
                    ? 'badge-success'
                    : 'badge-danger'
              }`}
            >
              {totalRecorded === 0 ? 'Belum tercatat' : `${percentage}%`}
            </span>
          </div>
          {totalRecorded > 0 && (
            <div className="progress-track" aria-hidden="true">
              <div
                className={`progress-fill ${
                  percentage >= 75 ? 'progress-success' : 'progress-danger'
                }`}
                style={{ width: `${percentage}%` }}
              />
            </div>
          )}
          <p className="attendance-note">
            Target {target} pertemuan •{' '}
            {sisaJatah >= 0
              ? `Sisa jatah absen (75%): ${sisaJatah}x`
              : `Melebihi batas absen (${Math.abs(sisaJatah)}x)`}
          </p>
          <div className="attendance-actions">
            <button
              type="button"
              className="btn btn-secondary attendance-btn"
              disabled={isBusy}
              onClick={() => onAttendance(course, 'hadir')}
            >
              + Hadir
            </button>
            <button
              type="button"
              className="btn btn-secondary attendance-btn"
              disabled={isBusy}
              onClick={() => onAttendance(course, 'tidak_hadir')}
            >
              + Absen
            </button>
            {totalRecorded > 0 && (
              <button
                type="button"
                className="btn btn-ghost attendance-btn"
                disabled={isBusy}
                onClick={() => onAttendance(course, 'reset')}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="course-card-footer">
        <span className="badge badge-primary">
          {course.tugas_belum_selesai} tugas belum selesai
        </span>
        <div className="card-actions">
          <button
            type="button"
            className="btn btn-ghost card-icon-btn"
            disabled={isBusy}
            onClick={() => onToggleArchive(course)}
            aria-label={
              course.is_archived
                ? `Aktifkan mata kuliah ${course.nama}`
                : `Arsipkan mata kuliah ${course.nama}`
            }
            title={course.is_archived ? 'Aktifkan kembali' : 'Arsipkan'}
          >
            <ArchiveIcon size={16} />
            <span>{course.is_archived ? 'Aktifkan' : 'Arsipkan'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary card-icon-btn"
            onClick={() => onEdit(course)}
            aria-label={`Edit mata kuliah ${course.nama}`}
          >
            <EditIcon size={15} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className="btn btn-danger card-icon-btn"
            onClick={() => onDelete(course)}
            aria-label={`Hapus mata kuliah ${course.nama}`}
          >
            <TrashIcon size={15} />
            <span>Hapus</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default CourseCard;
