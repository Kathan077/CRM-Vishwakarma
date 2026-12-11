import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  completeFollowUpSchema,
  createFollowUpSchema,
  updateFollowUpSchema
} from '../validators/followUp.validator.js';
import * as followUpController from '../controllers/followUp.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.FOLLOW_UPS, ACTIONS.VIEW), followUpController.listFollowUps);
router.get(
  '/calendar',
  requirePermission(MODULES.FOLLOW_UPS, ACTIONS.VIEW),
  followUpController.getCalendarSummary
);
router.post(
  '/',
  requirePermission(MODULES.FOLLOW_UPS, ACTIONS.ADD),
  validateRequest(createFollowUpSchema),
  followUpController.createFollowUp
);
router.put(
  '/:id',
  requirePermission(MODULES.FOLLOW_UPS, ACTIONS.EDIT),
  validateRequest(updateFollowUpSchema),
  followUpController.updateFollowUp
);
router.patch(
  '/:id/complete',
  requirePermission(MODULES.FOLLOW_UPS, ACTIONS.EDIT),
  validateRequest(completeFollowUpSchema),
  followUpController.completeFollowUp
);
router.delete(
  '/:id',
  requirePermission(MODULES.FOLLOW_UPS, ACTIONS.DELETE),
  followUpController.deleteFollowUp
);

export default router;

