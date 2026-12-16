import { HttpError } from '../utils/httpError.js';
import { fail } from '../utils/response.js';

export function errorHandler(err, req, res, next) {
  if (err?.type === 'entity.parse.failed') {
    return fail(res, {
      status: 400,
      code: 'INVALID_JSON',
      message: 'Format JSON pada request tidak valid.',
    });
  }

  if (err?.type === 'entity.too.large') {
    return fail(res, {
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Ukuran data request melebihi batas maksimal.',
    });
  }

  if (err instanceof HttpError) {
    return fail(res, {
      status: err.status,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  console.error('Unhandled server error:', err);

  return fail(res, {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan pada server.',
  });
}
