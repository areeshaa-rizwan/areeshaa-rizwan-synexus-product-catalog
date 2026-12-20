import type { NextFunction, Request, Response } from 'express';
import {
  archiveProduct,
  bulkProductAction,
  createProduct,
  getAdminProductById,
  listAdminProducts,
  publishProduct,
  purgeProduct,
  restoreProduct,
  unpublishProduct,
  updateProduct
} from '../services/product.service.js';
import { toAdminProductDTO } from '../utils/projections.js';

export async function listProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = req.query as unknown as Parameters<typeof listAdminProducts>[0];
    const result = await listAdminProducts(q);
    res.json({
      success: true,
      data: result.items.map((p) => toAdminProductDTO(p, result.assetMap)),
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { product, assetMap } = await getAdminProductById(String(req.params.id));
    res.set('ETag', `"${product.version}"`);
    res.json({ success: true, data: toAdminProductDTO(product, assetMap) });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { product, assetMap } = await createProduct(req.body, req.auth!.user, req.ip);
    res.set('ETag', `"${product.version}"`);
    res.status(201).json({ success: true, data: toAdminProductDTO(product, assetMap) });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { product, assetMap } = await updateProduct(
      String(req.params.id),
      req.body,
      req.get('if-match'),
      req.auth!.user,
      req.ip
    );
    res.set('ETag', `"${product.version}"`);
    res.json({ success: true, data: toAdminProductDTO(product, assetMap) });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // DELETE /admin/products/:id archives the product (safe reversible step; permanent delete is /purge Owner-only)
    const { product, assetMap } = await archiveProduct(
      String(req.params.id),
      req.get('if-match'),
      req.auth!.user,
      req.ip
    );
    res.set('ETag', `"${product.version}"`);
    res.json({ success: true, data: toAdminProductDTO(product, assetMap), message: 'Product archived.' });
  } catch (err) {
    next(err);
  }
}

export async function publish(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { product, assetMap } = await publishProduct(
      String(req.params.id),
      req.get('if-match'),
      req.auth!.user,
      req.ip
    );
    res.set('ETag', `"${product.version}"`);
    res.json({ success: true, data: toAdminProductDTO(product, assetMap), message: 'Product published.' });
  } catch (err) {
    next(err);
  }
}

export async function unpublish(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { product, assetMap } = await unpublishProduct(
      String(req.params.id),
      req.get('if-match'),
      req.auth!.user,
      req.ip
    );
    res.set('ETag', `"${product.version}"`);
    res.json({ success: true, data: toAdminProductDTO(product, assetMap), message: 'Product moved to draft.' });
  } catch (err) {
    next(err);
  }
}

export async function restore(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { product, assetMap } = await restoreProduct(
      String(req.params.id),
      req.get('if-match'),
      req.auth!.user,
      req.ip
    );
    res.set('ETag', `"${product.version}"`);
    res.json({ success: true, data: toAdminProductDTO(product, assetMap), message: 'Product restored to draft.' });
  } catch (err) {
    next(err);
  }
}

export async function purge(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await purgeProduct(String(req.params.id), req.auth!.user, req.ip);
    res.json({ success: true, data: result, message: 'Product permanently deleted.' });
  } catch (err) {
    next(err);
  }
}

export async function bulk(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { action, ids } = req.body as { action: 'archive' | 'unpublish'; ids: string[] };
    const results = await bulkProductAction(action, ids, req.auth!.user, req.ip);
    const succeeded = results.filter((r) => r.success).length;
    const failed = results.length - succeeded;
    res.json({
      success: true,
      data: results,
      meta: { total: results.length, succeeded, failed },
      message: `${succeeded} succeeded${failed > 0 ? `, ${failed} failed` : ''}.`
    });
  } catch (err) {
    next(err);
  }
}
