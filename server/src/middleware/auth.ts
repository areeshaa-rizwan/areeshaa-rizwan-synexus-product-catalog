import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { Session, User, type IUser, type UserRole } from '../models/index.js';
import { sha256 } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';

export const SESSION_COOKIE_NAME = 'synexus_sid';

export interface AuthContext {
  user: IUser;
  sessionId: string;
  mfaVerified: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function loadSession(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      next();
      return;
    }

    const tokenHash = sha256(rawToken);
    const session = await Session.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    }).lean();

    if (!session) {
      next();
      return;
    }

    const user = await User.findById(session.userId);
    if (!user || user.status !== 'ACTIVE') {
      // Immediately revoke sessions belonging to disabled/inactive users
      await Session.updateOne({ _id: session._id }, { $set: { revokedAt: new Date() } });
      next();
      return;
    }

    // Enforce idle session timeout (default 30 min per NFR-S01)
    const idleMs = env.SESSION_IDLE_MINUTES * 60 * 1000;
    const lastSeenMs = new Date(session.lastSeenAt).getTime();
    if (Date.now() - lastSeenMs > idleMs) {
      await Session.updateOne({ _id: session._id }, { $set: { revokedAt: new Date() } });
      next();
      return;
    }

    // Update lastSeenAt opportunistically (avoid write on every single read within 60s)
    if (Date.now() - lastSeenMs > 60_000) {
      await Session.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } });
    }

    req.auth = {
      user,
      sessionId: String(session._id),
      mfaVerified: Boolean(session.mfaVerified)
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(Errors.unauthorized('Please sign in to access this resource.'));
    return;
  }
  // If production requires owner MFA and owner hasn't enabled MFA yet, allow only MFA setup/me/logout endpoints
  if (
    env.REQUIRE_OWNER_MFA &&
    req.auth.user.role === 'OWNER' &&
    (!req.auth.user.mfaEnabled || !req.auth.mfaVerified)
  ) {
    const path = req.originalUrl.split('?')[0];
    const allowedWithoutMfa = [
      '/api/v1/auth/me',
      '/api/v1/auth/logout',
      '/api/v1/auth/mfa/setup',
      '/api/v1/auth/mfa/enable',
      '/api/v1/auth/mfa/verify'
    ];
    if (!allowedWithoutMfa.includes(path)) {
      next(
        Errors.forbidden(
          'Multi-factor authentication (MFA) is required for Owner accounts before accessing administrative resources.',
          'MFA_REQUIRED'
        )
      );
      return;
    }
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(Errors.unauthorized('Please sign in to access this resource.'));
      return;
    }
    if (!roles.includes(req.auth.user.role)) {
      next(Errors.forbidden('Insufficient permissions for this action.'));
      return;
    }
    next();
  };
}
