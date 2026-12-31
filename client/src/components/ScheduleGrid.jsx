import { useState } from 'react';
import { DAYS } from '../utils/constants.js';
import { formatTimeId, getScheduleTimeStatus, getTodayHari } from '../utils/date.js';
import { EditIcon, TrashIcon } from './Icons.jsx';

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

function ScheduleBlock({ item, isToday = false, onEdit, onDelete }) {
  const statusKey = isToday
    ? getScheduleTimeStatus(item.jam_mulai, item.jam_selesai)
    : null;

  return (
    <article
      className={`schedule-block${statusKey === 'live' ? ' schedule-block-live' : ''}`}
      style={{ '--course-color': item.warna }}
    >
      <div className="schedule-block-body">
        <div className="schedule-block-top">
          <h3 className="schedule-block-title">{item.course_nama}</h3>
          {statusKey === 'live' && (
            <span className="badge badge-live">Berlangsung</span>
          )}
        </div>
        <div className="schedule-block-time">
          {formatTimeId(item.jam_mulai)} – {formatTimeId(item.jam_selesai)}
        </div>
        {item.ruangan && (
          <div className="schedule-block-room">Ruangan: {item.ruangan}</div>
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
      </div>
      <div className="schedule-block-actions">
        <button
          type="button"
          className="btn btn-secondary schedule-action-btn"
          onClick={() => onEdit(item)}
          aria-label={`Edit jadwal ${item.course_nama}`}
        >
          <EditIcon size={14} />
          <span>Edit</span>
        </button>
        <button
          type="button"
          className="btn btn-danger schedule-action-btn"
          onClick={() => onDelete(item)}
          aria-label={`Hapus jadwal ${item.course_nama}`}
        >
          <TrashIcon size={14} />
          <span>Hapus</span>
        </button>
      </div>
    </article>
  );
}

export function ScheduleGrid({ schedules, onEdit, onDelete }) {
  const todayHari = getTodayHari();
  const [selectedDay, setSelectedDay] = useState(todayHari);

  const groupedByDay = new Map();
  DAYS.forEach((day) => groupedByDay.set(day.value, []));
  schedules.forEach((item) => {
    const list = groupedByDay.get(item.hari);
    if (list) {
      list.push(item);
    }
  });

  const mobileDayItems = groupedByDay.get(selectedDay) || [];
  const selectedDayInfo = DAYS.find((d) => d.value === selectedDay);

  return (
    <section aria-label="Jadwal kuliah mingguan">
      {/* Tampilan ponsel: tab pilihan hari */}
      <div className="schedule-tabs" role="tablist" aria-label="Pilih hari">
        {DAYS.map((day) => {
          const isToday = day.value === todayHari;
          const isActive = day.value === selectedDay;
          return (
            <button
              key={day.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`day-tab${isToday ? ' today' : ''}${isActive ? ' active' : ''}`}
              onClick={() => setSelectedDay(day.value)}
            >
              {day.short}
              {isToday ? ' •' : ''}
            </button>
          );
        })}
      </div>

      <div className="schedule-mobile-view">
        <div className="section-header">
          <h2 className="section-title">{selectedDayInfo?.label}</h2>
          {selectedDay === todayHari && (
            <span className="badge badge-primary">Hari ini</span>
          )}
        </div>
        {mobileDayItems.length === 0 ? (
          <div className="state-box">
            <p>Tidak ada jadwal kuliah pada hari {selectedDayInfo?.label}.</p>
          </div>
        ) : (
          <div className="schedule-day-list">
            {mobileDayItems.map((item) => (
              <ScheduleBlock
                key={item.id}
                item={item}
                isToday={selectedDay === todayHari}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </div>

      {/* Tampilan desktop: grid 7 kolom Senin-Minggu */}
      <div className="schedule-desktop-wrap">
        <div className="schedule-desktop-grid">
          {DAYS.map((day) => {
            const isToday = day.value === todayHari;
            const items = groupedByDay.get(day.value) || [];
            return (
              <div
                key={day.value}
                className={`schedule-col${isToday ? ' today' : ''}`}
              >
                <div className="schedule-col-header">
                  <span>{day.label}</span>
                  {isToday && (
                    <span className="badge badge-primary">Hari ini</span>
                  )}
                </div>
                {items.length === 0 ? (
                  <p className="schedule-empty-col">Kosong</p>
                ) : (
                  items.map((item) => (
                    <ScheduleBlock
                      key={item.id}
                      item={item}
                      isToday={isToday}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default ScheduleGrid;
