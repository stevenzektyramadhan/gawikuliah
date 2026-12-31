import { db } from '../db/client.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { ok } from '../utils/response.js';
import { isBrevoConfigured, sendDeadlineReminderEmail } from '../utils/email.js';
import {
  addHoursToDateTimeStr,
  formatLocalLikeDateTime,
} from '../utils/reminders.js';

function parsePositiveId(rawId, label = 'ID tugas') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${label} tidak valid.`);
  }
  return id;
}

function formatSubtask(row) {
  return {
    id: Number(row.id),
    task_id: Number(row.task_id),
    judul: row.judul,
    is_done: Boolean(Number(row.is_done ?? 0)),
    urutan: Number(row.urutan ?? 0),
    created_at: row.created_at,
  };
}

function formatTask(row, subtasks = []) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    course_id: row.course_id !== null ? Number(row.course_id) : null,
    course_nama: row.course_nama ?? null,
    course_warna: row.course_warna ?? null,
    judul: row.judul,
    deskripsi: row.deskripsi ?? null,
    deadline: row.deadline,
    prioritas: row.prioritas,
    status: row.status,
    completed_at: row.completed_at ?? null,
    subtasks,
    created_at: row.created_at,
    updated_at: row.updated_at ?? null,
  };
}

const TASK_SELECT = `SELECT
  t.id,
  t.user_id,
  c.id AS course_id,
  c.nama AS course_nama,
  c.warna AS course_warna,
  t.judul,
  t.deskripsi,
  t.deadline,
  t.prioritas,
  t.status,
  t.completed_at,
  t.created_at,
  t.updated_at
FROM tasks t
LEFT JOIN courses c ON c.id = t.course_id AND c.user_id = t.user_id AND c.deleted_at IS NULL`;

async function attachSubtasks(taskRows) {
  if (taskRows.length === 0) {
    return [];
  }

  const taskIds = taskRows.map((row) => Number(row.id));
  const placeholders = taskIds.map(() => '?').join(', ');

  const subResult = await db.execute({
    sql: `SELECT id, task_id, judul, is_done, urutan, created_at
          FROM subtasks
          WHERE task_id IN (${placeholders})
          ORDER BY urutan ASC, id ASC`,
    args: taskIds,
  });

  const grouped = new Map();
  for (const row of subResult.rows) {
    const sub = formatSubtask(row);
    const list = grouped.get(sub.task_id) || [];
    list.push(sub);
    grouped.set(sub.task_id, list);
  }

  return taskRows.map((row) =>
    formatTask(row, grouped.get(Number(row.id)) || [])
  );
}

async function assertCourseBelongsToUser(courseId, userId) {
  if (courseId === null) {
    return;
  }

  const result = await db.execute({
    sql: 'SELECT id FROM courses WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    args: [courseId, userId],
  });

  if (result.rows.length === 0) {
    throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
  }
}

async function fetchTaskById(taskId, userId) {
  const result = await db.execute({
    sql: `${TASK_SELECT} WHERE t.id = ? AND t.user_id = ? AND t.deleted_at IS NULL`,
    args: [taskId, userId],
  });

  if (result.rows.length === 0) {
    return null;
  }

  const [task] = await attachSubtasks(result.rows);
  return task;
}

async function replaceTaskSubtasks(taskId, subtasks) {
  const statements = [
    {
      sql: 'DELETE FROM subtasks WHERE task_id = ?',
      args: [taskId],
    },
  ];

  subtasks.forEach((item, index) => {
    statements.push({
      sql: 'INSERT INTO subtasks (task_id, judul, is_done, urutan) VALUES (?, ?, ?, ?)',
      args: [taskId, item.judul, item.is_done ? 1 : 0, index],
    });
  });

  await db.batch(statements, 'write');
}

function getOrderByClause(sort) {
  switch (sort) {
    case 'deadline_desc':
      return 'ORDER BY t.deadline DESC, t.id DESC';
    case 'prioritas':
      return "ORDER BY CASE t.prioritas WHEN 'tinggi' THEN 1 WHEN 'sedang' THEN 2 ELSE 3 END ASC, t.deadline ASC, t.id ASC";
    case 'terbaru':
      return 'ORDER BY t.created_at DESC, t.id DESC';
    case 'deadline_asc':
    default:
      return 'ORDER BY t.deadline ASC, t.id ASC';
  }
}

export async function listTasks(req, res, next) {
  try {
    const {
      status,
      course_id,
      prioritas,
      q,
      terlambat,
      now,
      sort,
      page = 1,
      limit,
    } = req.query;

    const conditions = ['t.user_id = ?', 't.deleted_at IS NULL'];
    const args = [req.user.id];

    if (status) {
      conditions.push('t.status = ?');
      args.push(status);
    }

    if (course_id !== undefined) {
      conditions.push('c.id = ?');
      args.push(course_id);
    }

    if (prioritas) {
      conditions.push('t.prioritas = ?');
      args.push(prioritas);
    }

    if (q) {
      const pattern = `%${q}%`;
      conditions.push("(t.judul LIKE ? OR COALESCE(t.deskripsi, '') LIKE ?)");
      args.push(pattern, pattern);
    }

    if (terlambat === 'true') {
      conditions.push("t.status != 'done' AND t.deadline < ?");
      args.push(now);
    }

    const whereClause = conditions.join(' AND ');
    const countResult = await db.execute({
      sql: `SELECT COUNT(*) AS total
            FROM tasks t
            LEFT JOIN courses c ON c.id = t.course_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
            WHERE ${whereClause}`,
      args,
    });
    const total = Number(countResult.rows[0]?.total ?? 0);

    let sql = `${TASK_SELECT} WHERE ${whereClause} ${getOrderByClause(sort)}`;
    const listArgs = [...args];

    if (limit !== undefined) {
      const offset = (page - 1) * limit;
      sql += ' LIMIT ? OFFSET ?';
      listArgs.push(limit, offset);
    }

    const result = await db.execute({ sql, args: listArgs });
    const tasks = await attachSubtasks(result.rows);

    const effectiveLimit = limit ?? total;
    const totalPages =
      limit !== undefined ? Math.max(1, Math.ceil(total / limit)) : 1;

    return ok(res, {
      tasks,
      pagination: {
        total,
        page: limit !== undefined ? page : 1,
        limit: effectiveLimit,
        total_pages: totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const task = await fetchTaskById(taskId, req.user.id);

    if (!task) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    return ok(res, { task });
  } catch (err) {
    return next(err);
  }
}

export async function createTask(req, res, next) {
  try {
    const { judul, deskripsi, course_id, deadline, prioritas, subtasks } =
      req.body;

    await assertCourseBelongsToUser(course_id, req.user.id);

    const insertResult = await db.execute({
      sql: `INSERT INTO tasks (user_id, course_id, judul, deskripsi, deadline, prioritas)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [req.user.id, course_id, judul, deskripsi, deadline, prioritas],
    });

    const newTaskId = Number(insertResult.lastInsertRowid);
    if (Array.isArray(subtasks) && subtasks.length > 0) {
      await replaceTaskSubtasks(newTaskId, subtasks);
    }

    const task = await fetchTaskById(newTaskId, req.user.id);

    return ok(
      res,
      { task },
      { status: 201, message: 'Tugas berhasil ditambahkan.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const existing = await fetchTaskById(taskId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    const { judul, deskripsi, course_id, deadline, prioritas, subtasks } =
      req.body;
    await assertCourseBelongsToUser(course_id, req.user.id);

    // PUT tidak mengubah status atau completed_at (gunakan PATCH /status)
    await db.execute({
      sql: `UPDATE tasks
            SET judul = ?, deskripsi = ?, course_id = ?, deadline = ?, prioritas = ?, updated_at = datetime('now')
            WHERE id = ? AND user_id = ?`,
      args: [
        judul,
        deskripsi,
        course_id,
        deadline,
        prioritas,
        taskId,
        req.user.id,
      ],
    });

    if (subtasks !== undefined) {
      await replaceTaskSubtasks(taskId, subtasks);
    }

    const task = await fetchTaskById(taskId, req.user.id);

    return ok(res, { task }, { message: 'Tugas berhasil diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function updateTaskStatus(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const existing = await fetchTaskById(taskId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    const { status } = req.body;

    await db.execute({
      sql:
        status === 'done'
          ? `UPDATE tasks
             SET status = ?, completed_at = datetime('now'), updated_at = datetime('now')
             WHERE id = ? AND user_id = ?`
          : `UPDATE tasks
             SET status = ?, completed_at = NULL, updated_at = datetime('now')
             WHERE id = ? AND user_id = ?`,
      args: [status, taskId, req.user.id],
    });

    const task = await fetchTaskById(taskId, req.user.id);

    return ok(res, { task }, { message: 'Status tugas diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function addSubtask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const existing = await fetchTaskById(taskId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    if (existing.subtasks.length >= 20) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Maksimal 20 sub-tugas per tugas.'
      );
    }

    const { judul } = req.body;
    const nextOrder = existing.subtasks.length;

    await db.execute({
      sql: 'INSERT INTO subtasks (task_id, judul, is_done, urutan) VALUES (?, ?, 0, ?)',
      args: [taskId, judul, nextOrder],
    });

    const task = await fetchTaskById(taskId, req.user.id);

    return ok(
      res,
      { task },
      { status: 201, message: 'Sub-tugas berhasil ditambahkan.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateSubtask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const subtaskId = parsePositiveId(req.params.subtaskId, 'ID sub-tugas');

    const existingTask = await fetchTaskById(taskId, req.user.id);
    if (!existingTask) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    const existingSub = existingTask.subtasks.find((s) => s.id === subtaskId);
    if (!existingSub) {
      throw new HttpError(404, 'NOT_FOUND', 'Sub-tugas tidak ditemukan.');
    }

    const nextJudul =
      req.body.judul !== undefined ? req.body.judul : existingSub.judul;
    const nextIsDone =
      req.body.is_done !== undefined ? req.body.is_done : existingSub.is_done;

    await db.execute({
      sql: 'UPDATE subtasks SET judul = ?, is_done = ? WHERE id = ? AND task_id = ?',
      args: [nextJudul, nextIsDone ? 1 : 0, subtaskId, taskId],
    });

    const task = await fetchTaskById(taskId, req.user.id);

    return ok(res, { task }, { message: 'Sub-tugas diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function deleteSubtask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const subtaskId = parsePositiveId(req.params.subtaskId, 'ID sub-tugas');

    const existingTask = await fetchTaskById(taskId, req.user.id);
    if (!existingTask) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    const result = await db.execute({
      sql: 'DELETE FROM subtasks WHERE id = ? AND task_id = ?',
      args: [subtaskId, taskId],
    });

    if (result.rowsAffected === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Sub-tugas tidak ditemukan.');
    }

    const task = await fetchTaskById(taskId, req.user.id);

    return ok(res, { task }, { message: 'Sub-tugas berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);

    const existing = await fetchTaskById(taskId, req.user.id);
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
    }

    // Soft-delete tugas saja agar sub-tugas ikut kembali saat di-restore
    await db.execute({
      sql: "UPDATE tasks SET deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
      args: [taskId, req.user.id],
    });

    return ok(
      res,
      { deleted: true, id: taskId },
      { message: 'Tugas berhasil dihapus.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function restoreTask(req, res, next) {
  try {
    const taskId = parsePositiveId(req.params.id);
    const deletedRes = await db.execute({
      sql: 'SELECT id FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL',
      args: [taskId, req.user.id],
    });

    if (deletedRes.rows.length === 0) {
      throw new HttpError(
        404,
        'NOT_FOUND',
        'Tugas yang dihapus tidak ditemukan.'
      );
    }

    await db.execute({
      sql: "UPDATE tasks SET deleted_at = NULL, updated_at = datetime('now') WHERE id = ? AND user_id = ?",
      args: [taskId, req.user.id],
    });

    const task = await fetchTaskById(taskId, req.user.id);
    return ok(res, { task }, { message: 'Tugas berhasil dikembalikan.' });
  } catch (err) {
    return next(err);
  }
}

export async function sendTaskReminders(req, res, next) {
  try {
    const nowStr = req.body?.now || formatLocalLikeDateTime(new Date());
    const untilStr = addHoursToDateTimeStr(nowStr, 24);

    const [userRes, tasksRes] = await Promise.all([
      db.execute({
        sql: 'SELECT id, nama, email FROM users WHERE id = ?',
        args: [req.user.id],
      }),
      db.execute({
        sql: `SELECT t.id, t.judul, t.deadline, c.nama AS course_nama
              FROM tasks t
              LEFT JOIN courses c ON c.id = t.course_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
              WHERE t.user_id = ?
                AND t.deleted_at IS NULL
                AND t.status != 'done'
                AND t.deadline >= ?
                AND t.deadline <= ?
              ORDER BY t.deadline ASC`,
        args: [req.user.id, nowStr, untilStr],
      }),
    ]);

    const userRow = userRes.rows[0];
    if (!userRow) {
      throw new HttpError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const upcoming = tasksRes.rows.map((row) => ({
      id: Number(row.id),
      judul: row.judul,
      deadline: row.deadline,
      course_nama: row.course_nama ?? null,
    }));

    if (upcoming.length === 0) {
      return ok(
        res,
        { sent: false, count: 0 },
        { message: 'Tidak ada tugas yang jatuh tempo dalam 24 jam ke depan.' }
      );
    }

    if (!isBrevoConfigured()) {
      return ok(
        res,
        { sent: false, count: upcoming.length, preview_tasks: upcoming },
        {
          message: `Ditemukan ${upcoming.length} tugas mendekati deadline (Brevo belum dikonfigurasi).`,
        }
      );
    }

    const firstOrigin = String(env.clientOrigin || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');

    try {
      await sendDeadlineReminderEmail({
        toEmail: userRow.email,
        toName: userRow.nama,
        tasks: upcoming,
        tasksUrl: `${firstOrigin}/tasks`,
      });
    } catch (emailErr) {
      console.error('Gagal mengirim email pengingat deadline:', emailErr.message);
      throw new HttpError(
        502,
        'EMAIL_SERVICE_ERROR',
        'Gagal mengirim email pengingat lewat Brevo. Periksa konfigurasi atau log server.'
      );
    }

    const placeholders = upcoming.map(() => '?').join(', ');
    await db.execute({
      sql: `UPDATE tasks SET reminder_sent_at = datetime('now') WHERE id IN (${placeholders}) AND user_id = ?`,
      args: [...upcoming.map((t) => t.id), req.user.id],
    });

    return ok(
      res,
      { sent: true, count: upcoming.length },
      {
        message: `Pengingat ${upcoming.length} deadline berhasil dikirim ke ${userRow.email}.`,
      }
    );
  } catch (err) {
    return next(err);
  }
}
