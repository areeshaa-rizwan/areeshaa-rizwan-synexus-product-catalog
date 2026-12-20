import { Router } from 'express';
import * as auditCtrl from '../controllers/adminAudit.controller.js';
import * as catCtrl from '../controllers/adminCategory.controller.js';
import * as dashCtrl from '../controllers/adminDashboard.controller.js';
import * as inqCtrl from '../controllers/adminInquiry.controller.js';
import * as mediaCtrl from '../controllers/adminMedia.controller.js';
import * as prodCtrl from '../controllers/adminProduct.controller.js';
import * as settingsCtrl from '../controllers/adminSettings.controller.js';
import * as userCtrl from '../controllers/adminUser.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import {
  createCategorySchema,
  deleteCategoryQuerySchema,
  updateCategorySchema
} from '../schemas/category.schemas.js';
import { adminInquiryQuerySchema, updateInquirySchema } from '../schemas/inquiry.schemas.js';
import {
  completeMediaIntentSchema,
  createMediaIntentSchema,
  mediaQuerySchema,
  updateMediaSchema
} from '../schemas/media.schemas.js';
import {
  adminProductQuerySchema,
  bulkProductActionSchema,
  createProductSchema,
  updateProductSchema
} from '../schemas/product.schemas.js';
import { updateSettingsSchema } from '../schemas/settings.schemas.js';
import { auditQuerySchema, inviteUserSchema, updateUserSchema } from '../schemas/user.schemas.js';

const router = Router();

// All admin routes require authentication + EDITOR or OWNER role
router.use(requireAuth, requireRole('EDITOR', 'OWNER'));

// Dashboard
router.get('/dashboard', dashCtrl.getDashboard);

// Products (Editor + Owner; purge is Owner-only)
router.get('/products', validateQuery(adminProductQuerySchema), prodCtrl.listProducts);
router.post('/products', validateBody(createProductSchema), prodCtrl.create);
router.post('/products/bulk', validateBody(bulkProductActionSchema), prodCtrl.bulk);
router.get('/products/:id', prodCtrl.getProduct);
router.patch('/products/:id', validateBody(updateProductSchema), prodCtrl.update);
router.delete('/products/:id', prodCtrl.remove);
router.post('/products/:id/publish', prodCtrl.publish);
router.post('/products/:id/unpublish', prodCtrl.unpublish);
router.post('/products/:id/restore', prodCtrl.restore);
router.post('/products/:id/purge', requireRole('OWNER'), prodCtrl.purge);

// Categories (Editor + Owner)
router.get('/categories', catCtrl.list);
router.post('/categories', validateBody(createCategorySchema), catCtrl.create);
router.patch('/categories/:id', validateBody(updateCategorySchema), catCtrl.update);
router.delete('/categories/:id', validateQuery(deleteCategoryQuerySchema), catCtrl.remove);

// Media (Editor + Owner)
router.post('/media/intents', validateBody(createMediaIntentSchema), mediaCtrl.createIntent);
router.post('/media/intents/:id/complete', validateBody(completeMediaIntentSchema), mediaCtrl.completeIntent);
router.get('/media/jobs', mediaCtrl.listJobs);
router.post('/media/jobs/:id/retry', mediaCtrl.retryJob);
router.post('/media/reconcile', requireRole('OWNER'), mediaCtrl.reconcile);
router.get('/media', validateQuery(mediaQuerySchema), mediaCtrl.list);
router.patch('/media/:id', validateBody(updateMediaSchema), mediaCtrl.update);
router.delete('/media/:id', mediaCtrl.remove);

// Inquiries (Editor + Owner; delete is Owner-only)
router.get('/inquiries', validateQuery(adminInquiryQuerySchema), inqCtrl.list);
router.patch('/inquiries/:id', validateBody(updateInquirySchema), inqCtrl.update);
router.delete('/inquiries/:id', requireRole('OWNER'), inqCtrl.remove);

// Owner-only Settings, Users, Audit, and Catalog Export
router.get('/settings', requireRole('OWNER'), settingsCtrl.get);
router.patch('/settings', requireRole('OWNER'), validateBody(updateSettingsSchema), settingsCtrl.update);
router.get('/export/catalog', requireRole('OWNER'), settingsCtrl.exportData);

router.get('/users', requireRole('OWNER'), userCtrl.list);
router.post('/users', requireRole('OWNER'), validateBody(inviteUserSchema), userCtrl.invite);
router.patch('/users/:id', requireRole('OWNER'), validateBody(updateUserSchema), userCtrl.update);

router.get('/audit', requireRole('OWNER'), validateQuery(auditQuerySchema), auditCtrl.list);

export default router;
