import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { ensureMigrated } from './db/migrate.js';
import authRoutes from './routes/auth.routes.js';
import coursesRoutes from './routes/courses.routes.js';
import schedulesRoutes from './routes/schedules.routes.js';
import tasksRoutes from './routes/tasks.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import studyRoutes from './routes/study.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/security.js';
import { runScheduledDeadlineReminders } from './utils/reminders.js';
import { purgeExpiredSoftDeletedRecords } from './utils/cleanup.js';
import { fail, ok } from './utils/response.js';

const app = express();

function parseAllowedOrigins(rawOrigin) {
  return String(rawOrigin || '')
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function isTimingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

app.disable('x-powered-by');
app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const allowed = parseAllowedOrigins(env.clientOrigin);
      const normalized = origin.replace(/\/$/, '');
      if (allowed.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: '100kb' }));

// Endpoint pemeriksaan kesehatan server (publik untuk verifikasi setup)
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true });
});

// Pastikan skema database selalu mutakhir (idempoten, di-cache sekali per cold start)
app.use('/api', async (req, res, next) => {
  try {
    await ensureMigrated();
    return next();
  } catch (err) {
    return next(err);
  }
});

// Endpoint cron pengingat deadline harian (untuk Vercel Cron / cron eksternal)
app.get('/api/cron/reminders', async (req, res, next) => {
  try {
    if (!env.cronSecret) {
      return fail(res, {
        status: 503,
        code: 'CRON_NOT_CONFIGURED',
        message: 'CRON_SECRET belum dikonfigurasi pada server.',
      });
    }

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const headerSecret =
      typeof req.headers['x-cron-secret'] === 'string'
        ? req.headers['x-cron-secret'].trim()
        : '';

    const candidate = bearerToken || headerSecret;
    if (!candidate || !isTimingSafeEqualStr(candidate, env.cronSecret)) {
      return fail(res, {
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Token cron tidak valid.',
      });
    }

    const [reminderResult, cleanupResult] = await Promise.all([
      runScheduledDeadlineReminders(),
      purgeExpiredSoftDeletedRecords(),
    ]);
    return ok(res, { ...reminderResult, cleanup: cleanupResult });
  } catch (err) {
    return next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/courses', coursesRoutes);
app.use('/api/schedules', schedulesRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/study', studyRoutes);

// Fallback 404 untuk route /api yang tidak tersedia
app.use('/api', (req, res) => {
  return fail(res, {
    status: 404,
    code: 'NOT_FOUND',
    message: 'Endpoint tidak ditemukan.',
  });
});

app.use(errorHandler);

export default app;
