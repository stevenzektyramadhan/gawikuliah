import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/client.js';
import { env, assertAuthEnv } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { ok } from '../utils/response.js';
import {
  isBrevoConfigured,
  sendPasswordResetEmail,
} from '../utils/email.js';

assertAuthEnv();

const BCRYPT_ROUNDS = 10;

function formatUser(row) {
  return {
    id: Number(row.id),
    nama: row.nama,
    email: row.email,
    email_reminders: Boolean(Number(row.email_reminders ?? 0)),
    created_at: row.created_at,
  };
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function getAppBaseUrl() {
  const firstOrigin = String(env.clientOrigin || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  return firstOrigin.replace(/\/$/, '');
}

export async function register(req, res, next) {
  try {
    const { nama, email, password } = req.body;

    const existing = await db.execute({
      sql: 'SELECT id FROM users WHERE email = ?',
      args: [email],
    });

    if (existing.rows.length > 0) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    let insertResult;
    try {
      insertResult = await db.execute({
        sql: 'INSERT INTO users (nama, email, password_hash) VALUES (?, ?, ?)',
        args: [nama, email, passwordHash],
      });
    } catch (dbErr) {
      // Tangani kondisi race condition jika email baru saja didaftarkan request lain
      if (dbErr?.message?.includes('UNIQUE constraint failed')) {
        throw new HttpError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar.');
      }
      throw dbErr;
    }

    const userId = Number(insertResult.lastInsertRowid);
    const created = await db.execute({
      sql: 'SELECT id, nama, email, email_reminders, created_at FROM users WHERE id = ?',
      args: [userId],
    });

    return ok(
      res,
      { user: formatUser(created.rows[0]) },
      { status: 201, message: 'Akun berhasil dibuat.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const result = await db.execute({
      sql: 'SELECT id, nama, email, email_reminders, password_hash, created_at FROM users WHERE email = ?',
      args: [email],
    });

    const userRow = result.rows[0];
    if (!userRow) {
      throw new HttpError(
        401,
        'INVALID_CREDENTIALS',
        'Email atau password salah.'
      );
    }

    const passwordMatches = await bcrypt.compare(
      password,
      userRow.password_hash
    );
    if (!passwordMatches) {
      throw new HttpError(
        401,
        'INVALID_CREDENTIALS',
        'Email atau password salah.'
      );
    }

    const token = jwt.sign(
      { sub: String(userRow.id), email: userRow.email },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    return ok(
      res,
      { token, user: formatUser(userRow) },
      { message: 'Login berhasil.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const result = await db.execute({
      sql: 'SELECT id, nama, email, email_reminders, created_at FROM users WHERE id = ?',
      args: [req.user.id],
    });

    const userRow = result.rows[0];
    if (!userRow) {
      throw new HttpError(
        401,
        'UNAUTHORIZED',
        'Sesi tidak valid. Silakan login kembali.'
      );
    }

    return ok(res, { user: formatUser(userRow) });
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { nama, email_reminders } = req.body;

    const current = await db.execute({
      sql: 'SELECT id, email_reminders FROM users WHERE id = ?',
      args: [req.user.id],
    });
    if (current.rows.length === 0) {
      throw new HttpError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const nextEmailReminders =
      email_reminders !== undefined
        ? email_reminders
          ? 1
          : 0
        : Number(current.rows[0].email_reminders ?? 0);

    await db.execute({
      sql: 'UPDATE users SET nama = ?, email_reminders = ? WHERE id = ?',
      args: [nama, nextEmailReminders, req.user.id],
    });

    const updated = await db.execute({
      sql: 'SELECT id, nama, email, email_reminders, created_at FROM users WHERE id = ?',
      args: [req.user.id],
    });

    return ok(
      res,
      { user: formatUser(updated.rows[0]) },
      { message: 'Profil berhasil diperbarui.' }
    );
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { current_password, new_password } = req.body;

    const result = await db.execute({
      sql: 'SELECT id, password_hash FROM users WHERE id = ?',
      args: [req.user.id],
    });

    const userRow = result.rows[0];
    if (!userRow) {
      throw new HttpError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const matches = await bcrypt.compare(
      current_password,
      userRow.password_hash
    );
    if (!matches) {
      throw new HttpError(
        400,
        'INVALID_PASSWORD',
        'Password saat ini tidak sesuai.'
      );
    }

    if (current_password === new_password) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Password baru harus berbeda dari password saat ini.'
      );
    }

    const nextHash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
    await db.execute({
      sql: 'UPDATE users SET password_hash = ? WHERE id = ?',
      args: [nextHash, req.user.id],
    });

    return ok(res, { updated: true }, { message: 'Password berhasil diubah.' });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAccount(req, res, next) {
  try {
    const { password } = req.body;

    const result = await db.execute({
      sql: 'SELECT id, password_hash FROM users WHERE id = ?',
      args: [req.user.id],
    });

    const userRow = result.rows[0];
    if (!userRow) {
      throw new HttpError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const matches = await bcrypt.compare(password, userRow.password_hash);
    if (!matches) {
      throw new HttpError(
        400,
        'INVALID_PASSWORD',
        'Password konfirmasi tidak sesuai.'
      );
    }

    await db.batch(
      [
        {
          sql: 'DELETE FROM subtasks WHERE task_id IN (SELECT id FROM tasks WHERE user_id = ?)',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM tasks WHERE user_id = ?',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM schedules WHERE course_id IN (SELECT id FROM courses WHERE user_id = ?)',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM courses WHERE user_id = ?',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM pomodoro_sessions WHERE user_id = ?',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM study_notes WHERE user_id = ?',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM password_resets WHERE user_id = ?',
          args: [req.user.id],
        },
        {
          sql: 'DELETE FROM users WHERE id = ?',
          args: [req.user.id],
        },
      ],
      'write'
    );

    return ok(res, { deleted: true }, { message: 'Akun berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;

    if (env.nodeEnv === 'production' && !isBrevoConfigured()) {
      console.error(
        'Konfigurasi Brevo belum tersedia di mode produksi untuk reset password.'
      );
      throw new HttpError(
        503,
        'EMAIL_SERVICE_UNAVAILABLE',
        'Layanan pengiriman email reset password sedang tidak aktif. Silakan coba beberapa saat lagi.'
      );
    }

    const result = await db.execute({
      sql: 'SELECT id, nama, email FROM users WHERE email = ?',
      args: [email],
    });

    const userRow = result.rows[0];
    let devResetToken = null;
    let emailFallback = false;

    if (userRow) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = hashResetToken(rawToken);

      await db.batch(
        [
          {
            sql: "UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL",
            args: [userRow.id],
          },
          {
            sql: "INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, datetime('now', '+30 minutes'))",
            args: [userRow.id, tokenHash],
          },
        ],
        'write'
      );

      if (isBrevoConfigured()) {
        const resetUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
        try {
          await sendPasswordResetEmail({
            toEmail: userRow.email,
            toName: userRow.nama,
            resetUrl,
          });
        } catch (emailErr) {
          console.error(
            'Gagal mengirim email reset password via Brevo:',
            emailErr.message
          );
          if (env.nodeEnv !== 'production') {
            devResetToken = rawToken;
            emailFallback = true;
          } else {
            throw new HttpError(
              502,
              'EMAIL_SERVICE_ERROR',
              'Layanan pengiriman email sedang bermasalah. Silakan coba beberapa saat lagi.'
            );
          }
        }
      } else if (env.nodeEnv !== 'production') {
        devResetToken = rawToken;
      }
    }

    const responseData = { requested: true };
    if (devResetToken) {
      // Hanya dikembalikan di mode non-produksi ketika Brevo belum aktif atau gagal kirim
      responseData.dev_reset_token = devResetToken;
      if (emailFallback) {
        responseData.email_fallback = true;
      }
    }

    return ok(res, responseData, {
      message:
        'Jika emailmu terdaftar, tautan reset password telah dikirim (berlaku 30 menit).',
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const tokenHash = hashResetToken(token);

    const result = await db.execute({
      sql: `SELECT id, user_id
            FROM password_resets
            WHERE token_hash = ?
              AND used_at IS NULL
              AND expires_at > datetime('now')
            ORDER BY id DESC
            LIMIT 1`,
      args: [tokenHash],
    });

    const resetRow = result.rows[0];
    if (!resetRow) {
      throw new HttpError(
        400,
        'INVALID_RESET_TOKEN',
        'Tautan atau kode reset password tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.'
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    await db.batch(
      [
        {
          sql: 'UPDATE users SET password_hash = ? WHERE id = ?',
          args: [passwordHash, resetRow.user_id],
        },
        {
          sql: "UPDATE password_resets SET used_at = datetime('now') WHERE id = ?",
          args: [resetRow.id],
        },
      ],
      'write'
    );

    return ok(
      res,
      { reset: true },
      { message: 'Password berhasil diatur ulang. Silakan masuk kembali.' }
    );
  } catch (err) {
    return next(err);
  }
}
