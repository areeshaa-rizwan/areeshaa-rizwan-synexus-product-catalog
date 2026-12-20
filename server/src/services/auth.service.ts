import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { Session, Token, User, type IUser } from '../models/index.js';
import {
  decryptSecret,
  encryptSecret,
  generateOpaqueToken,
  hashIp,
  sha256
} from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { recordAudit } from './audit.service.js';
import { buildOtpAuthUri, generateBase32Secret, verifyTotpCode } from './mfa.service.js';
import { enqueueOutboxJob } from './outbox.service.js';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, env.BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(
  user: IUser,
  meta: { ip?: string; userAgent?: string; mfaVerified: boolean }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  await Session.create({
    userId: user._id,
    tokenHash: sha256(rawToken),
    mfaVerified: meta.mfaVerified,
    ipHash: hashIp(meta.ip),
    userAgent: (meta.userAgent ?? '').slice(0, 512),
    expiresAt
  });
  return { rawToken, expiresAt };
}

export async function loginWithCredentials(input: {
  email: string;
  password: string;
  totpCode?: string;
  ip?: string;
  userAgent?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const user = await User.findOne({ email }).select('+passwordHash +mfaSecretEncrypted');

  if (!user || user.status !== 'ACTIVE') {
    await recordAudit({
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'AUTH',
      summary: 'Failed login attempt (unknown or inactive account).',
      metadata: { reason: user ? `status:${user.status}` : 'not_found' },
      ip: input.ip
    });
    throw Errors.unauthorized('Invalid email or password.');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    await recordAudit({
      actor: user,
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'AUTH',
      resourceId: String(user._id),
      summary: 'Failed login attempt (invalid password).',
      ip: input.ip
    });
    throw Errors.unauthorized('Invalid email or password.');
  }

  let mfaVerified = true;
  if (user.mfaEnabled && user.mfaSecretEncrypted) {
    if (!input.totpCode) {
      throw Errors.unauthorized('Enter your 6-digit authenticator code to finish signing in.', 'MFA_CODE_REQUIRED');
    }
    const secret = decryptSecret(user.mfaSecretEncrypted);
    if (!verifyTotpCode(secret, input.totpCode)) {
      await recordAudit({
        actor: user,
        action: 'AUTH_MFA_FAILED',
        resourceType: 'AUTH',
        resourceId: String(user._id),
        summary: 'Invalid MFA verification code during sign-in.',
        ip: input.ip
      });
      throw Errors.unauthorized('Invalid authenticator verification code.', 'MFA_INVALID');
    }
    mfaVerified = true;
  } else if (env.REQUIRE_OWNER_MFA && user.role === 'OWNER') {
    // Allow session creation so owner can enroll MFA, marked mfaVerified=false
    mfaVerified = false;
  }

  user.lastLoginAt = new Date();
  await user.save();

  const session = await createSession(user, {
    ip: input.ip,
    userAgent: input.userAgent,
    mfaVerified
  });

  await recordAudit({
    actor: user,
    action: 'AUTH_LOGIN_SUCCESS',
    resourceType: 'AUTH',
    resourceId: String(user._id),
    summary: `Signed in (${user.role}).`,
    ip: input.ip
  });

  return { user, session, mfaSetupRequired: !user.mfaEnabled && env.REQUIRE_OWNER_MFA && user.role === 'OWNER' };
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await Session.updateOne({ _id: sessionId }, { $set: { revokedAt: new Date() } });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await Session.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function requestPasswordReset(email: string, ip?: string): Promise<{ devResetUrl?: string }> {
  const normalized = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalized, status: 'ACTIVE' });

  // Always return a generic response to prevent account enumeration
  if (!user) {
    return {};
  }

  // Invalidate prior unused password reset tokens for this user
  await Token.updateMany(
    { userId: user._id, type: 'PASSWORD_RESET', usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const rawToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes per NFR-S02

  await Token.create({
    type: 'PASSWORD_RESET',
    userId: user._id,
    email: user.email,
    tokenHash: sha256(rawToken),
    expiresAt
  });

  const resetUrl = `${env.publicSiteUrl}/admin/reset-password?token=${encodeURIComponent(rawToken)}`;

  await enqueueOutboxJob('RESET_EMAIL', {
    to: user.email,
    subject: 'Reset your Synexus Softwares admin password',
    text: `Hello ${user.name},\n\nUse the link below to reset your password. This link expires in 30 minutes and can only be used once.\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this message.`
  });

  await recordAudit({
    actor: user,
    action: 'AUTH_RESET_REQUESTED',
    resourceType: 'AUTH',
    resourceId: String(user._id),
    summary: 'Password reset requested.',
    ip
  });

  return env.isProduction ? {} : { devResetUrl: resetUrl };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string, ip?: string): Promise<void> {
  const tokenHash = sha256(rawToken);
  const token = await Token.findOneAndUpdate(
    {
      type: 'PASSWORD_RESET',
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() }
    },
    { $set: { usedAt: new Date() } },
    { new: true }
  );

  if (!token || !token.userId) {
    throw Errors.badRequest('This password reset link is invalid or has expired.', undefined, 'TOKEN_INVALID');
  }

  const user = await User.findById(token.userId);
  if (!user || user.status !== 'ACTIVE') {
    throw Errors.badRequest('Account is no longer active.', undefined, 'ACCOUNT_INACTIVE');
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  // Revoke all existing sessions on password reset
  await revokeAllUserSessions(String(user._id));

  await recordAudit({
    actor: user,
    action: 'AUTH_PASSWORD_RESET',
    resourceType: 'USER',
    resourceId: String(user._id),
    summary: 'Password was reset and active sessions revoked.',
    ip
  });
}

export async function acceptStaffInvite(
  rawToken: string,
  password: string,
  nameOverride?: string,
  ip?: string
): Promise<IUser> {
  const tokenHash = sha256(rawToken);
  const token = await Token.findOneAndUpdate(
    {
      type: 'INVITE',
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: new Date() }
    },
    { $set: { usedAt: new Date() } },
    { new: true }
  );

  if (!token) {
    throw Errors.badRequest('This invitation link is invalid, expired, or already used.', undefined, 'INVITE_INVALID');
  }

  const passwordHash = await hashPassword(password);
  let user = token.userId ? await User.findById(token.userId) : await User.findOne({ email: token.email });

  if (user) {
    user.name = nameOverride?.trim() || token.name || user.name;
    user.passwordHash = passwordHash;
    user.status = 'ACTIVE';
    if (token.role) user.role = token.role;
    await user.save();
  } else {
    user = await User.create({
      name: nameOverride?.trim() || token.name || token.email.split('@')[0],
      email: token.email,
      passwordHash,
      role: token.role ?? 'EDITOR',
      status: 'ACTIVE',
      invitedBy: token.createdBy ?? null
    });
  }

  await recordAudit({
    actor: user,
    action: 'USER_INVITE_ACCEPTED',
    resourceType: 'USER',
    resourceId: String(user._id),
    summary: `Accepted staff invitation as ${user.role}.`,
    ip
  });

  return user;
}

export async function changeUserPassword(
  userId: string,
  currentSessionId: string,
  currentPassword: string,
  newPassword: string,
  ip?: string
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw Errors.notFound('User not found.');
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) {
    throw Errors.badRequest('Current password is incorrect.', { fieldErrors: { currentPassword: 'Incorrect current password.' } });
  }
  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  // Revoke other sessions
  await Session.updateMany(
    { userId: user._id, _id: { $ne: currentSessionId }, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await recordAudit({
    actor: user,
    action: 'USER_PASSWORD_CHANGED',
    resourceType: 'USER',
    resourceId: String(user._id),
    summary: 'Account password changed.',
    ip
  });
}

export async function setupMfa(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw Errors.notFound('User not found.');
  const secret = generateBase32Secret(20);
  user.mfaPendingSecretEncrypted = encryptSecret(secret);
  await user.save();
  return {
    secret,
    otpauthUri: buildOtpAuthUri(user.email, secret)
  };
}

export async function enableMfa(userId: string, sessionId: string, code: string, ip?: string): Promise<void> {
  const user = await User.findById(userId).select('+mfaPendingSecretEncrypted');
  if (!user || !user.mfaPendingSecretEncrypted) {
    throw Errors.badRequest('Start MFA setup before verifying a code.');
  }
  const secret = decryptSecret(user.mfaPendingSecretEncrypted);
  if (!verifyTotpCode(secret, code)) {
    throw Errors.badRequest('Verification code is invalid or expired. Please try again.');
  }
  user.mfaSecretEncrypted = user.mfaPendingSecretEncrypted;
  user.mfaPendingSecretEncrypted = null;
  user.mfaEnabled = true;
  await user.save();

  await Session.updateOne({ _id: sessionId }, { $set: { mfaVerified: true } });

  await recordAudit({
    actor: user,
    action: 'USER_MFA_ENABLED',
    resourceType: 'USER',
    resourceId: String(user._id),
    summary: 'Enabled TOTP multi-factor authentication.',
    ip
  });
}

export async function disableMfa(userId: string, currentPassword: string, code: string, ip?: string): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash +mfaSecretEncrypted');
  if (!user) throw Errors.notFound('User not found.');
  if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
    throw Errors.badRequest('MFA is not currently enabled.');
  }
  if (env.REQUIRE_OWNER_MFA && user.role === 'OWNER') {
    throw Errors.forbidden('MFA cannot be disabled for Owner accounts while REQUIRE_OWNER_MFA is enforced.');
  }
  const pwdOk = await verifyPassword(currentPassword, user.passwordHash);
  if (!pwdOk) {
    throw Errors.badRequest('Current password is incorrect.');
  }
  const secret = decryptSecret(user.mfaSecretEncrypted);
  if (!verifyTotpCode(secret, code)) {
    throw Errors.badRequest('Invalid authenticator verification code.');
  }
  user.mfaEnabled = false;
  user.mfaSecretEncrypted = null;
  await user.save();

  await recordAudit({
    actor: user,
    action: 'USER_MFA_DISABLED',
    resourceType: 'USER',
    resourceId: String(user._id),
    summary: 'Disabled TOTP multi-factor authentication.',
    ip
  });
}
