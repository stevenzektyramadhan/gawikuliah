import { db } from '../db/client.js';
import { env } from '../config/env.js';
import { isBrevoConfigured, sendDeadlineReminderEmail } from './email.js';
import { purgeExpiredSoftDeletedRecords } from './cleanup.js';

function pad2(num) {
  return String(num).padStart(2, '0');
}

export function formatLocalLikeDateTime(date) {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hour = pad2(date.getHours());
  const minute = pad2(date.getMinutes());
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

export function addHoursToDateTimeStr(dateTimeStr, hours) {
  const [datePart, timePart] = dateTimeStr.split(' ');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const date = new Date(y, m - 1, d, hh, mm, 0, 0);
  date.setTime(date.getTime() + hours * 3600000);
  return formatLocalLikeDateTime(date);
}

function getTasksPageUrl() {
  const firstOrigin = String(env.clientOrigin || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');
  return `${firstOrigin}/tasks`;
}

export async function runScheduledDeadlineReminders(nowDate = new Date()) {
  if (!isBrevoConfigured()) {
    return { skipped: true, reason: 'brevo_not_configured', sentUsers: 0 };
  }

  const nowStr = formatLocalLikeDateTime(nowDate);
  const untilStr = addHoursToDateTimeStr(nowStr, 24);

  const usersRes = await db.execute({
    sql: 'SELECT id, nama, email FROM users WHERE email_reminders = 1',
    args: [],
  });

  let sentUsers = 0;

  for (const user of usersRes.rows) {
    const tasksRes = await db.execute({
      sql: `SELECT t.id, t.judul, t.deadline, c.nama AS course_nama
            FROM tasks t
            LEFT JOIN courses c ON c.id = t.course_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
            WHERE t.user_id = ?
              AND t.deleted_at IS NULL
              AND t.status != 'done'
              AND t.reminder_sent_at IS NULL
              AND t.deadline >= ?
              AND t.deadline <= ?
            ORDER BY t.deadline ASC`,
      args: [user.id, nowStr, untilStr],
    });

    if (tasksRes.rows.length === 0) continue;

    const tasks = tasksRes.rows.map((row) => ({
      id: Number(row.id),
      judul: row.judul,
      deadline: row.deadline,
      course_nama: row.course_nama ?? null,
    }));

    try {
      await sendDeadlineReminderEmail({
        toEmail: user.email,
        toName: user.nama,
        tasks,
        tasksUrl: getTasksPageUrl(),
      });

      const placeholders = tasks.map(() => '?').join(', ');
      await db.execute({
        sql: `UPDATE tasks SET reminder_sent_at = datetime('now') WHERE id IN (${placeholders}) AND user_id = ?`,
        args: [...tasks.map((t) => t.id), user.id],
      });

      sentUsers += 1;
    } catch (err) {
      console.error(
        `Gagal mengirim pengingat deadline otomatis ke user ${user.id}:`,
        err.message
      );
    }
  }

  return { skipped: false, sentUsers };
}

export function startReminderScheduler(intervalMs = 60 * 60 * 1000) {
  const timer = setInterval(() => {
    runScheduledDeadlineReminders().catch((err) => {
      console.error('Error scheduler pengingat deadline:', err);
    });
    purgeExpiredSoftDeletedRecords().catch((err) => {
      console.error('Error pembersihan data terhapus:', err);
    });
  }, intervalMs);

  // Jangan menghalangi proses Node berhenti saat shutdown atau pengujian
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
}
