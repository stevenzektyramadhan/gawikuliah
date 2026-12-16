const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

export function formatMonthYearId(year, monthIndex) {
  return `${MONTH_NAMES_ID[monthIndex]} ${year}`;
}

export function toDateKey(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

// Membangun grid kalender bulanan dimulai dari Senin (42 sel = 6 minggu)
export function buildCalendarDays(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const firstJsDay = firstDay.getDay(); // 0=Minggu .. 6=Sabtu
  const offsetFromMonday = firstJsDay === 0 ? 6 : firstJsDay - 1;
  const startDate = new Date(year, monthIndex, 1 - offsetFromMonday);

  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + i
    );
    const cellYear = cellDate.getFullYear();
    const cellMonth = cellDate.getMonth();
    const cellDay = cellDate.getDate();

    cells.push({
      dateKey: toDateKey(cellYear, cellMonth, cellDay),
      dayNumber: cellDay,
      isCurrentMonth: cellYear === year && cellMonth === monthIndex,
    });
  }

  return cells;
}

export function groupTasksByDate(tasks) {
  const map = new Map();
  for (const task of tasks) {
    if (!task.deadline) continue;
    const dateKey = task.deadline.slice(0, 10);
    const list = map.get(dateKey) || [];
    list.push(task);
    map.set(dateKey, list);
  }
  return map;
}
