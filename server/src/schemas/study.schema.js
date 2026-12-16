import { z } from 'zod';

const emptyToUndefined = (val) =>
  val === '' || val === null || val === undefined ? undefined : val;

const toOptionalPositiveInt = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return null;
    return Number(val);
  },
  z
    .number({ invalid_type_error: 'ID harus berupa angka.' })
    .int('ID harus bilangan bulat.')
    .positive('ID tidak valid.')
    .nullable()
    .optional()
);

export const studyNoteBodySchema = z.object({
  judul: z
    .string({
      required_error: 'Judul catatan wajib diisi.',
      invalid_type_error: 'Judul catatan harus berupa teks.',
    })
    .trim()
    .min(1, 'Judul catatan wajib diisi.')
    .max(150, 'Judul catatan maksimal 150 karakter.'),
  isi: z
    .string({
      required_error: 'Isi catatan wajib diisi.',
      invalid_type_error: 'Isi catatan harus berupa teks.',
    })
    .trim()
    .min(1, 'Isi catatan wajib diisi.')
    .max(10000, 'Isi catatan maksimal 10.000 karakter.'),
  course_id: toOptionalPositiveInt.transform((val) => val ?? null),
});

export const studyNoteQuerySchema = z.object({
  course_id: z.preprocess(
    (val) => {
      const cleaned = emptyToUndefined(val);
      return cleaned === undefined ? undefined : Number(cleaned);
    },
    z
      .number({ invalid_type_error: 'Filter course_id harus berupa angka.' })
      .int('Filter course_id harus bilangan bulat.')
      .positive('Filter course_id tidak valid.')
      .optional()
  ),
  q: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(150, 'Kata kunci terlalu panjang.').optional()
  ),
});

export const pomodoroCreateSchema = z.object({
  durasi_menit: z.preprocess(
    (val) => Number(val),
    z
      .number({
        required_error: 'Durasi wajib diisi.',
        invalid_type_error: 'Durasi harus berupa angka.',
      })
      .int('Durasi harus bilangan bulat.')
      .min(1, 'Durasi minimal 1 menit.')
      .max(180, 'Durasi maksimal 180 menit.')
  ),
  mode: z.preprocess(
    emptyToUndefined,
    z
      .enum(['focus', 'break'], {
        errorMap: () => ({ message: 'Mode harus focus atau break.' }),
      })
      .default('focus')
  ),
  course_id: toOptionalPositiveInt.transform((val) => val ?? null),
  task_id: toOptionalPositiveInt.transform((val) => val ?? null),
});
