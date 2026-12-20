import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function createLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max: env.isTest ? Math.max(max, 500) : max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message
      }
    }
  });
}

export const publicApiLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  'Too many requests. Please wait a moment and try again.'
);

export const authLimiter = createLimiter(
  15 * 60 * 1000,
  20,
  'Too many authentication attempts. Please try again in 15 minutes.'
);

export const inquiryLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  'Too many inquiry submissions from this address. Please try again later.'
);
