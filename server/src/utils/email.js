import { env } from '../config/env.js';

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isBrevoConfigured() {
  return Boolean(env.brevoApiKey && env.brevoSenderEmail);
}

async function postBrevoEmail(payload, fetchImpl = fetch) {
  if (!isBrevoConfigured()) {
    throw new Error(
      'Konfigurasi Brevo (BREVO_API_KEY / BREVO_SENDER_EMAIL) belum diisi.'
    );
  }

  const response = await fetchImpl(BREVO_ENDPOINT, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': env.brevoApiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Brevo API error (${response.status}): ${errText || response.statusText}`
    );
  }

  const data = await response.json().catch(() => ({}));
  return {
    sent: true,
    messageId: data?.messageId || null,
  };
}

export function buildResetPasswordEmailPayload({
  toEmail,
  toName,
  resetUrl,
  senderEmail = env.brevoSenderEmail,
  senderName = env.brevoSenderName,
}) {
  const safeName = escapeHtml(toName || 'Mahasiswa');
  const safeUrl = escapeHtml(resetUrl);

  return {
    sender: {
      name: senderName || 'GawiKuliah',
      email: senderEmail,
    },
    to: [
      {
        email: toEmail,
        name: toName || toEmail,
      },
    ],
    subject: 'Atur Ulang Password — GawiKuliah',
    htmlContent: `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0F172A;">
        <h2 style="margin:0 0 12px;color:#4F46E5;">GawiKuliah</h2>
        <p>Halo <strong>${safeName}</strong>,</p>
        <p>Kami menerima permintaan untuk mengatur ulang password akun GawiKuliah Anda. Klik tombol di bawah ini (berlaku selama 30 menit):</p>
        <p style="margin:24px 0;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#4F46E5;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600;">
            Atur Ulang Password
          </a>
        </p>
        <p style="font-size:14px;color:#64748B;">Jika tombol tidak berfungsi, salin tautan berikut ke browser Anda:</p>
        <p style="font-size:13px;word-break:break-all;color:#475569;">${safeUrl}</p>
        <hr style="border:none;border-top:1px solid #E2E8F0;margin:24px 0;" />
        <p style="font-size:12px;color:#64748B;">Jika Anda tidak meminta reset password, abaikan email ini.</p>
      </div>
    `.trim(),
    textContent: [
      `Halo ${toName || 'Mahasiswa'},`,
      '',
      'Kami menerima permintaan untuk mengatur ulang password akun GawiKuliah Anda.',
      `Buka tautan berikut (berlaku 30 menit): ${resetUrl}`,
      '',
      'Jika Anda tidak meminta reset password, abaikan email ini.',
    ].join('\n'),
  };
}

export function buildDeadlineReminderEmailPayload({
  toEmail,
  toName,
  tasks,
  tasksUrl,
  senderEmail = env.brevoSenderEmail,
  senderName = env.brevoSenderName,
}) {
  const safeName = escapeHtml(toName || 'Mahasiswa');
  const safeUrl = escapeHtml(tasksUrl || 'http://localhost:5173/tasks');

  const itemsHtml = tasks
    .map((task) => {
      const safeTitle = escapeHtml(task.judul);
      const safeCourse = escapeHtml(task.course_nama || 'Tanpa mata kuliah');
      const safeDeadline = escapeHtml(task.deadline);
      return `<li style="margin-bottom:10px;"><strong>${safeTitle}</strong><br/><span style="font-size:13px;color:#64748B;">${safeCourse} • Deadline: ${safeDeadline}</span></li>`;
    })
    .join('');

  const itemsText = tasks
    .map(
      (task) =>
        `- ${task.judul} (${task.course_nama || 'Tanpa mata kuliah'}, Deadline: ${task.deadline})`
    )
    .join('\n');

  return {
    sender: {
      name: senderName || 'GawiKuliah',
      email: senderEmail,
    },
    to: [
      {
        email: toEmail,
        name: toName || toEmail,
      },
    ],
    subject: `Pengingat ${tasks.length} Deadline Tugas Mendatang — GawiKuliah`,
    htmlContent: `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0F172A;">
        <h2 style="margin:0 0 12px;color:#4F46E5;">Pengingat Deadline Tugas</h2>
        <p>Halo <strong>${safeName}</strong>,</p>
        <p>Berikut daftar tugas Anda yang akan jatuh tempo dalam 24 jam ke depan:</p>
        <ul style="padding-left:20px;margin:16px 0;">${itemsHtml}</ul>
        <p style="margin:24px 0;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#4F46E5;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600;">
            Buka Daftar Tugas
          </a>
        </p>
      </div>
    `.trim(),
    textContent: [
      `Halo ${toName || 'Mahasiswa'},`,
      '',
      'Berikut daftar tugas Anda yang akan jatuh tempo dalam 24 jam ke depan:',
      itemsText,
      '',
      `Buka daftar tugas: ${tasksUrl || 'http://localhost:5173/tasks'}`,
    ].join('\n'),
  };
}

// Mengirim email reset password melalui Brevo Transactional Email API v3
export async function sendPasswordResetEmail(params, fetchImpl = fetch) {
  const payload = buildResetPasswordEmailPayload(params);
  return postBrevoEmail(payload, fetchImpl);
}

// Mengirim email pengingat deadline tugas melalui Brevo Transactional Email API v3
export async function sendDeadlineReminderEmail(params, fetchImpl = fetch) {
  const payload = buildDeadlineReminderEmailPayload(params);
  return postBrevoEmail(payload, fetchImpl);
}
