import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'planner-kuliah-test-'));
const tempDbPath = path.join(tempDir, 'test.db');

process.env.TURSO_DATABASE_URL = `file:${tempDbPath}`;
process.env.TURSO_AUTH_TOKEN = '';
process.env.JWT_SECRET = 'planner-kuliah-test-secret-minimum-32-chars';
process.env.JWT_EXPIRES_IN = '1d';
process.env.NODE_ENV = 'test';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.BREVO_API_KEY = '';
process.env.BREVO_SENDER_EMAIL = '';
process.env.CRON_SECRET = '';

const { runMigration } = await import('../src/db/migrate.js');
const { db } = await import('../src/db/client.js');
const { env } = await import('../src/config/env.js');
const { sendPasswordResetEmail, sendDeadlineReminderEmail } = await import(
  '../src/utils/email.js'
);
const { purgeExpiredSoftDeletedRecords } = await import(
  '../src/utils/cleanup.js'
);
const { default: app } = await import('../src/app.js');
const { authRateLimiter } = await import('../src/routes/auth.routes.js');

await runMigration(db);

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  db.close();
  await fs.rm(tempDir, { recursive: true, force: true });
});

async function request(endpoint, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json();
  return { status: res.status, headers: res.headers, payload };
}

test('GET /api/health returns 200 and security headers', async () => {
  const res = await request('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.payload.success, true);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('Auth flow: register, duplicate 409, login, profile update, change password, forgot/reset password', async () => {
  authRateLimiter.reset();

  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      nama: 'Budi Santoso',
      email: 'Budi@Example.com',
      password: 'password123',
    },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.payload.data.user.email, 'budi@example.com');
  assert.equal(reg.payload.data.user.password_hash, undefined);

  const dup = await request('/api/auth/register', {
    method: 'POST',
    body: {
      nama: 'Budi Lain',
      email: 'budi@example.com',
      password: 'password123',
    },
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.payload.error.code, 'EMAIL_EXISTS');

  const wrongLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'budi@example.com', password: 'wrongpassword' },
  });
  assert.equal(wrongLogin.status, 401);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'budi@example.com', password: 'password123' },
  });
  assert.equal(login.status, 200);
  const token = login.payload.data.token;
  assert.ok(token);

  const profileRes = await request('/api/auth/profile', {
    method: 'PUT',
    token,
    body: { nama: 'Budi Updated' },
  });
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.payload.data.user.nama, 'Budi Updated');

  const changePassRes = await request('/api/auth/password', {
    method: 'PUT',
    token,
    body: { current_password: 'password123', new_password: 'newpassword123' },
  });
  assert.equal(changePassRes.status, 200);

  const forgotRes = await request('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: 'budi@example.com' },
  });
  assert.equal(forgotRes.status, 200);
  const resetToken = forgotRes.payload.data.dev_reset_token;
  assert.ok(resetToken);

  const resetRes = await request('/api/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, password: 'resetpassword123' },
  });
  assert.equal(resetRes.status, 200);

  // Token tidak bisa dipakai dua kali
  const reuseRes = await request('/api/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, password: 'anotherpassword' },
  });
  assert.equal(reuseRes.status, 400);

  const loginAfterReset = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'budi@example.com', password: 'resetpassword123' },
  });
  assert.equal(loginAfterReset.status, 200);
});

test('Courses, Schedules (conflict + link_kelas), Tasks + Subtasks, Dashboard & User Isolation', async () => {
  authRateLimiter.reset();

  await request('/api/auth/register', {
    method: 'POST',
    body: { nama: 'Siti', email: 'siti@example.com', password: 'password123' },
  });
  await request('/api/auth/register', {
    method: 'POST',
    body: { nama: 'Andi', email: 'andi@example.com', password: 'password123' },
  });

  const sitiLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'siti@example.com', password: 'password123' },
  });
  const andiLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'andi@example.com', password: 'password123' },
  });

  const sitiToken = sitiLogin.payload.data.token;
  const andiToken = andiLogin.payload.data.token;

  // Buat mata kuliah dengan semester dan target pertemuan
  const courseCreate = await request('/api/courses', {
    method: 'POST',
    token: sitiToken,
    body: {
      nama: 'Pemrograman Web',
      sks: 3,
      dosen: 'Dr. Rina',
      warna: '#4F46E5',
      semester: '2026/2027 Ganjil',
      target_pertemuan: 14,
    },
  });
  assert.equal(courseCreate.status, 201);
  const courseId = courseCreate.payload.data.course.id;
  assert.equal(courseCreate.payload.data.course.semester, '2026/2027 Ganjil');

  // Catat kehadiran
  const attRes = await request(`/api/courses/${courseId}/attendance`, {
    method: 'PATCH',
    token: sitiToken,
    body: { action: 'hadir' },
  });
  assert.equal(attRes.status, 200);
  assert.equal(attRes.payload.data.course.hadir_count, 1);

  // Isolasi data: Andi tidak bisa melihat/mengubah mata kuliah Siti
  const andiRead = await request(`/api/courses/${courseId}`, {
    token: andiToken,
  });
  assert.equal(andiRead.status, 404);

  // Jadwal + deteksi bentrok + link_kelas
  const sched1 = await request('/api/schedules', {
    method: 'POST',
    token: sitiToken,
    body: {
      course_id: courseId,
      hari: 3, // Rabu (2026-12-16 adalah Rabu)
      jam_mulai: '08:00',
      jam_selesai: '10:00',
      ruangan: 'Lab 2',
      link_kelas: 'https://meet.google.com/abc-defg-hij',
    },
  });
  assert.equal(sched1.status, 201);
  assert.equal(
    sched1.payload.data.schedule.link_kelas,
    'https://meet.google.com/abc-defg-hij'
  );

  const schedConflict = await request('/api/schedules', {
    method: 'POST',
    token: sitiToken,
    body: {
      course_id: courseId,
      hari: 3,
      jam_mulai: '09:30',
      jam_selesai: '11:00',
      ruangan: 'Lab 3',
    },
  });
  assert.equal(schedConflict.status, 409);
  assert.equal(schedConflict.payload.error.code, 'SCHEDULE_CONFLICT');

  // Tugas dengan sub-tugas
  const taskCreate = await request('/api/tasks', {
    method: 'POST',
    token: sitiToken,
    body: {
      judul: 'Proyek Akhir Web',
      deskripsi: 'Buat REST API dan frontend React',
      course_id: courseId,
      deadline: '2026-12-20 23:59',
      prioritas: 'tinggi',
      subtasks: ['Setup database', 'Buat autentikasi'],
    },
  });
  assert.equal(taskCreate.status, 201);
  const task = taskCreate.payload.data.task;
  assert.equal(task.subtasks.length, 2);
  assert.equal(task.subtasks[0].is_done, false);

  // Toggle subtask pertama
  const subToggle = await request(
    `/api/tasks/${task.id}/subtasks/${task.subtasks[0].id}`,
    {
      method: 'PATCH',
      token: sitiToken,
      body: { is_done: true },
    }
  );
  assert.equal(subToggle.status, 200);
  assert.equal(subToggle.payload.data.task.subtasks[0].is_done, true);

  // Dashboard summary mengembalikan total_sks & jadwal_hari_ini
  const dash = await request('/api/dashboard/summary?now=2026-12-16%2009:00', {
    token: sitiToken,
  });
  assert.equal(dash.status, 200);
  assert.equal(dash.payload.data.total_sks, 3);
  assert.equal(dash.payload.data.total_matkul_aktif, 1);
  assert.equal(dash.payload.data.jadwal_hari_ini.length, 1);
  assert.equal(dash.payload.data.deadline_terdekat.length, 1);

  // Arsipkan mata kuliah -> jadwal tidak tampil di jadwal aktif & total_sks jadi 0
  const archiveRes = await request(`/api/courses/${courseId}/archive`, {
    method: 'PATCH',
    token: sitiToken,
    body: { is_archived: true },
  });
  assert.equal(archiveRes.status, 200);
  assert.equal(archiveRes.payload.data.course.is_archived, true);

  const dashAfterArchive = await request(
    '/api/dashboard/summary?now=2026-12-16%2009:00',
    { token: sitiToken }
  );
  assert.equal(dashAfterArchive.payload.data.total_sks, 0);
  assert.equal(dashAfterArchive.payload.data.jadwal_hari_ini.length, 0);
});

test('Rate limiter blocks excessive auth attempts with 429 and deleteAccount cleans user', async () => {
  authRateLimiter.reset();

  for (let i = 0; i < 30; i += 1) {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'nonexistent@example.com', password: 'wrong' },
    });
    assert.equal(res.status, 401);
  }

  const blocked = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'nonexistent@example.com', password: 'wrong' },
  });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.payload.error.code, 'TOO_MANY_REQUESTS');

  authRateLimiter.reset();

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'andi@example.com', password: 'password123' },
  });
  assert.equal(login.status, 200);

  const del = await request('/api/auth/me', {
    method: 'DELETE',
    token: login.payload.data.token,
    body: { password: 'password123' },
  });
  assert.equal(del.status, 200);

  const afterDel = await request('/api/auth/me', {
    token: login.payload.data.token,
  });
  assert.equal(afterDel.status, 401);
});

test('Brevo transactional email helper sends formatted payload and escapes HTML', async () => {
  const prevKey = env.brevoApiKey;
  const prevSender = env.brevoSenderEmail;
  env.brevoApiKey = 'xkeysib-test-key';
  env.brevoSenderEmail = 'noreply@kampus.ac.id';

  let capturedUrl = '';
  let capturedOptions = null;

  try {
    const res = await sendPasswordResetEmail(
      {
        toEmail: 'budi@example.com',
        toName: '<Budi>',
        resetUrl: 'http://localhost:5173/reset-password?token=abc123',
      },
      async (url, options) => {
        capturedUrl = url;
        capturedOptions = options;
        return new Response(JSON.stringify({ messageId: '<msg-1>' }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        });
      }
    );

    assert.equal(capturedUrl, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(capturedOptions.method, 'POST');
    assert.equal(capturedOptions.headers['api-key'], 'xkeysib-test-key');

    const sentBody = JSON.parse(capturedOptions.body);
    assert.equal(sentBody.sender.email, 'noreply@kampus.ac.id');
    assert.equal(sentBody.to[0].email, 'budi@example.com');
    assert.match(sentBody.htmlContent, /&lt;Budi&gt;/);
    assert.doesNotMatch(sentBody.htmlContent, /<Budi>/);
    assert.equal(res.sent, true);
    assert.equal(res.messageId, '<msg-1>');
  } finally {
    env.brevoApiKey = prevKey;
    env.brevoSenderEmail = prevSender;
  }
});

test('Cron reminder endpoint requires CRON_SECRET and accepts Bearer auth', async () => {
  const prevCron = env.cronSecret;

  try {
    env.cronSecret = '';
    const unconfigured = await request('/api/cron/reminders');
    assert.equal(unconfigured.status, 503);

    env.cronSecret = 'super-secret-cron-token';
    const missingAuth = await request('/api/cron/reminders');
    assert.equal(missingAuth.status, 401);

    const wrongRes = await fetch(`${baseUrl}/api/cron/reminders`, {
      headers: { Authorization: 'Bearer wrong-token' },
    });
    assert.equal(wrongRes.status, 401);

    const okRes = await request('/api/cron/reminders', {
      token: 'super-secret-cron-token',
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.payload.success, true);
  } finally {
    env.cronSecret = prevCron;
  }
});

test('Course grades, Study Notes & Pomodoro, Task pagination, and Email reminders', async () => {
  authRateLimiter.reset();

  await request('/api/auth/register', {
    method: 'POST',
    body: { nama: 'Dewi', email: 'dewi@example.com', password: 'password123' },
  });
  await request('/api/auth/register', {
    method: 'POST',
    body: { nama: 'Raka', email: 'raka@example.com', password: 'password123' },
  });

  const dewiLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'dewi@example.com', password: 'password123' },
  });
  const rakaLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'raka@example.com', password: 'password123' },
  });

  const dewiToken = dewiLogin.payload.data.token;
  const rakaToken = rakaLogin.payload.data.token;

  // Toggle email reminders preference
  const prefRes = await request('/api/auth/profile', {
    method: 'PUT',
    token: dewiToken,
    body: { nama: 'Dewi Lestari', email_reminders: true },
  });
  assert.equal(prefRes.status, 200);
  assert.equal(prefRes.payload.data.user.email_reminders, true);

  // Create course & set grade
  const courseRes = await request('/api/courses', {
    method: 'POST',
    token: dewiToken,
    body: {
      nama: 'Algoritma',
      sks: 4,
      semester: '2026/2027 Ganjil',
      warna: '#0891B2',
    },
  });
  assert.equal(courseRes.status, 201);
  const courseId = courseRes.payload.data.course.id;

  const gradeRes = await request(`/api/courses/${courseId}/grade`, {
    method: 'PATCH',
    token: dewiToken,
    body: { nilai_huruf: 'A', nilai_angka: 92 },
  });
  assert.equal(gradeRes.status, 200);
  assert.equal(gradeRes.payload.data.course.nilai_huruf, 'A');
  assert.equal(gradeRes.payload.data.course.nilai_angka, 92);

  // Study notes CRUD & isolation
  const noteCreate = await request('/api/study/notes', {
    method: 'POST',
    token: dewiToken,
    body: {
      course_id: courseId,
      judul: 'Ringkasan Sorting',
      isi: 'Merge sort memiliki kompleksitas O(n log n).',
    },
  });
  assert.equal(noteCreate.status, 201);
  const noteId = noteCreate.payload.data.note.id;

  const rakaEditNote = await request(`/api/study/notes/${noteId}`, {
    method: 'PUT',
    token: rakaToken,
    body: { judul: 'Hack', isi: 'Nope' },
  });
  assert.equal(rakaEditNote.status, 404);

  const noteUpdate = await request(`/api/study/notes/${noteId}`, {
    method: 'PUT',
    token: dewiToken,
    body: {
      course_id: courseId,
      judul: 'Ringkasan Sorting v2',
      isi: 'Quick sort rata-rata O(n log n).',
    },
  });
  assert.equal(noteUpdate.status, 200);
  assert.equal(noteUpdate.payload.data.note.judul, 'Ringkasan Sorting v2');

  // Pomodoro session tracking
  const pomoCreate = await request('/api/study/pomodoro', {
    method: 'POST',
    token: dewiToken,
    body: {
      course_id: courseId,
      durasi_menit: 25,
      mode: 'focus',
    },
  });
  assert.equal(pomoCreate.status, 201);

  const pomoList = await request('/api/study/pomodoro', { token: dewiToken });
  assert.equal(pomoList.status, 200);
  assert.equal(pomoList.payload.data.stats.total_focus_sessions, 1);
  assert.equal(pomoList.payload.data.stats.total_focus_minutes, 25);

  // Create 3 tasks and test pagination
  for (let i = 1; i <= 3; i += 1) {
    await request('/api/tasks', {
      method: 'POST',
      token: dewiToken,
      body: {
        judul: `Tugas ${i}`,
        course_id: courseId,
        deadline: `2026-12-16 1${i}:00`,
        prioritas: 'sedang',
      },
    });
  }

  const page1 = await request('/api/tasks?page=1&limit=2', { token: dewiToken });
  assert.equal(page1.status, 200);
  assert.equal(page1.payload.data.tasks.length, 2);
  assert.equal(page1.payload.data.pagination.total, 3);
  assert.equal(page1.payload.data.pagination.total_pages, 2);

  const page2 = await request('/api/tasks?page=2&limit=2', { token: dewiToken });
  assert.equal(page2.status, 200);
  assert.equal(page2.payload.data.tasks.length, 1);

  // Reminder preview endpoint (Brevo env kosong di test)
  const remRes = await request('/api/tasks/send-reminders', {
    method: 'POST',
    token: dewiToken,
    body: { now: '2026-12-16 09:00' },
  });
  assert.equal(remRes.status, 200);
  assert.equal(remRes.payload.data.count, 3);

  // Test sendDeadlineReminderEmail payload escaping
  const prevKey = env.brevoApiKey;
  const prevSender = env.brevoSenderEmail;
  env.brevoApiKey = 'xkeysib-test-key';
  env.brevoSenderEmail = 'noreply@kampus.ac.id';
  try {
    let sentBody = null;
    await sendDeadlineReminderEmail(
      {
        toEmail: 'dewi@example.com',
        toName: 'Dewi',
        tasks: [
          {
            judul: '<Script>Tugas</Script>',
            course_nama: 'Algoritma',
            deadline: '2026-12-16 11:00',
          },
        ],
      },
      async (_url, opts) => {
        sentBody = JSON.parse(opts.body);
        return new Response(JSON.stringify({ messageId: '<rem-1>' }), {
          status: 201,
        });
      }
    );
    assert.match(sentBody.htmlContent, /&lt;Script&gt;Tugas&lt;\/Script&gt;/);
  } finally {
    env.brevoApiKey = prevKey;
    env.brevoSenderEmail = prevSender;
  }
});

test('Password reset hardening: expired token rejected and production fails closed without Brevo', async () => {
  authRateLimiter.reset();

  // Expired reset token returns 400 INVALID_RESET_TOKEN
  const forgotRes = await request('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: 'dewi@example.com' },
  });
  assert.equal(forgotRes.status, 200);
  const expiredToken = forgotRes.payload.data.dev_reset_token;
  assert.ok(expiredToken);

  await db.execute({
    sql: "UPDATE password_resets SET expires_at = datetime('now', '-1 minute')",
    args: [],
  });

  const expiredRes = await request('/api/auth/reset-password', {
    method: 'POST',
    body: { token: expiredToken, password: 'newpassword999' },
  });
  assert.equal(expiredRes.status, 400);
  assert.equal(expiredRes.payload.error.code, 'INVALID_RESET_TOKEN');

  // Production without Brevo returns 503 instead of silently claiming success
  const prevNodeEnv = env.nodeEnv;
  const prevKey = env.brevoApiKey;
  const prevSender = env.brevoSenderEmail;
  env.nodeEnv = 'production';
  env.brevoApiKey = '';
  env.brevoSenderEmail = '';
  try {
    const prodRes = await request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'dewi@example.com' },
    });
    assert.equal(prodRes.status, 503);
    assert.equal(prodRes.payload.error.code, 'EMAIL_SERVICE_UNAVAILABLE');
  } finally {
    env.nodeEnv = prevNodeEnv;
    env.brevoApiKey = prevKey;
    env.brevoSenderEmail = prevSender;
  }
});

test('Soft-delete, query isolation, restore, conflict checks, cross-user isolation, and 30-day purge', async () => {
  authRateLimiter.reset();

  await request('/api/auth/register', {
    method: 'POST',
    body: { nama: 'Lina', email: 'lina@example.com', password: 'password123' },
  });
  await request('/api/auth/register', {
    method: 'POST',
    body: { nama: 'Tono', email: 'tono@example.com', password: 'password123' },
  });

  const linaLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'lina@example.com', password: 'password123' },
  });
  const tonoLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'tono@example.com', password: 'password123' },
  });

  const linaToken = linaLogin.payload.data.token;
  const tonoToken = tonoLogin.payload.data.token;

  const courseA = (
    await request('/api/courses', {
      method: 'POST',
      token: linaToken,
      body: { nama: 'Jaringan Komputer', sks: 3, warna: '#0891B2' },
    })
  ).payload.data.course;

  const courseB = (
    await request('/api/courses', {
      method: 'POST',
      token: linaToken,
      body: { nama: 'Sistem Operasi', sks: 3, warna: '#4F46E5' },
    })
  ).payload.data.course;

  const sched = (
    await request('/api/schedules', {
      method: 'POST',
      token: linaToken,
      body: {
        course_id: courseA.id,
        hari: 3,
        jam_mulai: '08:00',
        jam_selesai: '10:00',
        ruangan: 'R101',
      },
    })
  ).payload.data.schedule;

  const task = (
    await request('/api/tasks', {
      method: 'POST',
      token: linaToken,
      body: {
        judul: 'Laporan Subnetting',
        course_id: courseA.id,
        deadline: '2026-12-16 12:00',
        prioritas: 'tinggi',
        subtasks: ['Hitung CIDR', 'Tulis kesimpulan'],
      },
    })
  ).payload.data.task;

  const note = (
    await request('/api/study/notes', {
      method: 'POST',
      token: linaToken,
      body: {
        course_id: courseA.id,
        judul: 'Catatan TCP/IP',
        isi: 'Three-way handshake: SYN, SYN-ACK, ACK.',
      },
    })
  ).payload.data.note;

  // 1) Soft-delete task -> hidden everywhere, restore brings back task + subtasks
  const delTask = await request(`/api/tasks/${task.id}`, {
    method: 'DELETE',
    token: linaToken,
  });
  assert.equal(delTask.status, 200);
  assert.equal(
    (await request(`/api/tasks/${task.id}`, { token: linaToken })).status,
    404
  );
  assert.equal(
    (await request('/api/tasks', { token: linaToken })).payload.data.tasks
      .length,
    0
  );
  assert.equal(
    (
      await request('/api/dashboard/summary?now=2026-12-16%2009:00', {
        token: linaToken,
      })
    ).payload.data.total_tugas,
    0
  );
  assert.equal(
    (
      await request('/api/tasks/send-reminders', {
        method: 'POST',
        token: linaToken,
        body: { now: '2026-12-16 09:00' },
      })
    ).payload.data.count,
    0
  );

  // Isolasi: Tono tidak bisa restore tugas Lina
  assert.equal(
    (
      await request(`/api/tasks/${task.id}/restore`, {
        method: 'POST',
        token: tonoToken,
      })
    ).status,
    404
  );

  const restoredTask = await request(`/api/tasks/${task.id}/restore`, {
    method: 'POST',
    token: linaToken,
  });
  assert.equal(restoredTask.status, 200);
  assert.equal(restoredTask.payload.data.task.subtasks.length, 2);

  // 2) Soft-delete note -> hidden -> restore
  assert.equal(
    (
      await request(`/api/study/notes/${note.id}`, {
        method: 'DELETE',
        token: linaToken,
      })
    ).status,
    200
  );
  assert.equal(
    (await request('/api/study/notes', { token: linaToken })).payload.data.notes
      .length,
    0
  );
  assert.equal(
    (
      await request(`/api/study/notes/${note.id}/restore`, {
        method: 'POST',
        token: tonoToken,
      })
    ).status,
    404
  );
  assert.equal(
    (
      await request(`/api/study/notes/${note.id}/restore`, {
        method: 'POST',
        token: linaToken,
      })
    ).status,
    200
  );

  // 3) Soft-delete schedule -> slot free -> conflict returns 409 on restore
  assert.equal(
    (
      await request(`/api/schedules/${sched.id}`, {
        method: 'DELETE',
        token: linaToken,
      })
    ).status,
    200
  );
  assert.equal(
    (await request('/api/schedules', { token: linaToken })).payload.data
      .schedules.length,
    0
  );
  const replacementSched = (
    await request('/api/schedules', {
      method: 'POST',
      token: linaToken,
      body: {
        course_id: courseB.id,
        hari: 3,
        jam_mulai: '08:00',
        jam_selesai: '10:00',
        ruangan: 'R202',
      },
    })
  ).payload.data.schedule;
  assert.ok(replacementSched.id);

  assert.equal(
    (
      await request(`/api/schedules/${sched.id}/restore`, {
        method: 'POST',
        token: tonoToken,
      })
    ).status,
    404
  );

  const conflictRestore = await request(`/api/schedules/${sched.id}/restore`, {
    method: 'POST',
    token: linaToken,
  });
  assert.equal(conflictRestore.status, 409);
  assert.equal(conflictRestore.payload.error.code, 'SCHEDULE_CONFLICT');

  // Remove replacement, restore succeeds
  await request(`/api/schedules/${replacementSched.id}`, {
    method: 'DELETE',
    token: linaToken,
  });
  assert.equal(
    (
      await request(`/api/schedules/${sched.id}/restore`, {
        method: 'POST',
        token: linaToken,
      })
    ).status,
    200
  );

  // 4) Soft-delete course -> hides schedules, detaches task display -> restore re-links both
  assert.equal(
    (
      await request(`/api/courses/${courseA.id}`, {
        method: 'DELETE',
        token: linaToken,
      })
    ).status,
    200
  );
  assert.equal(
    (await request('/api/schedules', { token: linaToken })).payload.data
      .schedules.length,
    0
  );
  const taskWhileCourseDeleted = (
    await request(`/api/tasks/${task.id}`, { token: linaToken })
  ).payload.data.task;
  assert.equal(taskWhileCourseDeleted.course_id, null);
  assert.equal(taskWhileCourseDeleted.course_nama, null);

  assert.equal(
    (
      await request(`/api/courses/${courseA.id}/restore`, {
        method: 'POST',
        token: tonoToken,
      })
    ).status,
    404
  );
  const restoredCourse = await request(`/api/courses/${courseA.id}/restore`, {
    method: 'POST',
    token: linaToken,
  });
  assert.equal(restoredCourse.status, 200);
  assert.equal(restoredCourse.payload.data.restored_schedules, 1);

  const taskAfterCourseRestored = (
    await request(`/api/tasks/${task.id}`, { token: linaToken })
  ).payload.data.task;
  assert.equal(taskAfterCourseRestored.course_id, courseA.id);
  assert.equal(taskAfterCourseRestored.course_nama, 'Jaringan Komputer');

  // 5) Permanent cleanup removes records older than 30 days, preserves recent soft-deletes
  await request(`/api/tasks/${task.id}`, {
    method: 'DELETE',
    token: linaToken,
  });
  await request(`/api/study/notes/${note.id}`, {
    method: 'DELETE',
    token: linaToken,
  });

  await db.execute({
    sql: "UPDATE tasks SET deleted_at = datetime('now', '-31 days') WHERE id = ?",
    args: [task.id],
  });

  const purgeRes = await purgeExpiredSoftDeletedRecords(30);
  assert.equal(purgeRes.purged_tasks, 1);
  assert.equal(purgeRes.purged_notes, 0);

  // Old task permanently gone (restore returns 404), recent note still restorable
  assert.equal(
    (
      await request(`/api/tasks/${task.id}/restore`, {
        method: 'POST',
        token: linaToken,
      })
    ).status,
    404
  );
  assert.equal(
    (
      await request(`/api/study/notes/${note.id}/restore`, {
        method: 'POST',
        token: linaToken,
      })
    ).status,
    200
  );
});
