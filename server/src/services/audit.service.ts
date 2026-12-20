import { AuditLog, type IUser } from '../models/index.js';
import { getCurrentRequestId } from '../middleware/requestId.js';
import { hashIp } from '../utils/crypto.js';
import { logger } from '../config/logger.js';

export interface AuditInput {
  actor?: Partial<IUser> | null;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  requestId?: string;
  ip?: string;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await AuditLog.create({
      actorId: input.actor?._id ?? null,
      actorEmail: input.actor?.email ?? 'system',
      actorRole: input.actor?.role ?? 'SYSTEM',
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? '',
      summary: input.summary,
      metadata: input.metadata ?? {},
      requestId: input.requestId || getCurrentRequestId(),
      ipHash: hashIp(input.ip)
    });
  } catch (err) {
    logger.error('Failed to persist audit log', { action: input.action, err });
  }
}
