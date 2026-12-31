import { useState } from 'react';
import { PRIORITY_LABELS, STATUS_OPTIONS } from '../utils/constants.js';
import { formatDateTimeId } from '../utils/date.js';
import DeadlineBadge from './DeadlineBadge.jsx';

const PRIORITY_BADGE_CLASS = {
  tinggi: 'badge-danger',
  sedang: 'badge-primary',
  rendah: 'badge-neutral',
};

export function TaskKanban({
  tasks,
  updatingTaskId = null,
  onStatusChange,
  onEdit,
  onDelete,
}) {
  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState('');
  const [activeMobileStatus, setActiveMobileStatus] = useState('todo');

  const grouped = new Map(STATUS_OPTIONS.map((opt) => [opt.value, []]));
  tasks.forEach((task) => {
    const bucket = grouped.get(task.status);
    if (bucket) {
      bucket.push(task);
    }
  });

  function handleDrop(event, targetStatus) {
    event.preventDefault();
    const rawId =
      event.dataTransfer?.getData('text/plain') || String(draggingTaskId || '');
    const droppedId = Number(rawId);
    setDraggingTaskId(null);
    setDragOverStatus('');

    if (!droppedId) return;
    const task = tasks.find((t) => t.id === droppedId);
    if (!task || task.status === targetStatus) return;
    onStatusChange(task, targetStatus);
  }

  return (
    <section aria-label="Papan Kanban tugas">
      <div
        className="kanban-mobile-tabs"
        role="tablist"
        aria-label="Filter kolom Kanban"
      >
        {STATUS_OPTIONS.map((col) => {
          const count = (grouped.get(col.value) || []).length;
          const isActive = activeMobileStatus === col.value;
          return (
            <button
              key={col.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`day-tab${isActive ? ' active' : ''}`}
              onClick={() => setActiveMobileStatus(col.value)}
            >
              {col.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="kanban-grid">
      {STATUS_OPTIONS.map((col) => {
        const colTasks = grouped.get(col.value) || [];
        const isOver = dragOverStatus === col.value;
        const isMobileActive = activeMobileStatus === col.value;

        return (
          <div
            key={col.value}
            className={`kanban-column${isOver ? ' drag-over' : ''}${isMobileActive ? ' kanban-col-active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverStatus !== col.value) {
                setDragOverStatus(col.value);
              }
            }}
            onDragLeave={() => {
              if (dragOverStatus === col.value) {
                setDragOverStatus('');
              }
            }}
            onDrop={(e) => handleDrop(e, col.value)}
          >
            <div className="kanban-col-header">
              <h2 className="section-title" style={{ fontSize: '1rem' }}>
                {col.label}
              </h2>
              <span className="badge badge-neutral">{colTasks.length}</span>
            </div>

            {colTasks.length === 0 ? (
              <p className="schedule-empty-col">Kosong</p>
            ) : (
              <div className="simple-list">
                {colTasks.map((task) => {
                  const isBusy = updatingTaskId === task.id;
                  return (
                    <article
                      key={task.id}
                      draggable={!isBusy}
                      onDragStart={(e) => {
                        setDraggingTaskId(task.id);
                        e.dataTransfer?.setData('text/plain', String(task.id));
                      }}
                      onDragEnd={() => {
                        setDraggingTaskId(null);
                        setDragOverStatus('');
                      }}
                      className={`card kanban-card${task.status === 'done' ? ' task-card-done' : ''}`}
                    >
                      <div className="task-card-top">
                        <h3
                          className={`schedule-block-title${task.status === 'done' ? ' task-title-done' : ''}`}
                        >
                          {task.judul}
                        </h3>
                        <span
                          className={`badge ${PRIORITY_BADGE_CLASS[task.prioritas] || 'badge-neutral'}`}
                        >
                          {PRIORITY_LABELS[task.prioritas] || task.prioritas}
                        </span>
                      </div>

                      <div className="task-meta-row">
                        <DeadlineBadge
                          deadline={task.deadline}
                          status={task.status}
                        />
                        <span className="attendance-note">
                          {task.course_nama || 'Tanpa mata kuliah'}
                        </span>
                      </div>

                      <div className="attendance-note">
                        {formatDateTimeId(task.deadline)}
                      </div>

                      <div className="kanban-move-row">
                        {(() => {
                          const currentIndex = STATUS_OPTIONS.findIndex(
                            (s) => s.value === task.status
                          );
                          return STATUS_OPTIONS.map((target, targetIndex) => {
                            if (target.value === task.status) return null;
                            const isBackward = targetIndex < currentIndex;
                            return (
                              <button
                                key={target.value}
                                type="button"
                                className="btn btn-ghost attendance-btn"
                                disabled={isBusy}
                                onClick={() =>
                                  onStatusChange(task, target.value)
                                }
                              >
                                {isBackward
                                  ? `← ${target.label}`
                                  : `${target.label} →`}
                              </button>
                            );
                          });
                        })()}
                      </div>

                      <div className="card-actions" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-secondary attendance-btn"
                          onClick={() => onEdit(task)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger attendance-btn"
                          onClick={() => onDelete(task)}
                        >
                          Hapus
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </section>
  );
}

export default TaskKanban;
