import type { NextFunction, Request, Response } from 'express';
import { AuditLog } from '../models/index.js';
import { escapeRegex } from '../utils/escapeHtml.js';
import { toAuditLogDTO } from '../utils/projections.js';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = req.query as unknown as {
      action?: string;
      resourceType?: string;
      actor?: string;
      from?: string;
      to?: string;
      q?: string;
      page: number;
      limit: number;
    };
    const filter: Record<string, unknown> = {};
    if (q.action) filter.action = q.action;
    if (q.resourceType) filter.resourceType = q.resourceType;
    if (q.actor) filter.actorEmail = new RegExp(escapeRegex(q.actor), 'i');
    if (q.from || q.to) {
      const range: Record<string, Date> = {};
      if (q.from) range.$gte = new Date(q.from);
      if (q.to) {
        const end = new Date(q.to);
        if (/^\d{4}-\d{2}-\d{2}$/.test(q.to)) end.setUTCHours(23, 59, 59, 999);
        range.$lte = end;
      }
      filter.createdAt = range;
    }
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), 'i');
      filter.$or = [{ summary: rx }, { actorEmail: rx }, { action: rx }, { resourceId: rx }];
    }

    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.limit).lean(),
      AuditLog.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: items.map(toAuditLogDTO),
      pagination: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.limit))
      }
    });
  } catch (err) {
    next(err);
  }
}
