# GawiKuliah

Aplikasi web dinamis untuk mahasiswa mengelola mata kuliah, jadwal kuliah mingguan, tugas beserta deadline-nya, kalkulator IPK/IPS, catatan belajar, dan sesi fokus Pomodoro dalam satu tempat.

## Fitur Utama
- **Autentikasi & Akun**: Register, login JWT, halaman Profil (`/profile`) untuk ubah nama, ganti password, hapus akun permanen, serta alur **Lupa / Reset Password** melalui **Brevo Transactional Email API v3** (dengan fallback token lokal saat Brevo belum dikonfigurasi di mode non-produksi).
- **Mata Kuliah (`/courses`)**: CRUD mata kuliah (SKS 1–6, dosen, warna preset), filter semester, arsip mata kuliah (`is_archived`), nilai huruf (`A`–`E`), dan pelacakan kehadiran (`+ Hadir`, `+ Absen`, `Reset`, serta sisa jatah absen 75%).
- **Jadwal Mingguan (`/schedule`)**: Grid 7 kolom (desktop) & tab per hari (HP), deteksi jadwal bentrok (`409 SCHEDULE_CONFLICT`), `link_kelas`, ekspor kalender ke file `.ics`, dan mode cetak/PDF.
- **Tugas & Deadline (`/tasks`)**: CRUD tugas, status satu klik (`Belum` / `Dikerjakan` / `Selesai`), hitung mundur real-time dengan badge warna, pencarian debounce 300ms, filter & pengurutan, pagination, sub-tugas (checklist), tampilan **Daftar / Kanban / Kalender Bulanan**, pengingat email H-1 via Brevo, dan mode cetak/PDF.
- **IPK & Simulasi Nilai (`/grades`)**: Perhitungan IPK kumulatif, IPS per semester, ubah nilai langsung, dan kalkulator simulasi target nilai UAS.
- **Fokus & Catatan Belajar (`/study`)**: Pomodoro timer (Fokus 25 mnt / Istirahat 5 & 15 mnt) dengan ring progres melingkar, pencatatan riwayat sesi fokus, dan CRUD catatan belajar per mata kuliah.
- **Dashboard (`/dashboard`)**: Ringkasan total SKS aktif, statistik tugas, Quick Actions, jadwal hari ini dengan indikator kelas yang sedang berlangsung, deadline terdekat dengan tombol selesai cepat, dan panduan onboarding untuk pengguna baru.
- **Tampilan & PWA**: Mode terang/gelap, responsif 360px–1280px, notifikasi browser (Web Notifications API), serta dukungan PWA (`manifest.webmanifest`, `sw.js`).

## Tech Stack
- **Frontend (`client/`)**: React 18, Vite, React Router DOM, CSS biasa + CSS Variables.
- **Backend (`server/`)**: Node.js (ESM), Express, Zod, `bcryptjs`, `jsonwebtoken`, `@libsql/client`.
- **Database**: Turso (libSQL / SQLite).
- **Email**: Brevo Transactional Email API v3 (via `fetch` bawaan Node.js).

## Struktur Folder Utama
```text
gawikuliah/
├─ client/                 # Frontend React + Vite (siap deploy ke Vercel / Netlify)
├─ server/                 # Backend Express + libSQL (siap deploy ke Vercel / Render)
│  └─ api/index.js         # Entry point serverless Vercel
├─ render.yaml             # Blueprint deploy backend di Render
├─ .gitignore
└─ README.md
```

## Prasyarat
- Node.js (LTS, disarankan v20+) dan npm

## Instalasi & Menjalankan Secara Lokal

### 1. Siapkan Environment Variables
Salin file template `.env.example` menjadi `.env` di masing-masing folder:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
> Untuk pengembangan lokal sebelum memakai Turso cloud, isi `TURSO_DATABASE_URL=file:local.db` dan `TURSO_AUTH_TOKEN=` (kosong) di `server/.env`, serta isi `JWT_SECRET` minimal 32 karakter acak. Untuk terhubung ke Turso cloud, isi `TURSO_DATABASE_URL=libsql://...` dan `TURSO_AUTH_TOKEN=...`.

### 2. Jalankan Migrasi Database & Server (Backend)
```bash
cd server
npm install
npm run db:migrate
npm run dev
```
Server berjalan di `http://localhost:3000`. Migrasi akan membuat/memperbarui 8 tabel aktif: `courses, password_resets, pomodoro_sessions, schedules, study_notes, subtasks, tasks, users`.

### 3. Jalankan Client (Frontend)
Buka terminal baru:
```bash
cd client
npm install
npm run dev
```
Client berjalan di `http://localhost:5173` dengan proxy `/api` ke `http://localhost:3000`.

## Pengujian & Build
- **Backend (lint sintaks + test integrasi API)**:
  ```bash
  cd server
  npm run lint
  npm test
  ```
- **Frontend (unit test utilitas, test rendering komponen & build produksi)**:
  ```bash
  cd client
  npm test
  npm run build
  ```

## Deployment (Produksi)

### 1. Database (Turso Cloud)
1. Buat database di Turso (`turso db create gawikuliah`) lalu ambil URL (`libsql://...`) dan token (`turso db tokens create gawikuliah`).
2. Jalankan migrasi ke database produksi dari folder `server/`:
   ```bash
   TURSO_DATABASE_URL="libsql://..." TURSO_AUTH_TOKEN="..." npm run db:migrate
   ```

### 2. Backend (Vercel Serverless atau Render)
- **Opsi A — Deploy Backend di Vercel (`server/api/index.js` & `server/vercel.json`)**:
  1. Buat project baru di Vercel dengan **Root Directory** = `server`.
  2. Atur Environment Variables:
     - `NODE_ENV` = `production`
     - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`
     - `JWT_SECRET` (acak minimal 32 karakter), `JWT_EXPIRES_IN=7d`
     - `CLIENT_ORIGIN` = URL frontend produksi Anda tanpa trailing slash (mis. `https://gawikuliah.vercel.app`)
     - `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` (opsional untuk email reset password & pengingat deadline)
     - `CRON_SECRET` = string acak minimal 16 karakter (dipakai Vercel Cron harian `0 0 * * *` ke `/api/cron/reminders`)
  3. Verifikasi `GET https://<url-backend-vercel>/api/health` mengembalikan `{"success":true}`.

- **Opsi B — Deploy Backend di Render**:
  1. Buat **Web Service** baru di Render dengan Root Directory `server` (atau gunakan [render.yaml](render.yaml)).
  2. Build Command: `npm install` | Start Command: `npm start`
  3. Atur Environment Variables yang sama seperti di atas (`PORT` otomatis dari Render).

### 3. Frontend (Vercel atau Netlify)
1. Buat project baru dengan **Root Directory** = `client`.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Atur Environment Variable:
   - `VITE_API_URL` = URL backend produksi tanpa trailing slash (mis. `https://gawikuliah-api.vercel.app`).
4. File rewrite SPA sudah tersedia di `client/vercel.json` dan `client/public/_redirects` agar refresh halaman (seperti `/tasks`) tidak 404.
5. Setelah mendapatkan URL frontend, pastikan `CLIENT_ORIGIN` di backend sudah sesuai lalu **Redeploy** backend bila baru diubah.

## Catatan Teknis
1. Endpoint `GET /api/health` dibuat publik untuk pemeriksaan status server, dan `GET /api/cron/reminders` dilindungi token `CRON_SECRET`.
2. Handler `401` di `client/src/api/client.js` hanya menghapus token dan redirect ke `/login` bila request sebelumnya membawa Bearer token, sehingga pesan error login tetap tampil di formulir login.
3. Di mode non-produksi (`NODE_ENV !== 'production'`), jika variabel Brevo belum diisi atau gagal terkirim, `POST /api/auth/forgot-password` mengembalikan `dev_reset_token` sebagai fallback lokal.
