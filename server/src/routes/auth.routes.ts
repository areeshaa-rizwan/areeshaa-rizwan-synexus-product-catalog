import { Router } from 'express';
import * as authCtrl from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  acceptInviteSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  mfaCodeSchema,
  mfaDisableSchema,
  resetPasswordSchema
} from '../schemas/auth.schemas.js';

const router = Router();

router.post('/login', authLimiter, validateBody(loginSchema), authCtrl.login);
router.post('/logout', requireAuth, authCtrl.logout);
router.get('/me', authCtrl.me);
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), authCtrl.forgotPassword);
router.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), authCtrl.resetPassword);
router.post('/accept-invite', authLimiter, validateBody(acceptInviteSchema), authCtrl.acceptInvite);

router.post('/change-password', requireAuth, validateBody(changePasswordSchema), authCtrl.changePassword);
router.post('/mfa/setup', requireAuth, authCtrl.mfaSetup);
router.post('/mfa/enable', requireAuth, validateBody(mfaCodeSchema), authCtrl.mfaEnable);
router.post('/mfa/disable', requireAuth, validateBody(mfaDisableSchema), authCtrl.mfaDisable);

export default router;
