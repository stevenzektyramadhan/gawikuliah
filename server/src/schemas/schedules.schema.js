import { z } from 'zod';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const toNumberOrUndefined = (val) => {
  if (val === '' || val === null || val === undefined) {
    return undefined;
  }
  return Number(val);
};

const emptyToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const scheduleSchema = z
  .object({
    course_id: z.preprocess(
      toNumberOrUndefined,
      z
        .number({
          required_error: 'Mata kuliah wajib dipilih.',
          invalid_type_error: 'course_id harus berupa angka.',
        })
        .int('course_id harus berupa bilangan bulat.')
        .positive('course_id tidak valid.')
    ),
    hari: z.preprocess(
      toNumberOrUndefined,
      z
        .number({
          required_error: 'Hari wajib dipilih.',
          invalid_type_error: 'Hari harus berupa angka.',
        })
        .int('Hari harus berupa bilangan bulat.')
        .min(1, 'Hari harus antara 1 (Senin) sampai 7 (Minggu).')
        .max(7, 'Hari harus antara 1 (Senin) sampai 7 (Minggu).')
    ),
    jam_mulai: z
      .string({
        required_error: 'Jam mulai wajib diisi.',
        invalid_type_error: 'Jam mulai harus berupa teks.',
      })
      .trim()
      .regex(TIME_REGEX, 'Format jam mulai harus HH:MM (00:00–23:59).'),
    jam_selesai: z
      .string({
        required_error: 'Jam selesai wajib diisi.',
        invalid_type_error: 'Jam selesai harus berupa teks.',
      })
      .trim()
      .regex(TIME_REGEX, 'Format jam selesai harus HH:MM (00:00–23:59).'),
    ruangan: z
      .preprocess(
        emptyToNull,
        z
          .string({ invalid_type_error: 'Ruangan harus berupa teks.' })
          .trim()
          .max(100, 'Ruangan maksimal 100 karakter.')
          .nullable()
          .optional()
      )
      .transform((val) => val ?? null),
    link_kelas: z
      .preprocess(
        emptyToNull,
        z
          .string({ invalid_type_error: 'Link kelas harus berupa teks.' })
          .trim()
          .max(300, 'Link kelas maksimal 300 karakter.')
          .refine(
            (val) => isValidHttpUrl(val),
            'Link kelas harus diawali http:// atau https://.'
          )
          .nullable()
          .optional()
      )
      .transform((val) => val ?? null),
  })
  .refine((data) => data.jam_selesai > data.jam_mulai, {
    message: 'Jam selesai harus lebih besar dari jam mulai.',
    path: ['jam_selesai'],
  });

export const scheduleQuerySchema = z.object({
  hari: z.preprocess(
    toNumberOrUndefined,
    z
      .number({ invalid_type_error: 'Parameter hari harus berupa angka.' })
      .int('Parameter hari harus berupa bilangan bulat.')
      .min(1, 'Parameter hari harus antara 1 sampai 7.')
      .max(7, 'Parameter hari harus antara 1 sampai 7.')
      .optional()
  ),
  include_archived: z
    .enum(['true', 'false'])
    .optional(),
});
