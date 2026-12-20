import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Token, User, type IUser, type UserRole, type UserStatus } from '../models/index.js';
import { generateOpaqueToken, sha256 } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { recordAudit } from './audit.service.js';
import { hashPassword, revokeAllUserSessions } from './auth.service.js';
import { enqueueOutboxJob } from './outbox.service.js';

export async function listUsers() {
  return User.find({}).sort({ role: -1, createdAt: -1 }).lean();
}

export async function inviteStaffUser(
  input: { name: string; email: string; role: UserRole },
  actor: IUser,
  ip?: string
) {
  const email = input.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing && existing.status === 'ACTIVE') {
    throw Errors.conflict('An active user account already exists for this email address.');
  }

  // Create placeholder password hash (unusable random secret until invite is accepted)
  const unusableHash = await hashPassword(generateOpaqueToken(32));

  let user: IUser;
  if (existing) {
    existing.name = input.name;
    existing.role = input.role;
    existing.status = 'INVITED';
    existing.passwordHash = unusableHash;
    existing.invitedBy = actor._id;
    user = await existing.save();
  } else {
    user = await User.create({
      name: input.name,
      email,
      passwordHash: unusableHash,
      role: input.role,
      status: 'INVITED',
      invitedBy: actor._id
    });
  }

  // Invalidate prior unused invites for this email
  await Token.updateMany(
    { email, type: 'INVITE', usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const rawToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

  await Token.create({
    type: 'INVITE',
    userId: user._id,
    email,
    name: input.name,
    role: input.role,
    tokenHash: sha256(rawToken),
    expiresAt,
    createdBy: actor._id
  });

  const inviteUrl = `${env.publicSiteUrl}/admin/accept-invite?token=${encodeURIComponent(rawToken)}`;

  await enqueueOutboxJob('INVITE_EMAIL', {
    to: email,
    subject: `You're invited to Synexus Softwares Admin (${input.role})`,
    text: `Hello ${input.name},\n\nYou have been invited to manage the Synexus Softwares product catalog as an ${input.role}.\n\nAccept your invitation and set your password (expires in 72 hours):\n${inviteUrl}`
  });

  await recordAudit({
    actor,
    action: 'USER_INVITED',
    resourceType: 'USER',
    resourceId: String(user._id),
    summary: `Invited ${email} as ${input.role}.`,
    ip
  });

  return {
    user,
    expiresAt: expiresAt.toISOString(),
    // Expose invite link only outside production so local operators can share it without SMTP
    ...(env.isProduction ? {} : { inviteUrl })
  };
}

export async function updateStaffUser(
  targetId: string,
  input: { name?: string; role?: UserRole; status?: UserStatus },
  actor: IUser,
  ip?: string
) {
  if (!mongoose.Types.ObjectId.isValid(targetId)) throw Errors.badRequest('Invalid user ID.');
  const target = await User.findById(targetId);
  if (!target) throw Errors.notFound('User not found.');

  const wouldLoseOwner =
    target.role === 'OWNER' &&
    target.status === 'ACTIVE' &&
    ((input.role && input.role !== 'OWNER') || (input.status && input.status !== 'ACTIVE'));

  if (wouldLoseOwner) {
    const activeOwners = await User.countDocuments({ role: 'OWNER', status: 'ACTIVE' });
    if (activeOwners <= 1) {
      throw Errors.conflict(
        'Cannot demote or disable the last active Owner account. Promote another Owner first.',
        'LAST_OWNER_PROTECTED'
      );
    }
  }

  const changes: string[] = [];
  if (input.name !== undefined && input.name !== target.name) {
    target.name = input.name;
    changes.push('name');
  }
  if (input.role !== undefined && input.role !== target.role) {
    changes.push(`role ${target.role} → ${input.role}`);
    target.role = input.role;
  }
  if (input.status !== undefined && input.status !== target.status) {
    changes.push(`status ${target.status} → ${input.status}`);
    target.status = input.status;
  }

  await target.save();

  if (input.status === 'DISABLED') {
    await revokeAllUserSessions(String(target._id));
  }

  if (changes.length > 0) {
    await recordAudit({
      actor,
      action: 'USER_UPDATED',
      resourceType: 'USER',
      resourceId: String(target._id),
      summary: `Updated user ${target.email} (${changes.join(', ')}).`,
      ip
    });
  }

  return target;
}
