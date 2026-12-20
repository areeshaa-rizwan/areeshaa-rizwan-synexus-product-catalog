import type { NextFunction, Request, Response } from 'express';
import { exportCatalog } from '../services/export.service.js';
import { getAdminSettingsPayload, updateSettings } from '../services/settings.service.js';
import { recordAudit } from '../services/audit.service.js';

export async function get(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getAdminSettingsPayload();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await updateSettings(req.body, req.auth!.user, req.ip);
    res.json({ success: true, data, message: 'Settings saved successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function exportData(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    const result = await exportCatalog(format);

    await recordAudit({
      actor: req.auth!.user,
      action: 'CATALOG_EXPORTED',
      resourceType: 'CATALOG',
      summary: `Exported catalog as ${format.toUpperCase()}.`,
      ip: req.ip
    });

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.body);
  } catch (err) {
    next(err);
  }
}
