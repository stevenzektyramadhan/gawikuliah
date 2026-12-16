import { db } from '../db/client.js';
import { HttpError } from '../utils/httpError.js';
import { ok } from '../utils/response.js';

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'ID jadwal tidak valid.');
  }
  return id;
}

function formatSchedule(row) {
  return {
    id: Number(row.id),
    course_id: Number(row.course_id),
    course_nama: row.course_nama,
    warna: row.warna,
    course_archived: Boolean(Number(row.course_archived ?? 0)),
    hari: Number(row.hari),
    jam_mulai: row.jam_mulai,
    jam_selesai: row.jam_selesai,
    ruangan: row.ruangan ?? null,
    link_kelas: row.link_kelas ?? null,
    created_at: row.created_at,
  };
}

async function assertCourseBelongsToUser(courseId, userId) {
  const result = await db.execute({
    sql: 'SELECT id FROM courses WHERE id = ? AND user_id = ?',
    args: [courseId, userId],
  });

  if (result.rows.length === 0) {
    throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
  }
}

const SCHEDULE_SELECT = `SELECT
  s.id,
  s.course_id,
  c.nama AS course_nama,
  c.warna,
  c.is_archived AS course_archived,
  s.hari,
  s.jam_mulai,
  s.jam_selesai,
  s.ruangan,
  s.link_kelas,
  s.created_at
FROM schedules s
INNER JOIN courses c ON c.id = s.course_id`;

async function fetchScheduleById(scheduleId, userId) {
  const result = await db.execute({
    sql: `${SCHEDULE_SELECT} WHERE s.id = ? AND c.user_id = ?`,
    args: [scheduleId, userId],
  });

  return result.rows[0] ? formatSchedule(result.rows[0]) : null;
}

async function findScheduleConflict(
  userId,
  hari,
  jamMulai,
  jamSelesai,
  excludeScheduleId = null
) {
  let sql = `SELECT s.id, c.nama AS course_nama, s.jam_mulai, s.jam_selesai
             FROM schedules s
             INNER JOIN courses c ON c.id = s.course_id
             WHERE c.user_id = ?
               AND c.is_archived = 0
               AND s.hari = ?
               AND ? < s.jam_selesai
               AND ? > s.jam_mulai`;
  const args = [userId, hari, jamMulai, jamSelesai];

  if (excludeScheduleId !== null) {
    sql += ' AND s.id != ?';
    args.push(excludeScheduleId);
  }

  sql += ' LIMIT 1';

  const result = await db.execute({ sql, args });
  return result.rows[0] || null;
}

export async function listSchedules(req, res, next) {
  try {
    const { hari, include_archived } = req.query;

    let sql = `${SCHEDULE_SELECT} WHERE c.user_id = ?`;
    const args = [req.user.id];

    if (include_archived !== 'true') {
      sql += ' AND c.is_archived = 0';
    }

    if (hari !== undefined) {
      sql += ' AND s.hari = ?';
      args.push(hari);
    }

    sql += ' ORDER BY s.hari ASC, s.jam_mulai ASC, s.id ASC';

    const result = await db.execute({ sql, args });
    return ok(res, { schedules: result.rows.map(formatSchedule) });
  } catch (err) {
    return next(err);
  }
}

export async function createSchedule(req, res, next) {
  try {
    const { course_id, hari, jam_mulai, jam_selesai, ruangan, link_kelas } =
      req.body;

    await assertCourseBelongsToUser(course_id, req.user.id);

    const conflict = await findScheduleConflict(
      req.user.id,
      hari,
      jam_mulai,
      jam_selesai
    );
    if (conflict) {
      throw new HttpError(
        409,
        'SCHEDULE_CONFLICT',
        `Jadwal bentrok dengan ${conflict.course_nama} (${conflict.jam_mulai}–${conflict.jam_selesai}).`
      );
    }

    const insertResult = await db.execute({
      sql: `INSERT INTO schedules (course_id, hari, jam_mulai, jam_selesai, ruangan, link_kelas)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [course_id, hari, jam_mulai, jam_selesai, ruangan, link_kelas],
    });

    const schedule = await fetchScheduleById(
      Number(insertResult.lastInsertRowid),
      req.user.id
    );

    return ok(
      res,
      { schedule },
      { status: 201, message: 'Jadwal kuliah berhasil ditambahkan.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateSchedule(req, res, next) {
  try {
    const scheduleId = parsePositiveId(req.params.id);
    const existing = await fetchScheduleById(scheduleId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Jadwal kuliah tidak ditemukan.');
    }

    const { course_id, hari, jam_mulai, jam_selesai, ruangan, link_kelas } =
      req.body;
    await assertCourseBelongsToUser(course_id, req.user.id);

    const conflict = await findScheduleConflict(
      req.user.id,
      hari,
      jam_mulai,
      jam_selesai,
      scheduleId
    );
    if (conflict) {
      throw new HttpError(
        409,
        'SCHEDULE_CONFLICT',
        `Jadwal bentrok dengan ${conflict.course_nama} (${conflict.jam_mulai}–${conflict.jam_selesai}).`
      );
    }

    await db.execute({
      sql: `UPDATE schedules
            SET course_id = ?, hari = ?, jam_mulai = ?, jam_selesai = ?, ruangan = ?, link_kelas = ?
            WHERE id = ?`,
      args: [
        course_id,
        hari,
        jam_mulai,
        jam_selesai,
        ruangan,
        link_kelas,
        scheduleId,
      ],
    });

    const schedule = await fetchScheduleById(scheduleId, req.user.id);

    return ok(
      res,
      { schedule },
      { message: 'Jadwal kuliah berhasil diperbarui.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function deleteSchedule(req, res, next) {
  try {
    const scheduleId = parsePositiveId(req.params.id);
    const existing = await fetchScheduleById(scheduleId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Jadwal kuliah tidak ditemukan.');
    }

    await db.execute({
      sql: 'DELETE FROM schedules WHERE id = ?',
      args: [scheduleId],
    });

    return ok(
      res,
      { deleted: true },
      { message: 'Jadwal kuliah berhasil dihapus.' }
    );
  } catch (err) {
    return next(err);
  }
}
