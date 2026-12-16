import { getDeadlineInfo, parseLocalDateTime } from './date.js';

const NOTIF_ENABLED_KEY = 'planner_kuliah_notif_enabled';
const NOTIF_SENT_KEY = 'planner_kuliah_notif_sent';

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationEnabled() {
  try {
    return localStorage.getItem(NOTIF_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setNotificationEnabled(enabled) {
  try {
    localStorage.setItem(NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Abaikan jika storage dibatasi
  }
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    setNotificationEnabled(true);
  }
  return permission;
}

function getSentMap() {
  try {
    const raw = localStorage.getItem(NOTIF_SENT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSentMap(map) {
  try {
    localStorage.setItem(NOTIF_SENT_KEY, JSON.stringify(map));
  } catch {
    // Abaikan kegagalan storage
  }
}

// Memeriksa tugas yang deadline-nya <= 24 jam dan mengirim notifikasi browser sekali per periode
export function notifyUpcomingDeadlines(tasks, nowDate = new Date()) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return 0;
  }
  if (!getNotificationEnabled() || !Array.isArray(tasks)) {
    return 0;
  }

  const sentMap = getSentMap();
  const todayBucket = nowDate.toISOString().slice(0, 10);
  let sentCount = 0;

  for (const task of tasks) {
    if (task.status === 'done') continue;
    const deadline = parseLocalDateTime(task.deadline);
    if (!deadline) continue;

    const diffMs = deadline.getTime() - nowDate.getTime();
    // Ingatkan untuk tugas yang belum lewat dan jatuh tempo dalam 24 jam ke depan
    if (diffMs > 0 && diffMs <= 24 * 3600000) {
      const dedupeKey = `${task.id}:${task.deadline}:${todayBucket}`;
      if (sentMap[dedupeKey]) continue;

      const info = getDeadlineInfo(task.deadline, task.status, nowDate);
      new Notification(`Pengingat Deadline: ${task.judul}`, {
        body: `${task.course_nama || 'Tanpa mata kuliah'} • ${info.text}`,
      });
      sentMap[dedupeKey] = true;
      sentCount += 1;
    }
  }

  if (sentCount > 0) {
    saveSentMap(sentMap);
  }
  return sentCount;
}
