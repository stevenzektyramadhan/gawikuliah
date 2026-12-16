import jwt from 'jsonwebtoken';
import { env, assertAuthEnv } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

assertAuthEnv();

export function auth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return next(
      new HttpError(401, 'UNAUTHORIZED', 'Silakan login terlebih dahulu.')
    );
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return next(
      new HttpError(401, 'UNAUTHORIZED', 'Silakan login terlebih dahulu.')
    );
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const userId = Number(payload.sub);

    if (!Number.isInteger(userId) || userId <= 0) {
      return next(
        new HttpError(
          401,
          'UNAUTHORIZED',
          'Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.'
        )
      );
    }

    req.user = { id: userId };
    return next();
  } catch {
    return next(
      new HttpError(
        401,
        'UNAUTHORIZED',
        'Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.'
      )
    );
  }
}
