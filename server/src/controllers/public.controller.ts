import type { NextFunction, Request, Response } from 'express';
import { Category, Product, SlugRedirect } from '../models/index.js';
import { listPublicCategories } from '../services/category.service.js';
import { submitPublicInquiry } from '../services/inquiry.service.js';
import { getPublicProductBySlug, listPublicProducts } from '../services/product.service.js';
import { getPublicSitePayload } from '../services/settings.service.js';
import { Errors } from '../utils/errors.js';
import { toPublicCategoryDTO } from '../utils/projections.js';

export async function getSite(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getPublicSitePayload();
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = req.query as unknown as {
      q?: string;
      category?: string;
      availability?: 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
      minPrice?: number;
      maxPrice?: number;
      sort: 'newest' | 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc';
      featured?: boolean;
      page: number;
      limit: number;
    };
    const result = await listPublicProducts(q);
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data: result.items, pagination: result.pagination });
  } catch (err) {
    next(err);
  }
}

export async function getProductBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getPublicProductBySlug(String(req.params.slug ?? ''));
    if (!result) {
      next(Errors.notFound('Product not found or is no longer available.'));
      return;
    }
    if ('redirectTo' in result) {
      res.status(301).json({
        success: true,
        redirectTo: `/products/${result.redirectTo}`,
        data: { slug: result.redirectTo }
      });
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data: result.product, related: result.related });
  } catch (err) {
    next(err);
  }
}

export async function getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await listPublicCategories();
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({
      success: true,
      data: items.map(({ cat, productCount }) => toPublicCategoryDTO(cat, productCount))
    });
  } catch (err) {
    next(err);
  }
}

export async function getCategoryBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const slug = String(req.params.slug ?? '').toLowerCase().trim();
    const cat = await Category.findOne({ slug, isActive: true }).populate('imageId').lean();
    if (!cat) {
      const redirect = await SlugRedirect.findOne({ entityType: 'CATEGORY', oldSlug: slug }).lean();
      if (redirect) {
        const target = await Category.findOne({ _id: redirect.entityId, isActive: true }).lean();
        if (target) {
          res.status(301).json({
            success: true,
            redirectTo: `/categories/${target.slug}`,
            data: { slug: target.slug }
          });
          return;
        }
      }
      next(Errors.notFound('Category not found.'));
      return;
    }

    const productCount = await Product.countDocuments({ categoryId: cat._id, status: 'PUBLISHED' });
    res.json({ success: true, data: toPublicCategoryDTO(cat, productCount) });
  } catch (err) {
    next(err);
  }
}

export async function postInquiry(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const headerIdempotency = req.get('idempotency-key');
    const result = await submitPublicInquiry({
      ...req.body,
      idempotencyKey: headerIdempotency || req.body.idempotencyKey,
      ip: req.ip
    });
    res.status(result.duplicate ? 200 : 201).json({
      success: true,
      data: result,
      message: result.duplicate
        ? 'Your inquiry was already received.'
        : 'Thank you for reaching out. Our team has received your inquiry and will respond soon.'
    });
  } catch (err) {
    next(err);
  }
}
