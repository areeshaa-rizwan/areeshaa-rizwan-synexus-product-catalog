import mongoose from 'mongoose';
import { destroyCloudinaryAsset, isCloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  AuditLog,
  Inquiry,
  MediaAsset,
  MediaUploadIntent,
  OutboxJob,
  type OutboxJobType
} from '../models/index.js';
import { sendEmailIfConfigured } from './email.service.js';
import { countMediaReferences } from './media.service.js';

export async function enqueueOutboxJob(
  type: OutboxJobType,
  payload: Record<string, unknown>,
  maxAttempts = 5
): Promise<void> {
  await OutboxJob.create({
    type,
    payload,
    status: 'PENDING',
    attempts: 0,
    maxAttempts,
    nextRunAt: new Date(),
    leaseUntil: null
  });
}

let workerTimer: NodeJS.Timeout | null = null;
let maintenanceTimer: NodeJS.Timeout | null = null;
let workerRunning = false;
const JOB_LEASE_MS = 2 * 60 * 1000;

export async function processPendingOutboxJobs(limit = 10): Promise<{ processed: number; failed: number }> {
  let processed = 0;
  let failed = 0;

  for (let i = 0; i < limit; i += 1) {
    const now = new Date();
    const job = await OutboxJob.findOneAndUpdate(
      {
        $or: [
          { status: 'PENDING', nextRunAt: { $lte: now } },
          // Reclaim expired worker leases cleanly
          { status: 'PROCESSING', leaseUntil: { $lt: now } }
        ]
      },
      {
        $set: { status: 'PROCESSING', leaseUntil: new Date(Date.now() + JOB_LEASE_MS) },
        $inc: { attempts: 1 }
      },
      { new: true, sort: { nextRunAt: 1, createdAt: 1 } }
    );

    if (!job) break;

    try {
      if (job.type === 'CLOUDINARY_DELETE') {
        const publicId = String(job.payload.publicId ?? '');
        const assetId = String(job.payload.assetId ?? '');
        if (!publicId) {
          throw new Error('Missing publicId in CLOUDINARY_DELETE job.');
        }
        if (isCloudinaryConfigured()) {
          await destroyCloudinaryAsset(publicId);
        } else {
          job.status = 'SKIPPED';
          job.lastError = 'Cloudinary credentials are not configured.';
          job.completedAt = new Date();
          job.leaseUntil = null;
          await job.save();
          if (assetId) {
            await MediaAsset.updateOne({ _id: assetId }, { $set: { status: 'DELETED' } });
          }
          processed += 1;
          continue;
        }
        if (assetId) {
          await MediaAsset.updateOne({ _id: assetId }, { $set: { status: 'DELETED' } });
        }
      } else if (
        job.type === 'INQUIRY_EMAIL' ||
        job.type === 'INVITE_EMAIL' ||
        job.type === 'RESET_EMAIL'
      ) {
        const to = String(job.payload.to ?? env.INQUIRY_NOTIFY_EMAIL ?? '');
        const subject = String(job.payload.subject ?? 'Notification from Synexus Softwares');
        const text = String(job.payload.text ?? '');
        if (!to) {
          job.status = 'SKIPPED';
          job.lastError = 'No recipient email configured.';
          job.completedAt = new Date();
          job.leaseUntil = null;
          await job.save();
          processed += 1;
          continue;
        }
        const res = await sendEmailIfConfigured({ to, subject, text });
        if (res.skipped) {
          job.status = 'SKIPPED';
          job.lastError = 'SMTP provider is not configured.';
          job.completedAt = new Date();
          job.leaseUntil = null;
          await job.save();
          processed += 1;
          continue;
        }
      }

      job.status = 'COMPLETED';
      job.completedAt = new Date();
      job.leaseUntil = null;
      job.lastError = null;
      await job.save();
      processed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown job failure';
      const exhausted = job.attempts >= job.maxAttempts;
      // Exponential backoff: 30s, 60s, 120s, 240s...
      const delayMs = Math.min(30_000 * 2 ** (job.attempts - 1), 60 * 60 * 1000);
      job.status = exhausted ? 'FAILED' : 'PENDING';
      job.leaseUntil = null;
      job.lastError = msg.slice(0, 500);
      job.nextRunAt = new Date(Date.now() + delayMs);
      await job.save();
      failed += 1;
      logger.error('Outbox job failed', { jobId: String(job._id), type: job.type, exhausted, err });
    }
  }

  return { processed, failed };
}

export async function listMediaCleanupJobs(limit = 50) {
  return OutboxJob.find({ type: 'CLOUDINARY_DELETE' })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function retryOutboxJob(jobId: string) {
  if (!mongoose.Types.ObjectId.isValid(jobId)) return null;
  return OutboxJob.findOneAndUpdate(
    { _id: jobId, status: { $in: ['FAILED', 'SKIPPED'] } },
    { $set: { status: 'PENDING', attempts: 0, nextRunAt: new Date(), leaseUntil: null, lastError: null } },
    { new: true }
  ).lean();
}

/**
 * Reconciles expired upload intents and identifies aged unreferenced Cloudinary assets (grace period 24h by default).
 */
export async function runMediaReconciliation(graceHours = 24): Promise<{
  expiredIntents: number;
  orphanAssetsQueued: number;
}> {
  const now = new Date();
  const expiredRes = await MediaUploadIntent.updateMany(
    { status: 'PENDING', expiresAt: { $lt: now } },
    { $set: { status: 'EXPIRED' } }
  );

  const graceCutoff = new Date(Date.now() - graceHours * 60 * 60 * 1000);
  const candidates = await MediaAsset.find({
    provider: 'cloudinary',
    status: 'READY',
    createdAt: { $lt: graceCutoff }
  })
    .limit(100)
    .lean();

  let orphanAssetsQueued = 0;
  for (const asset of candidates) {
    const refs = await countMediaReferences(String(asset._id));
    if (refs === 0) {
      const flipped = await MediaAsset.findOneAndUpdate(
        { _id: asset._id, status: 'READY' },
        { $set: { status: 'PENDING_DELETE' } },
        { new: true }
      );
      if (flipped) {
        await enqueueOutboxJob('CLOUDINARY_DELETE', {
          assetId: String(asset._id),
          publicId: asset.publicId,
          reason: 'orphan_reconciliation'
        });
        orphanAssetsQueued += 1;
      }
    }
  }

  return {
    expiredIntents: expiredRes.modifiedCount ?? 0,
    orphanAssetsQueued
  };
}

/**
 * Retention policy job per NFR-S06:
 * - Resolved/spam inquiries deleted after INQUIRY_RETENTION_DAYS (default 180)
 * - Audit logs deleted after AUDIT_RETENTION_DAYS (default 365)
 */
export async function runRetentionCleanup(): Promise<{
  deletedInquiries: number;
  deletedAuditLogs: number;
}> {
  const inquiryCutoff = new Date(Date.now() - env.INQUIRY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const auditCutoff = new Date(Date.now() - env.AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const [inqRes, auditRes] = await Promise.all([
    Inquiry.deleteMany({
      status: { $in: ['RESOLVED', 'SPAM'] },
      updatedAt: { $lt: inquiryCutoff }
    }),
    AuditLog.deleteMany({ createdAt: { $lt: auditCutoff } })
  ]);

  return {
    deletedInquiries: inqRes.deletedCount ?? 0,
    deletedAuditLogs: auditRes.deletedCount ?? 0
  };
}

export function startOutboxWorker(intervalMs = 30_000): void {
  if (workerTimer || env.isTest) return;
  workerTimer = setInterval(async () => {
    if (workerRunning) return;
    workerRunning = true;
    try {
      await processPendingOutboxJobs(10);
    } catch (err) {
      logger.error('Outbox worker tick failed', { err });
    } finally {
      workerRunning = false;
    }
  }, intervalMs);
  workerTimer.unref();

  // Periodic reconciliation & retention (every 6 hours)
  maintenanceTimer = setInterval(async () => {
    try {
      await runMediaReconciliation(24);
      await runRetentionCleanup();
    } catch (err) {
      logger.error('Maintenance tick failed', { err });
    }
  }, 6 * 60 * 60 * 1000);
  maintenanceTimer.unref();
}

export function stopOutboxWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
  if (maintenanceTimer) {
    clearInterval(maintenanceTimer);
    maintenanceTimer = null;
  }
}
