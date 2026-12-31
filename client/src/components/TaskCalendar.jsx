import { useMemo, useState } from 'react';
import { DAYS } from '../utils/constants.js';
import {
  buildCalendarDays,
  formatMonthYearId,
  groupTasksByDate,
  toDateKey,
} from '../utils/calendar.js';
import { formatDateId, getDeadlineInfo } from '../utils/date.js';
import TaskCard from './TaskCard.jsx';

export function TaskCalendar({
  tasks,
  updatingTaskId,
  onStatusChange,
  onToggleSubtask,
  onEdit,
  onDelete,
}) {
  const today = new Date();
  const todayKey = toDateKey(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const cells = useMemo(
    () => buildCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const tasksByDate = useMemo(() => groupTasksByDate(tasks), [tasks]);
  const selectedTasks = tasksByDate.get(selectedDateKey) || [];

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToday() {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(
      toDateKey(now.getFullYear(), now.getMonth(), now.getDate())
    );
  }

  return (
    <section aria-label="Kalender deadline tugas" className="calendar-section">
      <div className="card">
        <div className="calendar-header">
          <h2 className="section-title">
            {formatMonthYearId(viewYear, viewMonth)}
          </h2>
          <div className="card-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={goPrevMonth}
              aria-label="Bulan sebelumnya"
            >
              ‹
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={goToday}
            >
              Hari ini
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={goNextMonth}
              aria-label="Bulan berikutnya"
            >
              ›
            </button>
          </div>
        </div>

        <div className="calendar-weekdays" aria-hidden="true">
          {DAYS.map((day) => (
            <div key={day.value} className="calendar-weekday">
              {day.short}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {cells.map((cell) => {
            const dayTasks = tasksByDate.get(cell.dateKey) || [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;

            return (
              <button
                key={cell.dateKey}
                type="button"
                className={`calendar-cell${!cell.isCurrentMonth ? ' muted' : ''}${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}`}
                onClick={() => setSelectedDateKey(cell.dateKey)}
                aria-label={`Tanggal ${formatDateId(cell.dateKey)}, ${dayTasks.length} tugas`}
              >
                <div className="calendar-cell-top">
                  <span className="calendar-day-num">{cell.dayNumber}</span>
                  {dayTasks.length > 0 && (
                    <span className="calendar-count-dot">
                      {dayTasks.length}
                    </span>
                  )}
                </div>
                <div className="calendar-cell-chips">
                  {dayTasks.slice(0, 2).map((task) => {
                    const tone = getDeadlineInfo(
                      task.deadline,
                      task.status
                    ).tone;
                    return (
                      <span
                        key={task.id}
                        className={`calendar-chip tone-${tone}`}
                        title={task.judul}
                      >
                        {task.judul}
                      </span>
                    );
                  })}
                  {dayTasks.length > 2 && (
                    <span className="calendar-more">
                      +{dayTasks.length - 2} lagi
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <section className="calendar-day-detail" aria-live="polite">
        <div className="section-header">
          <h3 className="section-title">
            Tugas pada {formatDateId(selectedDateKey)} ({selectedTasks.length})
          </h3>
        </div>
        {selectedTasks.length === 0 ? (
          <div className="state-box">
            <p>Tidak ada deadline tugas pada tanggal ini.</p>
          </div>
        ) : (
          <div className="task-list">
            {selectedTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                updatingStatus={updatingTaskId === task.id}
                onStatusChange={onStatusChange}
                onToggleSubtask={onToggleSubtask}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

export default TaskCalendar;
