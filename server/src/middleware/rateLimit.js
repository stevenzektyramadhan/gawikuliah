import { HttpError } from '../utils/httpError.js';

// Rate limiter in-memory sederhana per IP untuk melindungi endpoint sensitif
export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 30,
  message = 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.',
} = {}) {
  const store = new Map();

  function middleware(req, res, next) {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const current = store.get(key);

    if (!current || now >= current.resetAt) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - 1)));
      return next();
    }

    current.count += 1;
    const remaining = Math.max(0, max - current.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (current.count > max) {
      const retrySeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySeconds));
      return next(new HttpError(429, 'TOO_MANY_REQUESTS', message));
    }

    // Bersihkan entri lama secara berkala agar memori tidak menumpuk
    if (store.size > 1000) {
      for (const [entryKey, entry] of store.entries()) {
        if (now >= entry.resetAt) {
          store.delete(entryKey);
        }
      }
    }

    return next();
  }

  middleware.reset = () => {
    store.clear();
  };

  return middleware;
}
