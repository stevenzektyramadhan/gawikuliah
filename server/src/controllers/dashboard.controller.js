import { db } from '../db/client.js';
import { ok } from '../utils/response.js';

function getDayOfWeekFromDateTime(dateTimeStr) {
  const [datePart] = dateTimeStr.split(' ');
  const utcDay = new Date(`${datePart}T00:00:00Z`).getUTCDay();
  // Konversi hari JS (0=Minggu..6=Sabtu) ke skema DB (1=Senin..7=Minggu)
  return utcDay === 0 ? 7 : utcDay;
}

export async function getDashboardSummary(req, res, next) {
  try {
    const { now } = req.query;
    const todayHari = getDayOfWeekFromDateTime(now);

    const [statsResult, coursesResult, scheduleResult, tasksResult] =
      await Promise.all([
        db.execute({
          sql: `SELECT
                  COUNT(*) AS total_tugas,
                  COALESCE(SUM(CASE WHEN status != 'done' THEN 1 ELSE 0 END), 0) AS belum_selesai,
                  COALESCE(SUM(CASE WHEN status != 'done' AND deadline < ? THEN 1 ELSE 0 END), 0) AS terlambat,
                  COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS selesai
                FROM tasks
                WHERE user_id = ? AND deleted_at IS NULL`,
          args: [now, req.user.id],
        }),
        db.execute({
          sql: `SELECT
                  COUNT(*) AS total_matkul_aktif,
                  COALESCE(SUM(sks), 0) AS total_sks
                FROM courses
                WHERE user_id = ? AND is_archived = 0 AND deleted_at IS NULL`,
          args: [req.user.id],
        }),
        db.execute({
          sql: `SELECT
                  s.id,
                  c.nama AS course_nama,
                  c.warna,
                  s.jam_mulai,
                  s.jam_selesai,
                  s.ruangan,
                  s.link_kelas
                FROM schedules s
                INNER JOIN courses c ON c.id = s.course_id
                WHERE c.user_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL AND s.deleted_at IS NULL AND s.hari = ?
                ORDER BY s.jam_mulai ASC, s.id ASC`,
          args: [req.user.id, todayHari],
        }),
        db.execute({
          sql: `SELECT
                  t.id,
                  t.judul,
                  t.deadline,
                  t.prioritas,
                  t.status,
                  c.nama AS course_nama,
                  c.warna AS course_warna
                FROM tasks t
                LEFT JOIN courses c ON c.id = t.course_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
                WHERE t.user_id = ? AND t.deleted_at IS NULL AND t.status != 'done'
                ORDER BY t.deadline ASC, t.id ASC
                LIMIT 5`,
          args: [req.user.id],
        }),
      ]);

    const statsRow = statsResult.rows[0] || {};
    const totalTugas = Number(statsRow.total_tugas ?? 0);
    const belumSelesai = Number(statsRow.belum_selesai ?? 0);
    const terlambat = Number(statsRow.terlambat ?? 0);
    const selesai = Number(statsRow.selesai ?? 0);
    const persenSelesai =
      totalTugas === 0 ? 0 : Math.round((selesai / totalTugas) * 100);

    const coursesRow = coursesResult.rows[0] || {};
    const totalMatkulAktif = Number(coursesRow.total_matkul_aktif ?? 0);
    const totalSks = Number(coursesRow.total_sks ?? 0);

    const jadwalHariIni = scheduleResult.rows.map((row) => ({
      id: Number(row.id),
      course_nama: row.course_nama,
      warna: row.warna,
      jam_mulai: row.jam_mulai,
      jam_selesai: row.jam_selesai,
      ruangan: row.ruangan ?? null,
      link_kelas: row.link_kelas ?? null,
    }));

    const deadlineTerdekat = tasksResult.rows.map((row) => ({
      id: Number(row.id),
      judul: row.judul,
      deadline: row.deadline,
      prioritas: row.prioritas,
      status: row.status,
      course_nama: row.course_nama ?? null,
      course_warna: row.course_warna ?? null,
    }));

    return ok(res, {
      total_tugas: totalTugas,
      belum_selesai: belumSelesai,
      terlambat,
      persen_selesai: persenSelesai,
      total_sks: totalSks,
      total_matkul_aktif: totalMatkulAktif,
      jadwal_hari_ini: jadwalHariIni,
      deadline_terdekat: deadlineTerdekat,
    });
  } catch (err) {
    return next(err);
  }
}
