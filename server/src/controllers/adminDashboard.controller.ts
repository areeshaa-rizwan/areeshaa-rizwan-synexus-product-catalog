import type { NextFunction, Request, Response } from 'express';
import { AuditLog, Category, Inquiry, Product } from '../models/index.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { toAuditLogDTO } from '../utils/projections.js';

export async function getDashboard(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const [
      totalProducts,
      publishedProducts,
      draftProducts,
      archivedProducts,
      totalCategories,
      newInquiries,
      totalInquiries,
      recentActivity
    ] = await Promise.all([
      Product.countDocuments({ status: { $ne: 'PURGED' } }),
      Product.countDocuments({ status: 'PUBLISHED' }),
      Product.countDocuments({ status: 'DRAFT' }),
      Product.countDocuments({ status: 'ARCHIVED' }),
      Category.countDocuments({}),
      Inquiry.countDocuments({ status: 'NEW' }),
      Inquiry.countDocuments({ status: { $ne: 'SPAM' } }),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(10).lean()
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalProducts,
          publishedProducts,
          draftProducts,
          archivedProducts,
          totalCategories,
          newInquiries,
          totalInquiries
        },
        integrations: {
          cloudinaryConfigured: isCloudinaryConfigured(),
          smtpConfigured: env.smtpConfigured,
          captchaConfigured: env.captchaConfigured
        },
        recentActivity: recentActivity.map(toAuditLogDTO)
      }
    });
  } catch (err) {
    next(err);
  }
}
