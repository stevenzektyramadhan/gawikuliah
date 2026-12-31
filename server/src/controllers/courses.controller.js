import { db } from '../db/client.js';
import { HttpError } from '../utils/httpError.js';
import { ok } from '../utils/response.js';

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'ID mata kuliah tidak valid.');
  }
  return id;
}

function formatCourse(row) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    nama: row.nama,
    sks: Number(row.sks),
    dosen: row.dosen ?? null,
    warna: row.warna,
    semester: row.semester ?? null,
    is_archived: Boolean(Number(row.is_archived ?? 0)),
    hadir_count: Number(row.hadir_count ?? 0),
    tidak_hadir_count: Number(row.tidak_hadir_count ?? 0),
    target_pertemuan: Number(row.target_pertemuan ?? 14),
    nilai_huruf: row.nilai_huruf ?? null,
    nilai_angka: row.nilai_angka !== null && row.nilai_angka !== undefined ? Number(row.nilai_angka) : null,
    tugas_belum_selesai: Number(row.tugas_belum_selesai ?? 0),
    created_at: row.created_at,
    updated_at: row.updated_at ?? null,
  };
}

function getUtcNowStr(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

const COURSE_SELECT = `SELECT
  c.id,
  c.user_id,
  c.nama,
  c.sks,
  c.dosen,
  c.warna,
  c.semester,
  c.is_archived,
  c.hadir_count,
  c.tidak_hadir_count,
  c.target_pertemuan,
  c.nilai_huruf,
  c.nilai_angka,
  c.created_at,
  c.updated_at,
  COUNT(CASE WHEN t.id IS NOT NULL AND t.status != 'done' THEN 1 END) AS tugas_belum_selesai
FROM courses c
LEFT JOIN tasks t ON t.course_id = c.id AND t.user_id = c.user_id AND t.deleted_at IS NULL`;

async function fetchCourseById(courseId, userId) {
  const result = await db.execute({
    sql: `${COURSE_SELECT}
          WHERE c.id = ? AND c.user_id = ? AND c.deleted_at IS NULL
          GROUP BY c.id`,
    args: [courseId, userId],
  });

  return result.rows[0] ? formatCourse(result.rows[0]) : null;
}

export async function listCourses(req, res, next) {
  try {
    const { archived, semester } = req.query;
    const conditions = ['c.user_id = ?', 'c.deleted_at IS NULL'];
    const args = [req.user.id];

    if (archived === 'true') {
      conditions.push('c.is_archived = 1');
    } else if (archived === 'false') {
      conditions.push('c.is_archived = 0');
    }

    if (typeof semester === 'string' && semester.trim()) {
      conditions.push('c.semester = ?');
      args.push(semester.trim());
    }

    const result = await db.execute({
      sql: `${COURSE_SELECT}
            WHERE ${conditions.join(' AND ')}
            GROUP BY c.id
            ORDER BY c.is_archived ASC, c.nama ASC, c.id ASC`,
      args,
    });

    return ok(res, { courses: result.rows.map(formatCourse) });
  } catch (err) {
    return next(err);
  }
}

export async function getCourse(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const course = await fetchCourseById(courseId, req.user.id);

    if (!course) {
      throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
    }

    return ok(res, { course });
  } catch (err) {
    return next(err);
  }
}

export async function createCourse(req, res, next) {
  try {
    const {
      nama,
      sks,
      dosen,
      warna,
      semester,
      is_archived = false,
      target_pertemuan = 14,
      hadir_count = 0,
      tidak_hadir_count = 0,
      nilai_huruf = null,
      nilai_angka = null,
    } = req.body;

    const insertResult = await db.execute({
      sql: `INSERT INTO courses (
              user_id, nama, sks, dosen, warna, semester,
              is_archived, hadir_count, tidak_hadir_count, target_pertemuan,
              nilai_huruf, nilai_angka
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        req.user.id,
        nama,
        sks,
        dosen,
        warna,
        semester ?? null,
        is_archived ? 1 : 0,
        hadir_count,
        tidak_hadir_count,
        target_pertemuan,
        nilai_huruf ?? null,
        nilai_angka ?? null,
      ],
    });

    const course = await fetchCourseById(
      Number(insertResult.lastInsertRowid),
      req.user.id
    );

    return ok(
      res,
      { course },
      { status: 201, message: 'Mata kuliah berhasil ditambahkan.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateCourse(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const existing = await fetchCourseById(courseId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
    }

    const {
      nama,
      sks,
      dosen,
      warna,
      semester,
      is_archived,
      target_pertemuan,
      hadir_count,
      tidak_hadir_count,
      nilai_huruf,
      nilai_angka,
    } = req.body;

    await db.execute({
      sql: `UPDATE courses
            SET nama = ?,
                sks = ?,
                dosen = ?,
                warna = ?,
                semester = ?,
                is_archived = ?,
                target_pertemuan = ?,
                hadir_count = ?,
                tidak_hadir_count = ?,
                nilai_huruf = ?,
                nilai_angka = ?,
                updated_at = datetime('now')
            WHERE id = ? AND user_id = ?`,
      args: [
        nama,
        sks,
        dosen,
        warna,
        semester !== undefined ? semester : existing.semester,
        is_archived !== undefined ? (is_archived ? 1 : 0) : existing.is_archived ? 1 : 0,
        target_pertemuan ?? existing.target_pertemuan,
        hadir_count ?? existing.hadir_count,
        tidak_hadir_count ?? existing.tidak_hadir_count,
        nilai_huruf !== undefined ? nilai_huruf : existing.nilai_huruf,
        nilai_angka !== undefined ? nilai_angka : existing.nilai_angka,
        courseId,
        req.user.id,
      ],
    });

    const course = await fetchCourseById(courseId, req.user.id);

    return ok(res, { course }, { message: 'Mata kuliah berhasil diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function updateCourseGrade(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const existing = await fetchCourseById(courseId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
    }

    const { nilai_huruf, nilai_angka } = req.body;

    await db.execute({
      sql: `UPDATE courses
            SET nilai_huruf = ?, nilai_angka = ?, updated_at = datetime('now')
            WHERE id = ? AND user_id = ?`,
      args: [nilai_huruf ?? null, nilai_angka ?? null, courseId, req.user.id],
    });

    const course = await fetchCourseById(courseId, req.user.id);

    return ok(res, { course }, { message: 'Nilai mata kuliah diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function archiveCourse(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const existing = await fetchCourseById(courseId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
    }

    const { is_archived } = req.body;

    await db.execute({
      sql: `UPDATE courses
            SET is_archived = ?, updated_at = datetime('now')
            WHERE id = ? AND user_id = ?`,
      args: [is_archived ? 1 : 0, courseId, req.user.id],
    });

    const course = await fetchCourseById(courseId, req.user.id);

    return ok(
      res,
      { course },
      {
        message: is_archived
          ? 'Mata kuliah diarsipkan.'
          : 'Mata kuliah diaktifkan kembali.',
      }
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateCourseAttendance(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const existing = await fetchCourseById(courseId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
    }

    const { action } = req.body;
    let nextHadir = existing.hadir_count;
    let nextTidakHadir = existing.tidak_hadir_count;

    if (action === 'hadir') {
      nextHadir = Math.min(64, nextHadir + 1);
    } else if (action === 'tidak_hadir') {
      nextTidakHadir = Math.min(64, nextTidakHadir + 1);
    } else if (action === 'kurangi_hadir') {
      nextHadir = Math.max(0, nextHadir - 1);
    } else if (action === 'kurangi_tidak_hadir') {
      nextTidakHadir = Math.max(0, nextTidakHadir - 1);
    } else if (action === 'reset') {
      nextHadir = 0;
      nextTidakHadir = 0;
    }

    await db.execute({
      sql: `UPDATE courses
            SET hadir_count = ?, tidak_hadir_count = ?, updated_at = datetime('now')
            WHERE id = ? AND user_id = ?`,
      args: [nextHadir, nextTidakHadir, courseId, req.user.id],
    });

    const course = await fetchCourseById(courseId, req.user.id);

    return ok(res, { course }, { message: 'Catatan kehadiran diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function deleteCourse(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const existing = await fetchCourseById(courseId, req.user.id);

    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Mata kuliah tidak ditemukan.');
    }

    // Soft-delete mata kuliah & jadwal terkait dengan timestamp yang sama
    // agar tugas/catatan otomatis terhubung kembali jika pengguna membatalkan hapus
    const deletedAt = getUtcNowStr();
    await db.batch(
      [
        {
          sql: 'UPDATE schedules SET deleted_at = ? WHERE course_id = ? AND deleted_at IS NULL',
          args: [deletedAt, courseId],
        },
        {
          sql: 'UPDATE courses SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
          args: [deletedAt, deletedAt, courseId, req.user.id],
        },
      ],
      'write'
    );

    return ok(
      res,
      { deleted: true, id: courseId },
      { message: 'Mata kuliah berhasil dihapus.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function restoreCourse(req, res, next) {
  try {
    const courseId = parsePositiveId(req.params.id);
    const deletedRes = await db.execute({
      sql: 'SELECT id, deleted_at, is_archived FROM courses WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL',
      args: [courseId, req.user.id],
    });

    const courseRow = deletedRes.rows[0];
    if (!courseRow) {
      throw new HttpError(
        404,
        'NOT_FOUND',
        'Mata kuliah yang dihapus tidak ditemukan.'
      );
    }

    await db.execute({
      sql: "UPDATE courses SET deleted_at = NULL, updated_at = datetime('now') WHERE id = ? AND user_id = ?",
      args: [courseId, req.user.id],
    });

    const schedRes = await db.execute({
      sql: 'SELECT id, hari, jam_mulai, jam_selesai FROM schedules WHERE course_id = ? AND deleted_at = ?',
      args: [courseId, courseRow.deleted_at],
    });

    let restoredSchedules = 0;
    let skippedSchedules = 0;
    const isArchived = Boolean(Number(courseRow.is_archived ?? 0));

    for (const sched of schedRes.rows) {
      if (!isArchived) {
        const conflictRes = await db.execute({
          sql: `SELECT s.id
                FROM schedules s
                INNER JOIN courses c ON c.id = s.course_id
                WHERE c.user_id = ?
                  AND c.deleted_at IS NULL
                  AND c.is_archived = 0
                  AND s.deleted_at IS NULL
                  AND s.id != ?
                  AND s.hari = ?
                  AND ? < s.jam_selesai
                  AND ? > s.jam_mulai
                LIMIT 1`,
          args: [
            req.user.id,
            sched.id,
            Number(sched.hari),
            sched.jam_mulai,
            sched.jam_selesai,
          ],
        });
        if (conflictRes.rows.length > 0) {
          skippedSchedules += 1;
          continue;
        }
      }

      await db.execute({
        sql: 'UPDATE schedules SET deleted_at = NULL WHERE id = ?',
        args: [sched.id],
      });
      restoredSchedules += 1;
    }

    const course = await fetchCourseById(courseId, req.user.id);

    return ok(
      res,
      {
        course,
        restored_schedules: restoredSchedules,
        skipped_schedules: skippedSchedules,
      },
      { message: 'Mata kuliah berhasil dikembalikan.' }
    );
  } catch (err) {
    return next(err);
  }
}
