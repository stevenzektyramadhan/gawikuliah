const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

// Mengembalikan waktu lokal saat ini dalam format YYYY-MM-DD HH:MM
export function getLocalNow(date = new Date()) {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hour = pad2(date.getHours());
  const minute = pad2(date.getMinutes());
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

// Pemetaan hari: 1=Senin ... 7=Minggu sesuai DATABASE.md
export function getTodayHari(date = new Date()) {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

export function parseLocalDateTime(dateTimeStr) {
  if (!dateTimeStr || typeof dateTimeStr !== 'string') {
    return null;
  }
  const [datePart, timePart] = dateTimeStr.split(' ');
  if (!datePart || !timePart) {
    return null;
  }
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute)
  ) {
    return null;
  }
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

// Format tanggal ke Bahasa Indonesia: "15 Des 2026, 23:59"
export function formatDateTimeId(dateTimeStr) {
  const date = parseLocalDateTime(dateTimeStr);
  if (!date) {
    return dateTimeStr || '-';
  }
  const day = date.getDate();
  const monthName = MONTH_SHORT_ID[date.getMonth()];
  const year = date.getFullYear();
  const hour = pad2(date.getHours());
  const minute = pad2(date.getMinutes());
  return `${day} ${monthName} ${year}, ${hour}:${minute}`;
}

export function toDateTimeLocalInput(dateTimeStr) {
  if (!dateTimeStr) {
    return '';
  }
  return dateTimeStr.replace(' ', 'T').slice(0, 16);
}

export function fromDateTimeLocalInput(inputValue) {
  if (!inputValue) {
    return '';
  }
  return inputValue.replace('T', ' ').slice(0, 16);
}

function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Menghitung teks sisa waktu dan warna peringatan sesuai PRD F5
export function getDeadlineInfo(deadlineStr, status, nowDate = new Date()) {
  if (status === 'done') {
    return { text: 'Selesai', tone: 'done' };
  }

  const target = parseLocalDateTime(deadlineStr);
  if (!target) {
    return { text: '-', tone: 'normal' };
  }

  const diffMs = target.getTime() - nowDate.getTime();
  if (diffMs < 0) {
    const absMinutes = Math.floor(Math.abs(diffMs) / 60000);
    const absHours = Math.floor(absMinutes / 60);
    const absDays = Math.floor(absHours / 24);

    if (absDays >= 1) {
      return { text: `Terlambat ${absDays} hari`, tone: 'overdue' };
    }
    if (absHours >= 1) {
      return { text: `Terlambat ${absHours} jam`, tone: 'overdue' };
    }
    return {
      text: `Terlambat ${Math.max(1, absMinutes)} menit`,
      tone: 'overdue',
    };
  }

  const tone = diffMs <= 48 * 3600000 ? 'soon' : 'normal';
  const totalMinutes = Math.ceil(diffMs / 60000);
  const totalHours = Math.floor(diffMs / 3600000);
  const totalDays = Math.floor(totalHours / 24);
  const timePart = `${pad2(target.getHours())}:${pad2(target.getMinutes())}`;

  if (isSameCalendarDay(target, nowDate)) {
    if (totalHours === 0) {
      return { text: `${Math.max(1, totalMinutes)} menit lagi`, tone };
    }
    if (totalHours < 6) {
      return { text: `${totalHours} jam lagi`, tone };
    }
    return { text: `Hari ini ${timePart}`, tone };
  }

  if (totalDays >= 1) {
    return { text: `${totalDays} hari lagi`, tone };
  }

  return { text: `${Math.max(1, totalHours)} jam lagi`, tone };
}

export function formatTodayLongId(nowDate = new Date()) {
  const dayName = DAY_NAMES_ID[nowDate.getDay()];
  const day = nowDate.getDate();
  const month = MONTH_SHORT_ID[nowDate.getMonth()];
  const year = nowDate.getFullYear();
  return `${dayName}, ${day} ${month} ${year}`;
}

// Menentukan status kelas hari ini relatif terhadap jam sekarang: 'live' | 'upcoming' | 'done'
export function getScheduleTimeStatus(jamMulai, jamSelesai, nowDate = new Date()) {
  if (!jamMulai || !jamSelesai) return null;
  const currentHHMM = `${pad2(nowDate.getHours())}:${pad2(nowDate.getMinutes())}`;
  if (currentHHMM >= jamMulai && currentHHMM < jamSelesai) {
    return 'live';
  }
  if (currentHHMM < jamMulai) {
    return 'upcoming';
  }
  return 'done';
}
