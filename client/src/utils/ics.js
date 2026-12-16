const ICS_DAY_CODES = {
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
  7: 'SU',
};

function pad2(num) {
  return String(num).padStart(2, '0');
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDateTime(date, hhmm) {
  const [hour, minute] = hhmm.split(':').map(Number);
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}${month}${day}T${pad2(hour)}${pad2(minute)}00`;
}

function formatIcsStampUtc(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hour = pad2(date.getUTCHours());
  const minute = pad2(date.getUTCMinutes());
  const second = pad2(date.getUTCSeconds());
  return `${year}${month}${day}T${hour}${minute}${second}Z`;
}

// Menghitung tanggal terdekat untuk hari tertentu (1=Senin..7=Minggu)
function getDateForHariInWeek(baseDate, targetHari) {
  const currentJsDay = baseDate.getDay();
  const currentHari = currentJsDay === 0 ? 7 : currentJsDay;
  const diff = targetHari - currentHari;
  const result = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + diff
  );
  return result;
}

// Menghasilkan isi file kalender RFC 5545 (.ics) untuk jadwal mingguan berulang
export function buildSchedulesIcs(schedules, referenceDate = new Date()) {
  const dtStamp = formatIcsStampUtc(referenceDate);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GawiKuliah//Jadwal Mingguan//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const item of schedules) {
    const byDay = ICS_DAY_CODES[item.hari];
    if (!byDay) continue;

    const eventDate = getDateForHariInWeek(referenceDate, item.hari);
    const dtStart = formatIcsDateTime(eventDate, item.jam_mulai);
    const dtEnd = formatIcsDateTime(eventDate, item.jam_selesai);

    const descParts = [];
    if (item.link_kelas) {
      descParts.push(`Link kelas: ${item.link_kelas}`);
    }

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:gawikuliah-schedule-${item.id}@local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`SUMMARY:${escapeIcsText(item.course_nama)}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`);
    if (item.ruangan) {
      lines.push(`LOCATION:${escapeIcsText(item.ruangan)}`);
    }
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadSchedulesIcs(schedules) {
  const content = buildSchedulesIcs(schedules);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'jadwal-kuliah.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
