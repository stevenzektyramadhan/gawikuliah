import { z } from 'zod';

export const GRADE_LETTERS = [
  'A',
  'A-',
  'AB',
  'B+',
  'B',
  'B-',
  'BC',
  'C+',
  'C',
  'D',
  'E',
];

const emptyToUndefined = (val) =>
  val === '' || val === null || val === undefined ? undefined : val;

const emptyToNull = (val) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

const toBooleanOrUndefined = (val) => {
  if (val === '' || val === null || val === undefined) return undefined;
  if (val === true || val === 'true' || val === 1 || val === '1') return true;
  if (val === false || val === 'false' || val === 0 || val === '0') return false;
  return val;
};

const toIntOrUndefined = (val) => {
  const cleaned = emptyToUndefined(val);
  return cleaned === undefined ? undefined : Number(cleaned);
};

const toNumberOrNull = (val) => {
  if (val === '' || val === null || val === undefined) return null;
  return Number(val);
};

const nilaiHurufField = z
  .preprocess(
    emptyToNull,
    z
      .enum(GRADE_LETTERS, {
        errorMap: () => ({
          message: 'Nilai huruf tidak valid (gunakan A, A-, AB, B+, B, B-, BC, C+, C, D, atau E).',
        }),
      })
      .nullable()
      .optional()
  )
  .transform((val) => (val === undefined ? undefined : val));

const nilaiAngkaField = z.preprocess(
  (val) => (val === undefined ? undefined : toNumberOrNull(val)),
  z
    .number({ invalid_type_error: 'Nilai angka harus berupa angka.' })
    .min(0, 'Nilai angka minimal 0.')
    .max(100, 'Nilai angka maksimal 100.')
    .nullable()
    .optional()
);

export const courseSchema = z.object({
  nama: z
    .string({
      required_error: 'Nama mata kuliah wajib diisi.',
      invalid_type_error: 'Nama mata kuliah harus berupa teks.',
    })
    .trim()
    .min(1, 'Nama mata kuliah wajib diisi.')
    .max(100, 'Nama mata kuliah maksimal 100 karakter.'),
  sks: z.preprocess(
    toIntOrUndefined,
    z
      .number({
        required_error: 'SKS wajib diisi.',
        invalid_type_error: 'SKS harus berupa angka.',
      })
      .int('SKS harus berupa bilangan bulat.')
      .min(1, 'SKS minimal 1.')
      .max(6, 'SKS maksimal 6.')
  ),
  dosen: z
    .preprocess(
      emptyToNull,
      z
        .string({ invalid_type_error: 'Nama dosen harus berupa teks.' })
        .trim()
        .max(100, 'Nama dosen maksimal 100 karakter.')
        .nullable()
        .optional()
    )
    .transform((val) => val ?? null),
  warna: z
    .string({ invalid_type_error: 'Warna harus berupa teks kode hex.' })
    .trim()
    .regex(
      /^#[0-9A-Fa-f]{6}$/,
      'Format warna harus kode hex 6 digit, misalnya #4F46E5.'
    )
    .default('#4F46E5'),
  semester: z
    .preprocess(
      emptyToNull,
      z
        .string({ invalid_type_error: 'Semester harus berupa teks.' })
        .trim()
        .max(40, 'Semester maksimal 40 karakter.')
        .nullable()
        .optional()
    )
    .transform((val) => val ?? null),
  is_archived: z.preprocess(
    toBooleanOrUndefined,
    z
      .boolean({ invalid_type_error: 'Status arsip harus berupa boolean.' })
      .optional()
  ),
  target_pertemuan: z.preprocess(
    toIntOrUndefined,
    z
      .number({ invalid_type_error: 'Target pertemuan harus berupa angka.' })
      .int('Target pertemuan harus bilangan bulat.')
      .min(1, 'Target pertemuan minimal 1.')
      .max(32, 'Target pertemuan maksimal 32.')
      .optional()
  ),
  hadir_count: z.preprocess(
    toIntOrUndefined,
    z
      .number({ invalid_type_error: 'Jumlah hadir harus berupa angka.' })
      .int('Jumlah hadir harus bilangan bulat.')
      .min(0, 'Jumlah hadir minimal 0.')
      .max(64, 'Jumlah hadir maksimal 64.')
      .optional()
  ),
  tidak_hadir_count: z.preprocess(
    toIntOrUndefined,
    z
      .number({ invalid_type_error: 'Jumlah tidak hadir harus berupa angka.' })
      .int('Jumlah tidak hadir harus bilangan bulat.')
      .min(0, 'Jumlah tidak hadir minimal 0.')
      .max(64, 'Jumlah tidak hadir maksimal 64.')
      .optional()
  ),
  nilai_huruf: nilaiHurufField,
  nilai_angka: nilaiAngkaField,
});

export const courseArchiveSchema = z.object({
  is_archived: z.boolean({
    required_error: 'Status arsip wajib diisi.',
    invalid_type_error: 'Status arsip harus berupa boolean.',
  }),
});

export const courseAttendanceSchema = z.object({
  action: z.enum(
    ['hadir', 'tidak_hadir', 'kurangi_hadir', 'kurangi_tidak_hadir', 'reset'],
    {
      errorMap: () => ({
        message:
          'Aksi absensi harus hadir, tidak_hadir, kurangi_hadir, kurangi_tidak_hadir, atau reset.',
      }),
    }
  ),
});

export const courseGradeSchema = z.object({
  nilai_huruf: nilaiHurufField.transform((val) => val ?? null),
  nilai_angka: nilaiAngkaField.transform((val) => val ?? null),
});
