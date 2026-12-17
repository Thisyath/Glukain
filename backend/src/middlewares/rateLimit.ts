import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

// In development, skip rate limiting so local testing is not blocked.
const isDev = env.nodeEnv !== 'production';

// General API rate limit
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  skip: () => isDev,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan, coba lagi nanti' },
  },
});

// Stricter limit for auth endpoints
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  skip: () => isDev,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan, coba lagi nanti' },
  },
});
