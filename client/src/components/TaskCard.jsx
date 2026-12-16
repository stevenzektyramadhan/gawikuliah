import DeadlineBadge from './DeadlineBadge.jsx';
import { EditIcon, TrashIcon } from './Icons.jsx';
import { PRIORITY_LABELS, STATUS_OPTIONS } from '../utils/constants.js';
import { formatDateTimeId } from '../utils/date.js';

const PRIORITY_BADGE_CLASS = {
  tinggi: 'badge-danger',
  sedang: 'badge-primary',
  rendah: 'badge-neutral',
};

export function TaskCard({
  task,
  updatingStatus = false,
  onStatusChange,
  onToggleSubtask,
  onEdit,
  onDelete,
}) {
  const isDone = task.status === 'done';
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const doneSubCount = subtasks.filter((s) => s.is_done).length;
  const subPercent =
    subtasks.length > 0 ? Math.round((doneSubCount / subtasks.length) * 100) : 0;

  return (
    <article className={`card task-card${isDone ? ' task-card-done' : ''}`}>
      <div className="task-card-top">
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 className={`task-title${isDone ? ' task-title-done' : ''}`}>
            {task.judul}
          </h2>
        </div>
        <div className="card-actions">
          <DeadlineBadge deadline={task.deadline} status={task.status} />
          <span
            className={`badge ${PRIORITY_BADGE_CLASS[task.prioritas] || 'badge-neutral'}`}
          >
            {PRIORITY_LABELS[task.prioritas] || task.prioritas}
          </span>
        </div>
      </div>

      {task.deskripsi && <p className="task-desc">{task.deskripsi}</p>}

      {subtasks.length > 0 && (
        <div className="subtask-card-box">
          <div className="subtask-card-header">
            <span>
              Checklist ({doneSubCount}/{subtasks.length})
            </span>
            <span>{subPercent}%</span>
          </div>
          <div
            className="progress-track"
            style={{ marginBottom: 'var(--space-2)' }}
            aria-hidden="true"
          >
            <div
              className="progress-fill progress-success"
              style={{ width: `${subPercent}%` }}
            />
          </div>
          <ul className="subtask-card-list">
            {subtasks.map((sub) => (
              <li key={sub.id} className="subtask-card-item">
                <label className="checkbox-label" style={{ minHeight: '2rem' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(sub.is_done)}
                    disabled={updatingStatus || !onToggleSubtask}
                    onChange={() => onToggleSubtask?.(task, sub)}
                  />
                  <span className={sub.is_done ? 'task-title-done' : ''}>
                    {sub.judul}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="task-meta-row">
        <span className="course-chip">
          <span
            className="course-dot"
            style={{
              backgroundColor: task.course_warna || 'var(--color-text-secondary)',
            }}
            aria-hidden="true"
          />
          {task.course_nama || 'Tanpa mata kuliah'}
        </span>
        <span style={{ color: 'var(--color-text-secondary)' }}>•</span>
        <span style={{ color: 'var(--color-text-secondary)' }}>
          Deadline: {formatDateTimeId(task.deadline)}
        </span>
      </div>

      <div className="task-footer">
        <div
          className="status-pills"
          role="group"
          aria-label={`Status tugas ${task.judul}`}
        >
          {STATUS_OPTIONS.map((opt) => {
            const active = task.status === opt.value;
            const activeClass = active
              ? opt.value === 'done'
                ? ' active active-done'
                : ' active'
              : '';
            return (
              <button
                key={opt.value}
                type="button"
                className={`status-pill${activeClass}`}
                disabled={updatingStatus || active}
                onClick={() => onStatusChange(task, opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="card-actions">
          <button
            type="button"
            className="btn btn-secondary card-icon-btn"
            onClick={() => onEdit(task)}
            aria-label={`Edit tugas ${task.judul}`}
          >
            <EditIcon size={15} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className="btn btn-danger card-icon-btn"
            onClick={() => onDelete(task)}
            aria-label={`Hapus tugas ${task.judul}`}
          >
            <TrashIcon size={15} />
            <span>Hapus</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default TaskCard;
