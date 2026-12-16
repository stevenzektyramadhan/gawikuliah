import { createClient } from '@libsql/client';
import { env, assertDatabaseEnv } from '../config/env.js';

assertDatabaseEnv();

const clientConfig = {
  url: env.tursoDatabaseUrl,
};

// Tambahkan authToken hanya jika diisi (wajib untuk Turso cloud, kosong untuk file lokal)
if (env.tursoAuthToken) {
  clientConfig.authToken = env.tursoAuthToken;
}

export const db = createClient(clientConfig);

// Aktifkan foreign key constraint pada setiap koneksi libSQL/SQLite
await db.execute('PRAGMA foreign_keys = ON;');

export default db;
