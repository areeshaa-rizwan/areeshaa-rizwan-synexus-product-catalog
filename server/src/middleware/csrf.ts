import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { generateOpaqueToken, timingSafeEqualStr } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';

export const CSRF_COOKIE_NAME = 'synexus_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export function ensureCsrfCookie(req: Request, res: Response): string {
  const existing = req.cookies?.[CSRF_COOKIE_NAME];
  if (typeof existing === 'string' && existing.length >= 24) {
    return existing;
  }
  const token = generateOpaqueToken(24);
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7
  });
  return token;
}

export function attachCsrfCookie(req: Request, res: Response, next: NextFunction): void {
  ensureCsrfCookie(req, res);
  next();
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Endpoints callable without an existing session/CSRF token (public form & auth recovery)
// Still origin-checked when Origin header is present!
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/inquiries',
  '/api/v1/auth/login',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/accept-invite'
]);

export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  // Always check Origin/Referer when supplied to block cross-site form posts
  const originHeader = req.get('origin');
  if (originHeader && env.clientOrigins.length > 0) {
    const normalized = originHeader.replace(/\/+$/, '');
    const allowed =
      env.clientOrigins.includes(normalized) ||
      (!env.isProduction && (normalized.startsWith('http://localhost:') || normalized.startsWith('http://127.0.0.1:')));
    if (!allowed) {
      next(Errors.forbidden('Cross-origin request blocked.', 'CSRF_ORIGIN_MISMATCH'));
      return;
    }
  }

  if (CSRF_EXEMPT_PATHS.has(req.originalUrl.split('?')[0])) {
    next();
    return;
  }

  // In automated tests where no CSRF cookie is sent AND explicit test header is used, still enforce when session cookie exists
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length < 16 ||
    !timingSafeEqualStr(cookieToken, headerToken)
  ) {
    next(Errors.forbidden('Missing or invalid CSRF token. Please refresh and try again.', 'CSRF_INVALID'));
    return;
  }

  next();
}
