import { db } from '../db/client.js';
import { HttpError } from '../utils/httpError.js';
import { ok } from '../utils/response.js';

function parsePositiveId(rawId, label = 'ID') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${label} tidak valid.`);
  }
  return id;
}

function formatNote(row) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    course_id: row.course_id !== null ? Number(row.course_id) : null,
    course_nama: row.course_nama ?? null,
    course_warna: row.course_warna ?? null,
    judul: row.judul,
    isi: row.isi,
    created_at: row.created_at,
    updated_at: row.updated_at ?? null,
  };
}

function formatPomodoro(row) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    course_id: row.course_id !== null ? Number(row.course_id) : null,
    course_nama: row.course_nama ?? null,
    task_id: row.task_id !== null ? Number(row.task_id) : null,
    task_judul: row.task_judul ?? null,
    durasi_menit: Number(row.durasi_menit),
    mode: row.mode,
    completed_at: row.completed_at,
  };
}

async function assertCourseOwned(courseId, userId) {
  if (courseId === null) return;
  const res = await db.execute({
    sql: 'SELECT id FROM courses WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    args: [courseId, userId],
  });
  if (res.rows.length === 0) {
    throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
  }
}

async function assertTaskOwned(taskId, userId) {
  if (taskId === null) return;
  const res = await db.execute({
    sql: 'SELECT id FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    args: [taskId, userId],
  });
  if (res.rows.length === 0) {
    throw new HttpError(404, 'NOT_FOUND', 'Tugas tidak ditemukan.');
  }
}

const NOTE_SELECT = `SELECT
  n.id,
  n.user_id,
  c.id AS course_id,
  c.nama AS course_nama,
  c.warna AS course_warna,
  n.judul,
  n.isi,
  n.created_at,
  n.updated_at
FROM study_notes n
LEFT JOIN courses c ON c.id = n.course_id AND c.user_id = n.user_id AND c.deleted_at IS NULL`;

async function fetchNoteById(noteId, userId) {
  const res = await db.execute({
    sql: `${NOTE_SELECT} WHERE n.id = ? AND n.user_id = ? AND n.deleted_at IS NULL`,
    args: [noteId, userId],
  });
  return res.rows[0] ? formatNote(res.rows[0]) : null;
}

export async function listStudyNotes(req, res, next) {
  try {
    const { course_id, q } = req.query;
    const conditions = ['n.user_id = ?', 'n.deleted_at IS NULL'];
    const args = [req.user.id];

    if (course_id !== undefined) {
      conditions.push('c.id = ?');
      args.push(course_id);
    }

    if (q) {
      const pattern = `%${q}%`;
      conditions.push('(n.judul LIKE ? OR n.isi LIKE ?)');
      args.push(pattern, pattern);
    }

    const resNotes = await db.execute({
      sql: `${NOTE_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY COALESCE(n.updated_at, n.created_at) DESC, n.id DESC`,
      args,
    });

    return ok(res, { notes: resNotes.rows.map(formatNote) });
  } catch (err) {
    return next(err);
  }
}

export async function createStudyNote(req, res, next) {
  try {
    const { judul, isi, course_id } = req.body;
    await assertCourseOwned(course_id, req.user.id);

    const insertRes = await db.execute({
      sql: 'INSERT INTO study_notes (user_id, course_id, judul, isi) VALUES (?, ?, ?, ?)',
      args: [req.user.id, course_id, judul, isi],
    });

    const note = await fetchNoteById(
      Number(insertRes.lastInsertRowid),
      req.user.id
    );

    return ok(
      res,
      { note },
      { status: 201, message: 'Catatan belajar berhasil disimpan.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateStudyNote(req, res, next) {
  try {
    const noteId = parsePositiveId(req.params.id, 'ID catatan');
    const existing = await fetchNoteById(noteId, req.user.id);
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Catatan belajar tidak ditemukan.');
    }

    const { judul, isi, course_id } = req.body;
    await assertCourseOwned(course_id, req.user.id);

    await db.execute({
      sql: `UPDATE study_notes
            SET judul = ?, isi = ?, course_id = ?, updated_at = datetime('now')
            WHERE id = ? AND user_id = ?`,
      args: [judul, isi, course_id, noteId, req.user.id],
    });

    const note = await fetchNoteById(noteId, req.user.id);
    return ok(res, { note }, { message: 'Catatan belajar berhasil diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function deleteStudyNote(req, res, next) {
  try {
    const noteId = parsePositiveId(req.params.id, 'ID catatan');
    const delRes = await db.execute({
      sql: "UPDATE study_notes SET deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
      args: [noteId, req.user.id],
    });

    if (delRes.rowsAffected === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Catatan belajar tidak ditemukan.');
    }

    return ok(
      res,
      { deleted: true, id: noteId },
      { message: 'Catatan belajar dihapus.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function restoreStudyNote(req, res, next) {
  try {
    const noteId = parsePositiveId(req.params.id, 'ID catatan');
    const deletedRes = await db.execute({
      sql: 'SELECT id FROM study_notes WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL',
      args: [noteId, req.user.id],
    });

    if (deletedRes.rows.length === 0) {
      throw new HttpError(
        404,
        'NOT_FOUND',
        'Catatan belajar yang dihapus tidak ditemukan.'
      );
    }

    await db.execute({
      sql: "UPDATE study_notes SET deleted_at = NULL, updated_at = datetime('now') WHERE id = ? AND user_id = ?",
      args: [noteId, req.user.id],
    });

    const note = await fetchNoteById(noteId, req.user.id);
    return ok(
      res,
      { note },
      { message: 'Catatan belajar berhasil dikembalikan.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function listPomodoroSessions(req, res, next) {
  try {
    const [listRes, statsRes] = await Promise.all([
      db.execute({
        sql: `SELECT
                p.id,
                p.user_id,
                c.id AS course_id,
                c.nama AS course_nama,
                t.id AS task_id,
                t.judul AS task_judul,
                p.durasi_menit,
                p.mode,
                p.completed_at
              FROM pomodoro_sessions p
              LEFT JOIN courses c ON c.id = p.course_id AND c.user_id = p.user_id AND c.deleted_at IS NULL
              LEFT JOIN tasks t ON t.id = p.task_id AND t.user_id = p.user_id AND t.deleted_at IS NULL
              WHERE p.user_id = ?
              ORDER BY p.completed_at DESC, p.id DESC
              LIMIT 20`,
        args: [req.user.id],
      }),
      db.execute({
        sql: `SELECT
                COUNT(CASE WHEN mode = 'focus' THEN 1 END) AS total_focus_sessions,
                COALESCE(SUM(CASE WHEN mode = 'focus' THEN durasi_menit ELSE 0 END), 0) AS total_focus_minutes,
                COALESCE(SUM(CASE WHEN mode = 'focus' AND date(completed_at) = date('now') THEN durasi_menit ELSE 0 END), 0) AS today_focus_minutes
              FROM pomodoro_sessions
              WHERE user_id = ?`,
        args: [req.user.id],
      }),
    ]);

    const statsRow = statsRes.rows[0] || {};
    return ok(res, {
      sessions: listRes.rows.map(formatPomodoro),
      stats: {
        total_focus_sessions: Number(statsRow.total_focus_sessions ?? 0),
        total_focus_minutes: Number(statsRow.total_focus_minutes ?? 0),
        today_focus_minutes: Number(statsRow.today_focus_minutes ?? 0),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createPomodoroSession(req, res, next) {
  try {
    const { durasi_menit, mode, course_id, task_id } = req.body;
    await assertCourseOwned(course_id, req.user.id);
    await assertTaskOwned(task_id, req.user.id);

    const insertRes = await db.execute({
      sql: `INSERT INTO pomodoro_sessions (user_id, course_id, task_id, durasi_menit, mode)
            VALUES (?, ?, ?, ?, ?)`,
      args: [req.user.id, course_id, task_id, durasi_menit, mode],
    });

    const createdRes = await db.execute({
      sql: `SELECT
              p.id,
              p.user_id,
              c.id AS course_id,
              c.nama AS course_nama,
              t.id AS task_id,
              t.judul AS task_judul,
              p.durasi_menit,
              p.mode,
              p.completed_at
            FROM pomodoro_sessions p
            LEFT JOIN courses c ON c.id = p.course_id AND c.user_id = p.user_id AND c.deleted_at IS NULL
            LEFT JOIN tasks t ON t.id = p.task_id AND t.user_id = p.user_id AND t.deleted_at IS NULL
            WHERE p.id = ? AND p.user_id = ?`,
      args: [Number(insertRes.lastInsertRowid), req.user.id],
    });

    return ok(
      res,
      { session: formatPomodoro(createdRes.rows[0]) },
      { status: 201, message: 'Sesi fokus berhasil dicatat.' }
    );
  } catch (err) {
    return next(err);
  }
}
