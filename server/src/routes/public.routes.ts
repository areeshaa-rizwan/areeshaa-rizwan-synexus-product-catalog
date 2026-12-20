import { Router } from 'express';
import * as publicCtrl from '../controllers/public.controller.js';
import { inquiryLimiter, publicApiLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { createInquirySchema } from '../schemas/inquiry.schemas.js';
import { publicProductQuerySchema } from '../schemas/product.schemas.js';

const router = Router();

router.get('/site', publicApiLimiter, publicCtrl.getSite);
router.get('/products', publicApiLimiter, validateQuery(publicProductQuerySchema), publicCtrl.getProducts);
router.get('/products/:slug', publicApiLimiter, publicCtrl.getProductBySlug);
router.get('/categories', publicApiLimiter, publicCtrl.getCategories);
router.get('/categories/:slug', publicApiLimiter, publicCtrl.getCategoryBySlug);
router.post('/inquiries', inquiryLimiter, validateBody(createInquirySchema), publicCtrl.postInquiry);

export default router;
