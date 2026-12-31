import { db } from '../db/client.js';

export const DEFAULT_SOFT_DELETE_RETENTION_DAYS = 30;

// Membersihkan secara permanen data yang sudah di-soft-delete melewati batas retensi
export async function purgeExpiredSoftDeletedRecords(
  retentionDays = DEFAULT_SOFT_DELETE_RETENTION_DAYS
) {
  const safeDays = Math.max(0, Math.floor(Number(retentionDays) || 0));
  const cutoffModifier = `-${safeDays} days`;

  await db.execute({
    sql: `DELETE FROM subtasks
          WHERE task_id IN (
            SELECT id FROM tasks
            WHERE deleted_at IS NOT NULL
              AND deleted_at <= datetime('now', ?)
          )`,
    args: [cutoffModifier],
  });

  await db.execute({
    sql: `UPDATE pomodoro_sessions
          SET task_id = NULL
          WHERE task_id IN (
            SELECT id FROM tasks
            WHERE deleted_at IS NOT NULL
              AND deleted_at <= datetime('now', ?)
          )`,
    args: [cutoffModifier],
  });

  const purgedTasksRes = await db.execute({
    sql: `DELETE FROM tasks
          WHERE deleted_at IS NOT NULL
            AND deleted_at <= datetime('now', ?)`,
    args: [cutoffModifier],
  });

  const purgedNotesRes = await db.execute({
    sql: `DELETE FROM study_notes
          WHERE deleted_at IS NOT NULL
            AND deleted_at <= datetime('now', ?)`,
    args: [cutoffModifier],
  });

  const purgedSchedulesRes = await db.execute({
    sql: `DELETE FROM schedules
          WHERE deleted_at IS NOT NULL
            AND deleted_at <= datetime('now', ?)`,
    args: [cutoffModifier],
  });

  await db.execute({
    sql: `UPDATE tasks
          SET course_id = NULL
          WHERE course_id IN (
            SELECT id FROM courses
            WHERE deleted_at IS NOT NULL
              AND deleted_at <= datetime('now', ?)
          )`,
    args: [cutoffModifier],
  });

  await db.execute({
    sql: `UPDATE study_notes
          SET course_id = NULL
          WHERE course_id IN (
            SELECT id FROM courses
            WHERE deleted_at IS NOT NULL
              AND deleted_at <= datetime('now', ?)
          )`,
    args: [cutoffModifier],
  });

  await db.execute({
    sql: `UPDATE pomodoro_sessions
          SET course_id = NULL
          WHERE course_id IN (
            SELECT id FROM courses
            WHERE deleted_at IS NOT NULL
              AND deleted_at <= datetime('now', ?)
          )`,
    args: [cutoffModifier],
  });

  await db.execute({
    sql: `DELETE FROM schedules
          WHERE course_id IN (
            SELECT id FROM courses
            WHERE deleted_at IS NOT NULL
              AND deleted_at <= datetime('now', ?)
          )`,
    args: [cutoffModifier],
  });

  const purgedCoursesRes = await db.execute({
    sql: `DELETE FROM courses
          WHERE deleted_at IS NOT NULL
            AND deleted_at <= datetime('now', ?)`,
    args: [cutoffModifier],
  });

  await db.execute({
    sql: "DELETE FROM password_resets WHERE expires_at < datetime('now', '-7 days')",
    args: [],
  });

  return {
    retention_days: safeDays,
    purged_tasks: Number(purgedTasksRes.rowsAffected ?? 0),
    purged_notes: Number(purgedNotesRes.rowsAffected ?? 0),
    purged_schedules: Number(purgedSchedulesRes.rowsAffected ?? 0),
    purged_courses: Number(purgedCoursesRes.rowsAffected ?? 0),
  };
}
