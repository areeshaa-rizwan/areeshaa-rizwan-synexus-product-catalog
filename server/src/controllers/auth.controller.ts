import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { SESSION_COOKIE_NAME } from '../middleware/auth.js';
import { ensureCsrfCookie } from '../middleware/csrf.js';
import {
  acceptStaffInvite,
  changeUserPassword,
  disableMfa,
  enableMfa,
  loginWithCredentials,
  requestPasswordReset,
  resetPasswordWithToken,
  revokeSessionById,
  setupMfa
} from '../services/auth.service.js';
import { toPublicUserDTO } from '../utils/projections.js';

function setSessionCookie(res: Response, rawToken: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    expires: expiresAt
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/'
  });
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user, session, mfaSetupRequired } = await loginWithCredentials({
      email: req.body.email,
      password: req.body.password,
      totpCode: req.body.totpCode,
      ip: req.ip,
      userAgent: req.get('user-agent')
    });
    setSessionCookie(res, session.rawToken, session.expiresAt);
    const csrfToken = ensureCsrfCookie(req, res);
    res.json({
      success: true,
      data: {
        user: toPublicUserDTO(user),
        mfaSetupRequired,
        csrfToken
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.auth?.sessionId) {
      await revokeSessionById(req.auth.sessionId);
    }
    clearSessionCookie(res);
    res.json({ success: true, message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response): Promise<void> {
  const csrfToken = ensureCsrfCookie(req, res);
  if (!req.auth) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Not authenticated.' },
      csrfToken
    });
    return;
  }
  res.json({
    success: true,
    data: {
      user: toPublicUserDTO(req.auth.user),
      mfaVerified: req.auth.mfaVerified,
      mfaRequiredForOwner: Boolean(env.REQUIRE_OWNER_MFA),
      csrfToken
    }
  });
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await requestPasswordReset(req.body.email, req.ip);
    res.json({
      success: true,
      message: 'If an active account matches that email address, a password reset link has been sent.',
      ...(result.devResetUrl ? { devResetUrl: result.devResetUrl } : {})
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await resetPasswordWithToken(req.body.token, req.body.password, req.ip);
    clearSessionCookie(res);
    res.json({
      success: true,
      message: 'Your password has been updated. Please sign in with your new password.'
    });
  } catch (err) {
    next(err);
  }
}

export async function acceptInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await acceptStaffInvite(req.body.token, req.body.password, req.body.name, req.ip);
    res.status(201).json({
      success: true,
      data: { user: toPublicUserDTO(user) },
      message: 'Invitation accepted. You may now sign in.'
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await changeUserPassword(
      String(req.auth!.user._id),
      req.auth!.sessionId,
      req.body.currentPassword,
      req.body.newPassword,
      req.ip
    );
    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function mfaSetup(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await setupMfa(String(req.auth!.user._id));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function mfaEnable(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await enableMfa(String(req.auth!.user._id), req.auth!.sessionId, req.body.code, req.ip);
    res.json({ success: true, message: 'Multi-factor authentication is now enabled.' });
  } catch (err) {
    next(err);
  }
}

export async function mfaDisable(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await disableMfa(
      String(req.auth!.user._id),
      req.body.currentPassword,
      req.body.code,
      req.ip
    );
    res.json({ success: true, message: 'Multi-factor authentication has been disabled.' });
  } catch (err) {
    next(err);
  }
}
