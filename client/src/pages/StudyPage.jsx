import { useCallback, useEffect, useState } from 'react';
import { getCoursesApi } from '../api/courses.js';
import { getTasksApi } from '../api/tasks.js';
import {
  createPomodoroSessionApi,
  createStudyNoteApi,
  deleteStudyNoteApi,
  getPomodoroSessionsApi,
  getStudyNotesApi,
  restoreStudyNoteApi,
  updateStudyNoteApi,
} from '../api/study.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { formatDateTimeId } from '../utils/date.js';
import { useToast } from '../components/Toast.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { EditIcon, PlusIcon, TrashIcon } from '../components/Icons.jsx';
import Modal from '../components/Modal.jsx';
import { ListSkeleton } from '../components/Skeleton.jsx';

const POMODORO_MODES = [
  { id: 'focus', label: 'Fokus (25 mnt)', minutes: 25, dbMode: 'focus' },
  { id: 'short_break', label: 'Istirahat (5 mnt)', minutes: 5, dbMode: 'break' },
  { id: 'long_break', label: 'Istirahat Panjang (15 mnt)', minutes: 15, dbMode: 'break' },
];

function playBeepSound() {
  try {
    const AudioCtx =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Abaikan jika browser memblokir audio otomatis
  }
}

function formatTimerSeconds(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StudyPage() {
  const { showToast } = useToast();

  const [courses, setCourses] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Pomodoro state
  const [modeId, setModeId] = useState('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [pomoCourseId, setPomoCourseId] = useState('');
  const [pomoTaskId, setPomoTaskId] = useState('');
  const [pomoStats, setPomoStats] = useState({
    total_focus_sessions: 0,
    total_focus_minutes: 0,
    today_focus_minutes: 0,
  });
  const [recentSessions, setRecentSessions] = useState([]);

  // Notes state
  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notesHasLoaded, setNotesHasLoaded] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [noteCourseFilter, setNoteCourseFilter] = useState('');
  const [noteSearch, setNoteSearch] = useState('');
  const debouncedSearch = useDebounce(noteSearch, 300);

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [noteJudul, setNoteJudul] = useState('');
  const [noteIsi, setNoteIsi] = useState('');
  const [noteCourseId, setNoteCourseId] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [deletingNote, setDeletingNote] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const activeMode =
    POMODORO_MODES.find((m) => m.id === modeId) || POMODORO_MODES[0];

  const loadPomodoro = useCallback(async () => {
    try {
      const res = await getPomodoroSessionsApi();
      setPomoStats(
        res.stats || {
          total_focus_sessions: 0,
          total_focus_minutes: 0,
          today_focus_minutes: 0,
        }
      );
      setRecentSessions(res.sessions || []);
    } catch {
      // Abaikan error sekunder saat memuat riwayat pomodoro
    }
  }, []);

  const loadNotes = useCallback(async () => {
    setNotesLoading(true);
    setNotesError('');
    try {
      const params = {};
      if (noteCourseFilter) params.course_id = noteCourseFilter;
      if (debouncedSearch.trim()) params.q = debouncedSearch.trim();
      const res = await getStudyNotesApi(params);
      setNotes(res.notes || []);
      setNotesHasLoaded(true);
    } catch (err) {
      setNotesError(err?.message || 'Gagal memuat catatan belajar.');
    } finally {
      setNotesLoading(false);
    }
  }, [noteCourseFilter, debouncedSearch]);

  useEffect(() => {
    Promise.all([
      getCoursesApi({ archived: 'false' }),
      getTasksApi({ status: 'todo' }),
      getTasksApi({ status: 'doing' }),
    ])
      .then(([cRes, todoRes, doingRes]) => {
        setCourses(cRes.courses || []);
        setTasks([...(todoRes.tasks || []), ...(doingRes.tasks || [])]);
      })
      .catch(() => {});
    loadPomodoro();
  }, [loadPomodoro]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const completePomodoroSession = useCallback(
    async (modeConfig) => {
      playBeepSound();
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification('Pomodoro Selesai', {
          body: `${modeConfig.label} selesai!`,
        });
      }

      try {
        await createPomodoroSessionApi({
          durasi_menit: modeConfig.minutes,
          mode: modeConfig.dbMode,
          course_id: pomoCourseId ? Number(pomoCourseId) : null,
          task_id: pomoTaskId ? Number(pomoTaskId) : null,
        });
        showToast(`${modeConfig.label} selesai dan dicatat.`);
        await loadPomodoro();
      } catch (err) {
        showToast(err?.message || 'Gagal mencatat sesi fokus.', 'error');
      }
    },
    [pomoCourseId, pomoTaskId, loadPomodoro, showToast]
  );

  useEffect(() => {
    if (!running) return undefined;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          completePomodoroSession(activeMode);
          return activeMode.minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [running, activeMode, completePomodoroSession]);

  function handleSelectMode(nextMode) {
    setRunning(false);
    setModeId(nextMode.id);
    setSecondsLeft(nextMode.minutes * 60);
  }

  function handleResetTimer() {
    setRunning(false);
    setSecondsLeft(activeMode.minutes * 60);
  }

  function openNewNote() {
    setEditingNote(null);
    setNoteJudul('');
    setNoteIsi('');
    setNoteCourseId('');
    setNoteModalOpen(true);
  }

  function openEditNote(note) {
    setEditingNote(note);
    setNoteJudul(note.judul);
    setNoteIsi(note.isi);
    setNoteCourseId(note.course_id ? String(note.course_id) : '');
    setNoteModalOpen(true);
  }

  async function handleSaveNote(event) {
    event.preventDefault();
    if (!noteJudul.trim() || !noteIsi.trim() || savingNote) return;

    setSavingNote(true);
    try {
      const payload = {
        judul: noteJudul.trim(),
        isi: noteIsi.trim(),
        course_id: noteCourseId ? Number(noteCourseId) : null,
      };
      if (editingNote) {
        await updateStudyNoteApi(editingNote.id, payload);
        showToast('Catatan belajar diperbarui.');
      } else {
        await createStudyNoteApi(payload);
        showToast('Catatan belajar ditambahkan.');
      }
      setNoteModalOpen(false);
      await loadNotes();
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan catatan.', 'error');
    } finally {
      setSavingNote(false);
    }
  }

  async function handleUndoDeleteNote(note) {
    try {
      await restoreStudyNoteApi(note.id);
      await loadNotes();
      showToast(`Catatan "${note.judul}" dikembalikan.`);
    } catch (err) {
      showToast(
        err?.message || `Gagal mengembalikan catatan "${note.judul}".`,
        'error'
      );
    }
  }

  async function handleDeleteNote() {
    if (!deletingNote) return;
    const target = deletingNote;
    setDeleting(true);
    try {
      await deleteStudyNoteApi(target.id);
      setDeletingNote(null);
      await loadNotes();
      showToast(`Catatan "${target.judul}" dihapus.`, 'success', {
        action: {
          label: 'Urungkan',
          onClick: () => handleUndoDeleteNote(target),
        },
      });
    } catch (err) {
      showToast(err?.message || 'Gagal menghapus catatan.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Fokus & Catatan Belajar</h1>
          <p className="page-subtitle">
            Gunakan Pomodoro timer dan simpan ringkasan materi per mata kuliah.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNewNote}>
          <PlusIcon size={16} />
          <span>Tambah Catatan</span>
        </button>
      </header>

      <div className="profile-grid">
        <section className="card" aria-labelledby="pomodoro-heading">
          <h2 id="pomodoro-heading" className="section-title">
            Pomodoro Timer
          </h2>

          <div className="status-pills" style={{ marginTop: 'var(--space-3)' }}>
            {POMODORO_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`status-pill${modeId === m.id ? ' active' : ''}`}
                onClick={() => handleSelectMode(m)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="pomodoro-ring-wrap" aria-live="polite">
            {(() => {
              const totalSeconds = activeMode.minutes * 60;
              const radius = 68;
              const circumference = 2 * Math.PI * radius;
              const ratio =
                totalSeconds > 0
                  ? Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds))
                  : 0;
              const dashOffset = circumference * (1 - ratio);
              return (
                <svg
                  className="pomodoro-ring-svg"
                  viewBox="0 0 160 160"
                  aria-hidden="true"
                >
                  <circle
                    className="pomodoro-ring-bg"
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="var(--color-border)"
                    strokeWidth="8"
                  />
                  <circle
                    className={`pomodoro-ring-progress${activeMode.dbMode === 'break' ? ' is-break' : ''}`}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={
                      activeMode.dbMode === 'break'
                        ? 'var(--color-success)'
                        : 'var(--color-primary)'
                    }
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
              );
            })()}
            <div className="pomodoro-display">
              {formatTimerSeconds(secondsLeft)}
            </div>
          </div>

          <div className="form" style={{ marginBottom: 'var(--space-4)' }}>
            <div className="form-row form-row-2">
              <div className="form-field">
                <label htmlFor="pomo-course" className="form-label">
                  Mata Kuliah (opsional)
                </label>
                <select
                  id="pomo-course"
                  className="form-select"
                  value={pomoCourseId}
                  onChange={(e) => setPomoCourseId(e.target.value)}
                >
                  <option value="">Umum</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="pomo-task" className="form-label">
                  Tugas Terkait (opsional)
                </label>
                <select
                  id="pomo-task"
                  className="form-select"
                  value={pomoTaskId}
                  onChange={(e) => setPomoTaskId(e.target.value)}
                >
                  <option value="">Tidak ada</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.judul}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="card-actions" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setRunning((prev) => !prev)}
            >
              {running ? 'Jeda' : 'Mulai'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleResetTimer}
            >
              Reset
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setRunning(false);
                completePomodoroSession(activeMode);
                setSecondsLeft(activeMode.minutes * 60);
              }}
            >
              Catat Selesai
            </button>
          </div>

          <div className="attendance-box" style={{ marginTop: 'var(--space-4)' }}>
            <div className="attendance-header">
              <span>Hari ini: <strong>{pomoStats.today_focus_minutes} menit</strong></span>
              <span>Total: <strong>{pomoStats.total_focus_sessions} sesi ({pomoStats.total_focus_minutes} mnt)</strong></span>
            </div>
            {recentSessions.length > 0 && (
              <ul className="subtask-card-list">
                {recentSessions.slice(0, 3).map((s) => (
                  <li key={s.id} className="attendance-note">
                    • {s.mode === 'focus' ? 'Fokus' : 'Istirahat'} {s.durasi_menit} mnt
                    {s.course_nama ? ` — ${s.course_nama}` : ''}
                    {s.task_judul ? ` (${s.task_judul})` : ''}
                    {s.completed_at ? ` • ${formatDateTimeId(s.completed_at)}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="card" aria-labelledby="notes-heading">
          <h2 id="notes-heading" className="section-title">
            Catatan Belajar
          </h2>

          <div className="form-row form-row-2" style={{ margin: 'var(--space-3) 0' }}>
            <div className="form-field">
              <label htmlFor="note-search" className="sr-only">
                Cari catatan
              </label>
              <input
                id="note-search"
                type="search"
                className="form-input"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Cari catatan..."
              />
            </div>
            <div className="form-field">
              <label htmlFor="note-course-filter" className="sr-only">
                Filter mata kuliah
              </label>
              <select
                id="note-course-filter"
                className="form-select"
                value={noteCourseFilter}
                onChange={(e) => setNoteCourseFilter(e.target.value)}
              >
                <option value="">Semua mata kuliah</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {notesLoading && !notesHasLoaded && (
            <ListSkeleton count={2} label="Memuat catatan belajar..." />
          )}

          {!notesLoading && notesError && !notesHasLoaded && (
            <div className="state-box" role="alert">
              <p>{notesError}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={loadNotes}
              >
                Coba lagi
              </button>
            </div>
          )}

          {notesHasLoaded && notes.length === 0 && (
            <EmptyState
              title="Belum ada catatan belajar"
              description="Catat ringkasan materi kuliah atau poin penting persiapan ujian."
              actionLabel="Tambah catatan"
              onAction={openNewNote}
            />
          )}

          {notesHasLoaded && notes.length > 0 && (
            <div className="simple-list">
              {notes.map((note) => (
                <article key={note.id} className="simple-list-item">
                  <div className="task-card-top">
                    <h3 className="schedule-block-title" style={{ fontSize: '1rem' }}>
                      {note.judul}
                    </h3>
                    {note.course_nama && (
                      <span className="course-chip">
                        <span
                          className="course-dot"
                          style={{
                            backgroundColor:
                              note.course_warna || 'var(--color-primary)',
                          }}
                          aria-hidden="true"
                        />
                        {note.course_nama}
                      </span>
                    )}
                  </div>
                  <p className="task-desc">{note.isi}</p>
                  {(note.updated_at || note.created_at) && (
                    <p className="attendance-note">
                      Diperbarui: {formatDateTimeId(note.updated_at || note.created_at)}
                    </p>
                  )}
                  <div className="card-actions" style={{ justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-secondary card-icon-btn"
                      onClick={() => openEditNote(note)}
                    >
                      <EditIcon size={15} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger card-icon-btn"
                      onClick={() => setDeletingNote(note)}
                    >
                      <TrashIcon size={15} />
                      <span>Hapus</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={noteModalOpen}
        title={editingNote ? 'Edit Catatan Belajar' : 'Tambah Catatan Belajar'}
        onClose={() => !savingNote && setNoteModalOpen(false)}
      >
        <form className="modal-form" onSubmit={handleSaveNote}>
          <div className="modal-body form">
          <div className="form-field">
            <label htmlFor="note-form-judul" className="form-label">
              Judul Catatan
            </label>
            <input
              id="note-form-judul"
              type="text"
              className="form-input"
              value={noteJudul}
              onChange={(e) => setNoteJudul(e.target.value)}
              placeholder="Contoh: Rangkuman Normalisasi Basis Data"
              maxLength={150}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="note-form-course" className="form-label">
              Mata Kuliah (opsional)
            </label>
            <select
              id="note-form-course"
              className="form-select"
              value={noteCourseId}
              onChange={(e) => setNoteCourseId(e.target.value)}
            >
              <option value="">Umum</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="note-form-isi" className="form-label">
              Isi Catatan
            </label>
            <textarea
              id="note-form-isi"
              className="form-textarea"
              style={{ minHeight: '9rem' }}
              value={noteIsi}
              onChange={(e) => setNoteIsi(e.target.value)}
              placeholder="Tulis poin penting, rumus, atau ringkasan materi..."
              maxLength={10000}
              required
            />
          </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setNoteModalOpen(false)}
              disabled={savingNote}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!noteJudul.trim() || !noteIsi.trim() || savingNote}
            >
              {savingNote ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingNote)}
        title="Hapus Catatan Belajar"
        message={
          deletingNote
            ? `Yakin ingin menghapus catatan "${deletingNote.judul}"? Kamu masih bisa menekan "Urungkan" sesaat setelah menghapus (dihapus permanen setelah 30 hari).`
            : ''
        }
        loading={deleting}
        onConfirm={handleDeleteNote}
        onCancel={() => !deleting && setDeletingNote(null)}
      />
    </div>
  );
}

export default StudyPage;
