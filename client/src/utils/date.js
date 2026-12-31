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

// Mengembalikan default deadline tugas baru: besok pukul 23:59 waktu lokal
export function getDefaultTaskDeadline(nowDate = new Date()) {
  const tomorrow = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate() + 1,
    23,
    59,
    0,
    0
  );
  return getLocalNow(tomorrow);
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

// Parse fleksibel untuk Date, 'YYYY-MM-DD HH:MM', 'YYYY-MM-DD', timestamp SQLite UTC, atau ISO
export function parseDateFlexible(input) {
  if (!input) {
    return null;
  }
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input !== 'string') {
    return null;
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // SQLite UTC timestamp: YYYY-MM-DD HH:MM:SS
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)) {
    const normalized = `${trimmed.slice(0, 19).replace(' ', 'T')}Z`;
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Date-only: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number);
    return new Date(year, month - 1, day, 0, 0, 0, 0);
  }

  // Local datetime: YYYY-MM-DD HH:MM
  const localParsed = parseLocalDateTime(trimmed);
  if (localParsed) {
    return localParsed;
  }

  // ISO strings with 'T'
  const isoParsed = new Date(trimmed);
  return Number.isNaN(isoParsed.getTime()) ? null : isoParsed;
}

// Format jam untuk tampilan Indonesia: "09:00" -> "09.00"
export function formatTimeId(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') {
    return timeStr || '-';
  }
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) {
    return timeStr;
  }
  return `${pad2(Number(match[1]))}.${match[2]}`;
}

// Format tanggal ke Bahasa Indonesia: "2 Jan 2027"
export function formatDateId(dateOrStr) {
  const date = parseDateFlexible(dateOrStr);
  if (!date) {
    return dateOrStr || '-';
  }
  const day = date.getDate();
  const monthName = MONTH_SHORT_ID[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${monthName} ${year}`;
}

// Format tanggal dan jam ke Bahasa Indonesia: "2 Jan 2027, 09.00"
export function formatDateTimeId(dateTimeStr) {
  const date = parseDateFlexible(dateTimeStr);
  if (!date) {
    return dateTimeStr || '-';
  }
  const day = date.getDate();
  const monthName = MONTH_SHORT_ID[date.getMonth()];
  const year = date.getFullYear();
  const hour = pad2(date.getHours());
  const minute = pad2(date.getMinutes());
  return `${day} ${monthName} ${year}, ${hour}.${minute}`;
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
  const timePart = `${pad2(target.getHours())}.${pad2(target.getMinutes())}`;

  const startNow = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  );
  const startTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  );
  const dayDiff = Math.round(
    (startTarget.getTime() - startNow.getTime()) / 86400000
  );

  if (dayDiff === 0) {
    if (totalHours === 0) {
      return { text: `${Math.max(1, totalMinutes)} menit lagi`, tone };
    }
    if (totalHours < 6) {
      return { text: `${totalHours} jam lagi`, tone };
    }
    return { text: `Hari ini, ${timePart}`, tone };
  }

  if (dayDiff === 1) {
    return { text: `Besok, ${timePart}`, tone };
  }

  return { text: `${dayDiff} hari lagi`, tone };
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
