import type { NextFunction, Request, Response } from 'express';
import {
  deleteAdminInquiry,
  listAdminInquiries,
  updateAdminInquiry
} from '../services/inquiry.service.js';
import { toAdminInquiryDTO } from '../utils/projections.js';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = req.query as unknown as Parameters<typeof listAdminInquiries>[0];
    const result = await listAdminInquiries(q);
    res.json({
      success: true,
      data: result.items.map(toAdminInquiryDTO),
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const inquiry = await updateAdminInquiry(String(req.params.id), req.body, req.auth!.user, req.ip);
    res.json({ success: true, data: toAdminInquiryDTO(inquiry) });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteAdminInquiry(String(req.params.id), req.auth!.user, req.ip);
    res.json({ success: true, data: result, message: 'Inquiry deleted.' });
  } catch (err) {
    next(err);
  }
}
