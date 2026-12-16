import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  tursoDatabaseUrl: process.env.TURSO_DATABASE_URL || '',
  tursoAuthToken: process.env.TURSO_AUTH_TOKEN || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || '',
  brevoSenderName: process.env.BREVO_SENDER_NAME || 'GawiKuliah',
  cronSecret: process.env.CRON_SECRET || '',
};

// Memastikan konfigurasi koneksi database tersedia sebelum membuat client libSQL
export function assertDatabaseEnv() {
  if (!env.tursoDatabaseUrl) {
    throw new Error('TURSO_DATABASE_URL belum diatur di server/.env.');
  }

  if (!env.tursoDatabaseUrl.startsWith('file:') && !env.tursoAuthToken) {
    throw new Error('TURSO_AUTH_TOKEN wajib diisi untuk koneksi Turso cloud.');
  }
}

// Memastikan JWT_SECRET tersedia dan cukup kuat sebelum menangani autentikasi
export function assertAuthEnv() {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET wajib diatur di server/.env dengan panjang minimal 32 karakter.');
  }
}
