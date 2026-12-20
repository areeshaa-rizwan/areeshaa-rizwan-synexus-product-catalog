import type { NextFunction, Request, Response } from 'express';
import {
  createCategory,
  deleteCategory,
  listAdminCategories,
  updateCategory
} from '../services/category.service.js';
import { toAdminCategoryDTO } from '../utils/projections.js';

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rows = await listAdminCategories();
    res.json({
      success: true,
      data: rows.map(({ cat, dependencies }) => toAdminCategoryDTO(cat, dependencies))
    });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const cat = await createCategory(req.body, req.auth!.user, req.ip);
    res.status(201).json({ success: true, data: toAdminCategoryDTO(cat!) });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const cat = await updateCategory(String(req.params.id), req.body, req.auth!.user, req.ip);
    res.json({ success: true, data: toAdminCategoryDTO(cat!) });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const reassignTo = req.query.reassignTo ? String(req.query.reassignTo) : undefined;
    const result = await deleteCategory(String(req.params.id), reassignTo, req.auth!.user, req.ip);
    res.json({ success: true, data: result, message: 'Category deleted.' });
  } catch (err) {
    next(err);
  }
}
