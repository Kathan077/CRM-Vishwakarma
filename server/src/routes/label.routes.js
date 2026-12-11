import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createLabelSchema, updateLabelSchema } from '../validators/label.validator.js';
import * as labelController from '../controllers/label.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.LABELS, ACTIONS.VIEW), labelController.listLabels);
router.post(
  '/',
  requirePermission(MODULES.LABELS, ACTIONS.ADD),
  validateRequest(createLabelSchema),
  labelController.createLabel
);
router.put(
  '/:id',
  requirePermission(MODULES.LABELS, ACTIONS.EDIT),
  validateRequest(updateLabelSchema),
  labelController.updateLabel
);
router.delete(
  '/:id',
  requirePermission(MODULES.LABELS, ACTIONS.DELETE),
  labelController.deleteLabel
);

export default router;

