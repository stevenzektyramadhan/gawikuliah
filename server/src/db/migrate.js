import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { db } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const COLUMN_MIGRATIONS = [
  {
    table: 'users',
    column: 'email_reminders',
    alterSql: 'ALTER TABLE users ADD COLUMN email_reminders INTEGER NOT NULL DEFAULT 0',
  },
  {
    table: 'courses',
    column: 'semester',
    alterSql: 'ALTER TABLE courses ADD COLUMN semester TEXT',
  },
  {
    table: 'courses',
    column: 'is_archived',
    alterSql: 'ALTER TABLE courses ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0',
  },
  {
    table: 'courses',
    column: 'hadir_count',
    alterSql: 'ALTER TABLE courses ADD COLUMN hadir_count INTEGER NOT NULL DEFAULT 0',
  },
  {
    table: 'courses',
    column: 'tidak_hadir_count',
    alterSql: 'ALTER TABLE courses ADD COLUMN tidak_hadir_count INTEGER NOT NULL DEFAULT 0',
  },
  {
    table: 'courses',
    column: 'target_pertemuan',
    alterSql: 'ALTER TABLE courses ADD COLUMN target_pertemuan INTEGER NOT NULL DEFAULT 14',
  },
  {
    table: 'courses',
    column: 'nilai_huruf',
    alterSql: 'ALTER TABLE courses ADD COLUMN nilai_huruf TEXT',
  },
  {
    table: 'courses',
    column: 'nilai_angka',
    alterSql: 'ALTER TABLE courses ADD COLUMN nilai_angka REAL',
  },
  {
    table: 'schedules',
    column: 'link_kelas',
    alterSql: 'ALTER TABLE schedules ADD COLUMN link_kelas TEXT',
  },
  {
    table: 'tasks',
    column: 'reminder_sent_at',
    alterSql: 'ALTER TABLE tasks ADD COLUMN reminder_sent_at TEXT',
  },
];

async function ensureColumns(targetDb) {
  const columnsByTable = new Map();

  for (const item of COLUMN_MIGRATIONS) {
    if (!columnsByTable.has(item.table)) {
      const info = await targetDb.execute(`PRAGMA table_info(${item.table})`);
      columnsByTable.set(
        item.table,
        new Set(info.rows.map((row) => String(row.name)))
      );
    }

    const existingColumns = columnsByTable.get(item.table);
    if (!existingColumns.has(item.column)) {
      await targetDb.execute(item.alterSql);
      existingColumns.add(item.column);
    }
  }
}

export async function runMigration(targetDb = db) {
  const schemaPath = path.resolve(__dirname, './schema.sql');
  const sql = await readFile(schemaPath, 'utf8');

  await targetDb.executeMultiple(sql);
  await ensureColumns(targetDb);

  const result = await targetDb.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  );
  return result.rows.map((row) => row.name);
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  try {
    const tables = await runMigration();
    console.info(`Migrasi database selesai. Tabel aktif: ${tables.join(', ')}`);
  } catch (err) {
    console.error('Migrasi database gagal:', err);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}
