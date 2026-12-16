import { z } from 'zod';

const namaField = z
  .string({
    required_error: 'Nama wajib diisi.',
    invalid_type_error: 'Nama harus berupa teks.',
  })
  .trim()
  .min(2, 'Nama minimal 2 karakter.')
  .max(100, 'Nama maksimal 100 karakter.');

const emailField = z
  .string({
    required_error: 'Email wajib diisi.',
    invalid_type_error: 'Email harus berupa teks.',
  })
  .trim()
  .email('Format email tidak valid.')
  .toLowerCase();

const newPasswordField = z
  .string({
    required_error: 'Password wajib diisi.',
    invalid_type_error: 'Password harus berupa teks.',
  })
  .min(8, 'Password minimal 8 karakter.')
  .max(72, 'Password maksimal 72 karakter.');

export const registerSchema = z.object({
  nama: namaField,
  email: emailField,
  password: newPasswordField,
});

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string({
      required_error: 'Password wajib diisi.',
      invalid_type_error: 'Password harus berupa teks.',
    })
    .min(1, 'Password wajib diisi.')
    .max(72, 'Password maksimal 72 karakter.'),
});

export const updateProfileSchema = z.object({
  nama: namaField,
  email_reminders: z
    .boolean({ invalid_type_error: 'email_reminders harus berupa boolean.' })
    .optional(),
});

export const changePasswordSchema = z.object({
  current_password: z
    .string({
      required_error: 'Password saat ini wajib diisi.',
      invalid_type_error: 'Password saat ini harus berupa teks.',
    })
    .min(1, 'Password saat ini wajib diisi.')
    .max(72, 'Password maksimal 72 karakter.'),
  new_password: newPasswordField,
});

export const deleteAccountSchema = z.object({
  password: z
    .string({
      required_error: 'Password konfirmasi wajib diisi.',
      invalid_type_error: 'Password harus berupa teks.',
    })
    .min(1, 'Password konfirmasi wajib diisi.')
    .max(72, 'Password maksimal 72 karakter.'),
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z.object({
  token: z
    .string({
      required_error: 'Token reset password wajib diisi.',
      invalid_type_error: 'Token harus berupa teks.',
    })
    .trim()
    .min(16, 'Token reset password tidak valid.')
    .max(128, 'Token reset password tidak valid.'),
  password: newPasswordField,
});
