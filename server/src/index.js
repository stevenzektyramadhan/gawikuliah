import app from './app.js';
import { env } from './config/env.js';
import { startReminderScheduler } from './utils/reminders.js';

app.listen(env.port, () => {
  console.info(`Server GawiKuliah berjalan di http://localhost:${env.port}`);
  startReminderScheduler();
});
