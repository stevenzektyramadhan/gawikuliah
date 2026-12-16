import { z } from 'zod';

export const DEADLINE_REGEX = /^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/;

// Memastikan tanggal kalender valid (misalnya menolak 2026-02-31)
export function isValidDateTime(value) {
  if (!DEADLINE_REGEX.test(value)) {
    return false;
  }

  const [datePart, timePart] = value.split(' ');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute
  );
}

const emptyToUndefined = (val) =>
  val === '' || val === null || val === undefined ? undefined : val;

const emptyToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

const subtaskJudulField = z
  .string({
    required_error: 'Judul sub-tugas wajib diisi.',
    invalid_type_error: 'Judul sub-tugas harus berupa teks.',
  })
  .trim()
  .min(1, 'Judul sub-tugas wajib diisi.')
  .max(150, 'Judul sub-tugas maksimal 150 karakter.');

const subtaskItemSchema = z.union([
  subtaskJudulField.transform((judul) => ({ judul, is_done: false })),
  z.object({
    judul: subtaskJudulField,
    is_done: z.boolean().optional().default(false),
  }),
]);

export const taskBodySchema = z.object({
  judul: z
    .string({
      required_error: 'Judul tugas wajib diisi.',
      invalid_type_error: 'Judul tugas harus berupa teks.',
    })
    .trim()
    .min(1, 'Judul tugas wajib diisi.')
    .max(150, 'Judul tugas maksimal 150 karakter.'),
  deskripsi: z
    .preprocess(
      emptyToNull,
      z
        .string({ invalid_type_error: 'Deskripsi harus berupa teks.' })
        .trim()
        .max(2000, 'Deskripsi maksimal 2000 karakter.')
        .nullable()
        .optional()
    )
    .transform((val) => val ?? null),
  course_id: z
    .preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) {
          return null;
        }
        return Number(val);
      },
      z
        .number({ invalid_type_error: 'course_id harus berupa angka.' })
        .int('course_id harus berupa bilangan bulat.')
        .positive('course_id tidak valid.')
        .nullable()
        .optional()
    )
    .transform((val) => val ?? null),
  deadline: z
    .string({
      required_error: 'Deadline wajib diisi.',
      invalid_type_error: 'Deadline harus berupa teks.',
    })
    .trim()
    .regex(DEADLINE_REGEX, 'Format deadline harus YYYY-MM-DD HH:MM.')
    .refine(isValidDateTime, 'Tanggal deadline tidak valid.'),
  prioritas: z.preprocess(
    emptyToUndefined,
    z
      .enum(['rendah', 'sedang', 'tinggi'], {
        errorMap: () => ({
          message: 'Prioritas harus rendah, sedang, atau tinggi.',
        }),
      })
      .default('sedang')
  ),
  subtasks: z
    .array(subtaskItemSchema, {
      invalid_type_error: 'Sub-tugas harus berupa daftar.',
    })
    .max(20, 'Maksimal 20 sub-tugas per tugas.')
    .optional(),
});

export const taskStatusSchema = z.object({
  status: z.enum(['todo', 'doing', 'done'], {
    errorMap: () => ({
      message: 'Status harus todo, doing, atau done.',
    }),
  }),
});

export const subtaskCreateSchema = z.object({
  judul: subtaskJudulField,
});

export const subtaskUpdateSchema = z
  .object({
    judul: subtaskJudulField.optional(),
    is_done: z
      .boolean({ invalid_type_error: 'is_done harus berupa boolean.' })
      .optional(),
  })
  .refine((data) => data.judul !== undefined || data.is_done !== undefined, {
    message: 'Minimal satu field sub-tugas harus diubah.',
  });

export const taskQuerySchema = z
  .object({
    status: z.preprocess(
      emptyToUndefined,
      z
        .enum(['todo', 'doing', 'done'], {
          errorMap: () => ({
            message: 'Filter status harus todo, doing, atau done.',
          }),
        })
        .optional()
    ),
    course_id: z.preprocess(
      (val) => {
        const cleaned = emptyToUndefined(val);
        return cleaned === undefined ? undefined : Number(cleaned);
      },
      z
        .number({ invalid_type_error: 'Filter course_id harus berupa angka.' })
        .int('Filter course_id harus berupa bilangan bulat.')
        .positive('Filter course_id tidak valid.')
        .optional()
    ),
    prioritas: z.preprocess(
      emptyToUndefined,
      z
        .enum(['rendah', 'sedang', 'tinggi'], {
          errorMap: () => ({
            message: 'Filter prioritas harus rendah, sedang, atau tinggi.',
          }),
        })
        .optional()
    ),
    q: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(150, 'Kata kunci pencarian terlalu panjang.')
        .optional()
    ),
    terlambat: z.preprocess(
      emptyToUndefined,
      z
        .enum(['true', 'false'], {
          errorMap: () => ({
            message: 'Parameter terlambat harus true atau false.',
          }),
        })
        .optional()
    ),
    now: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .regex(DEADLINE_REGEX, 'Format parameter now harus YYYY-MM-DD HH:MM.')
        .refine(isValidDateTime, 'Tanggal parameter now tidak valid.')
        .optional()
    ),
    sort: z.preprocess(
      emptyToUndefined,
      z
        .enum(['deadline_asc', 'deadline_desc', 'prioritas', 'terbaru'], {
          errorMap: () => ({
            message:
              'Urutan harus deadline_asc, deadline_desc, prioritas, atau terbaru.',
          }),
        })
        .default('deadline_asc')
    ),
    page: z.preprocess(
      (val) => {
        const cleaned = emptyToUndefined(val);
        return cleaned === undefined ? undefined : Number(cleaned);
      },
      z
        .number({ invalid_type_error: 'Parameter page harus berupa angka.' })
        .int('Parameter page harus bilangan bulat.')
        .min(1, 'Parameter page minimal 1.')
        .default(1)
    ),
    limit: z.preprocess(
      (val) => {
        const cleaned = emptyToUndefined(val);
        return cleaned === undefined ? undefined : Number(cleaned);
      },
      z
        .number({ invalid_type_error: 'Parameter limit harus berupa angka.' })
        .int('Parameter limit harus bilangan bulat.')
        .min(1, 'Parameter limit minimal 1.')
        .max(100, 'Parameter limit maksimal 100.')
        .optional()
    ),
  })
  .refine((data) => data.terlambat !== 'true' || Boolean(data.now), {
    message: 'Parameter now wajib diisi saat filter terlambat aktif.',
    path: ['now'],
  });

export const taskReminderSchema = z.object({
  now: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(DEADLINE_REGEX, 'Format parameter now harus YYYY-MM-DD HH:MM.')
      .refine(isValidDateTime, 'Tanggal parameter now tidak valid.')
      .optional()
  ),
});
