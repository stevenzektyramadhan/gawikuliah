import { HttpError } from '../utils/httpError.js';

export function validate(schema, target = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[target]);

    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || target,
        message: issue.message,
      }));

      return next(
        new HttpError(
          400,
          'VALIDATION_ERROR',
          'Data yang dikirim tidak valid.',
          details
        )
      );
    }

    // Simpan hasil parse agar field di luar skema terbuang otomatis
    req[target] = parsed.data;
    return next();
  };
}
