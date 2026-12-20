import type { NextFunction, Request, Response } from 'express';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import {
  completeUploadIntent,
  createUploadIntent,
  deleteMediaAsset,
  listMediaAssets,
  updateMediaAltText
} from '../services/media.service.js';
import {
  listMediaCleanupJobs,
  retryOutboxJob,
  runMediaReconciliation
} from '../services/outbox.service.js';
import { Errors } from '../utils/errors.js';
import { toAdminMediaDTO } from '../utils/projections.js';

export async function createIntent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await createUploadIntent(req.body, req.auth!.user, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function completeIntent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const asset = await completeUploadIntent(
      String(req.params.id),
      req.body.defaultAltText ?? '',
      req.auth!.user,
      req.ip
    );
    res.status(201).json({ success: true, data: toAdminMediaDTO(asset, 0) });
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = req.query as unknown as { q?: string; page: number; limit: number };
    const result = await listMediaAssets(q);
    res.json({
      success: true,
      data: result.items.map(({ asset, referenceCount }) => toAdminMediaDTO(asset, referenceCount)),
      pagination: result.pagination,
      meta: {
        cloudinaryConfigured: isCloudinaryConfigured(),
        maxBytes: 5 * 1024 * 1024,
        maxDimension: 8000,
        allowedFormats: ['jpeg', 'png', 'webp']
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const asset = await updateMediaAltText(String(req.params.id), req.body.defaultAltText, req.auth!.user, req.ip);
    res.json({ success: true, data: toAdminMediaDTO(asset) });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteMediaAsset(String(req.params.id), req.auth!.user, req.ip);
    res.json({ success: true, data: result, message: 'Image deletion queued.' });
  } catch (err) {
    next(err);
  }
}

export async function listJobs(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const jobs = await listMediaCleanupJobs(50);
    res.json({
      success: true,
      data: jobs.map((j) => ({
        id: String(j._id),
        type: j.type,
        status: j.status,
        publicId: String(j.payload?.publicId ?? ''),
        attempts: j.attempts,
        maxAttempts: j.maxAttempts,
        lastError: j.lastError ?? null,
        nextRunAt: j.nextRunAt ? new Date(j.nextRunAt).toISOString() : null,
        createdAt: j.createdAt ? new Date(j.createdAt).toISOString() : null
      }))
    });
  } catch (err) {
    next(err);
  }
}

export async function retryJob(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const job = await retryOutboxJob(String(req.params.id));
    if (!job) {
      next(Errors.notFound('Cleanup job not found or cannot be retried.'));
      return;
    }
    res.json({ success: true, data: { id: String(job._id), status: job.status }, message: 'Job queued for retry.' });
  } catch (err) {
    next(err);
  }
}

export async function reconcile(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await runMediaReconciliation(24);
    res.json({ success: true, data: result, message: 'Media reconciliation completed.' });
  } catch (err) {
    next(err);
  }
}
