import { useState } from 'react';
import { PRIORITY_OPTIONS } from '../utils/constants.js';
import {
  formatDateTimeId,
  fromDateTimeLocalInput,
  getDefaultTaskDeadline,
  parseLocalDateTime,
  toDateTimeLocalInput,
} from '../utils/date.js';

export function TaskForm({
  courses,
  initialData = null,
  submitting = false,
  serverError = '',
  onSubmit,
  onCancel,
}) {
  const [judul, setJudul] = useState(initialData?.judul || '');
  const [deskripsi, setDeskripsi] = useState(initialData?.deskripsi || '');
  const [courseId, setCourseId] = useState(
    initialData?.course_id ? String(initialData.course_id) : ''
  );
  const [deadlineInput, setDeadlineInput] = useState(() =>
    initialData?.deadline
      ? toDateTimeLocalInput(initialData.deadline)
      : toDateTimeLocalInput(getDefaultTaskDeadline())
  );
  const [prioritas, setPrioritas] = useState(
    initialData?.prioritas || 'sedang'
  );
  const [subtasks, setSubtasks] = useState(() =>
    Array.isArray(initialData?.subtasks)
      ? initialData.subtasks.map((s) => ({
          judul: s.judul,
          is_done: Boolean(s.is_done),
        }))
      : []
  );
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [touched, setTouched] = useState({});

  const errors = {};
  const trimmedJudul = judul.trim();
  if (!trimmedJudul) {
    errors.judul = 'Judul tugas wajib diisi.';
  } else if (trimmedJudul.length > 150) {
    errors.judul = 'Judul tugas maksimal 150 karakter.';
  }

  const formattedDeadline = fromDateTimeLocalInput(deadlineInput);
  if (!formattedDeadline) {
    errors.deadline = 'Deadline wajib diisi.';
  }

  const parsedDeadline = formattedDeadline
    ? parseLocalDateTime(formattedDeadline)
    : null;
  const isPastDeadline = Boolean(
    parsedDeadline && parsedDeadline.getTime() < Date.now()
  );

  if (deskripsi.trim().length > 2000) {
    errors.deskripsi = 'Deskripsi maksimal 2000 karakter.';
  }

  const isValid = Object.keys(errors).length === 0;

  function handleAddSubtask() {
    const clean = subtaskDraft.trim();
    if (!clean || subtasks.length >= 20) return;
    setSubtasks((prev) => [
      ...prev,
      { judul: clean.slice(0, 150), is_done: false },
    ]);
    setSubtaskDraft('');
  }

  function handleRemoveSubtask(index) {
    setSubtasks((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleToggleDraftSubtask(index) {
    setSubtasks((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, is_done: !item.is_done } : item
      )
    );
  }

  function handleSubmit(event) {
    event.preventDefault();
    setTouched({ judul: true, deadline: true, deskripsi: true });
    if (!isValid || submitting) {
      return;
    }

    onSubmit({
      judul: trimmedJudul,
      deskripsi: deskripsi.trim() || null,
      course_id: courseId ? Number(courseId) : null,
      deadline: formattedDeadline,
      prioritas,
      subtasks,
    });
  }

  return (
    <form className="modal-form" onSubmit={handleSubmit} noValidate>
      <div className="modal-body form">
      {serverError && (
        <div className="form-banner-error" role="alert">
          {serverError}
        </div>
      )}

      <div className="form-field">
        <label htmlFor="task-judul" className="form-label">
          Judul Tugas
        </label>
        <input
          id="task-judul"
          type="text"
          className={`form-input${touched.judul && errors.judul ? ' form-input-error' : ''}`}
          value={judul}
          onChange={(e) => setJudul(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, judul: true }))}
          placeholder="Contoh: Laporan Praktikum Modul 3"
          maxLength={150}
          required
        />
        {touched.judul && errors.judul && (
          <p className="field-error">{errors.judul}</p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="task-deskripsi" className="form-label">
          Deskripsi (opsional)
        </label>
        <textarea
          id="task-deskripsi"
          className={`form-textarea${touched.deskripsi && errors.deskripsi ? ' form-input-error' : ''}`}
          value={deskripsi}
          onChange={(e) => setDeskripsi(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, deskripsi: true }))}
          placeholder="Catatan tambahan atau link referensi..."
          maxLength={2000}
        />
        {touched.deskripsi && errors.deskripsi && (
          <p className="field-error">{errors.deskripsi}</p>
        )}
      </div>

      <div className="form-row form-row-2">
        <div className="form-field">
          <label htmlFor="task-course" className="form-label">
            Mata Kuliah (opsional)
          </label>
          <select
            id="task-course"
            className="form-select"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <option value="">Tanpa mata kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="task-prioritas" className="form-label">
            Prioritas
          </label>
          <select
            id="task-prioritas"
            className="form-select"
            value={prioritas}
            onChange={(e) => setPrioritas(e.target.value)}
          >
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="task-deadline" className="form-label">
          Deadline (Tanggal & Jam)
        </label>
        <input
          id="task-deadline"
          type="datetime-local"
          className={`form-input${touched.deadline && errors.deadline ? ' form-input-error' : ''}`}
          value={deadlineInput}
          onChange={(e) => setDeadlineInput(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, deadline: true }))}
          required
        />
        {touched.deadline && errors.deadline && (
          <p className="field-error">{errors.deadline}</p>
        )}
        {!errors.deadline && formattedDeadline && (
          <p className="field-hint">
            Format tampilan: {formatDateTimeId(formattedDeadline)}
          </p>
        )}
        {!errors.deadline && isPastDeadline && (
          <p className="field-warning" role="status">
            Deadline ini sudah lewat. Tugas akan langsung tercatat terlambat.
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="task-subtask-input" className="form-label">
          Sub-tugas / Checklist ({subtasks.length}/20)
        </label>
        <div className="subtask-add-row">
          <input
            id="task-subtask-input"
            type="text"
            className="form-input"
            value={subtaskDraft}
            onChange={(e) => setSubtaskDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSubtask();
              }
            }}
            placeholder="Tambah langkah kerja..."
            maxLength={150}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleAddSubtask}
            disabled={!subtaskDraft.trim() || subtasks.length >= 20}
          >
            Tambah
          </button>
        </div>

        {subtasks.length > 0 && (
          <ul className="subtask-form-list">
            {subtasks.map((sub, index) => (
              <li key={`${index}-${sub.judul}`} className="subtask-form-item">
                <label className="checkbox-label" style={{ flex: 1, minHeight: '2rem' }}>
                  <input
                    type="checkbox"
                    checked={sub.is_done}
                    onChange={() => handleToggleDraftSubtask(index)}
                  />
                  <span className={sub.is_done ? 'task-title-done' : ''}>
                    {sub.judul}
                  </span>
                </label>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => handleRemoveSubtask(index)}
                  aria-label={`Hapus sub-tugas ${sub.judul}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>

      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Batal
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!isValid || submitting}
        >
          {submitting
            ? 'Menyimpan...'
            : initialData
              ? 'Simpan Perubahan'
              : 'Tambah Tugas'}
        </button>
      </div>
    </form>
  );
}

export default TaskForm;
