export function ok(res, data = {}, { status = 200, message } = {}) {
  const payload = {
    success: true,
    data,
  };

  if (message) {
    payload.message = message;
  }

  return res.status(status).json(payload);
}

export function fail(
  res,
  {
    status = 500,
    code = 'INTERNAL_ERROR',
    message = 'Terjadi kesalahan pada server.',
    details = [],
  } = {}
) {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      details,
    },
  });
}
