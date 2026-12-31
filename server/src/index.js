import app from './app.js';
import { env } from './config/env.js';
import { ensureMigrated } from './db/migrate.js';
import { startReminderScheduler } from './utils/reminders.js';

app.listen(env.port, () => {
  console.info(`Server GawiKuliah berjalan di http://localhost:${env.port}`);
  ensureMigrated().catch((err) => {
    console.error('Gagal migrasi awal database:', err);
  });
  startReminderScheduler();
});
