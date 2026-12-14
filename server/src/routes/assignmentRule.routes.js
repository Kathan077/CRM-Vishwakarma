import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createAssignmentRuleSchema,
  updateAssignmentRuleSchema
} from '../validators/assignmentRule.validator.js';
import * as assignmentRuleController from '../controllers/assignmentRule.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get(
  '/',
  requirePermission(MODULES.LEAD_ASSIGNMENT, ACTIONS.VIEW),
  assignmentRuleController.listRules
);
router.get('/match', assignmentRuleController.matchRule);
router.post(
  '/',
  requirePermission(MODULES.LEAD_ASSIGNMENT, ACTIONS.ASSIGN),
  validateRequest(createAssignmentRuleSchema),
  assignmentRuleController.createRule
);
router.post(
  '/:id/apply',
  requirePermission(MODULES.LEAD_ASSIGNMENT, ACTIONS.ASSIGN),
  assignmentRuleController.applyRule
);
router.put(
  '/:id',
  requirePermission(MODULES.LEAD_ASSIGNMENT, ACTIONS.ASSIGN),
  validateRequest(updateAssignmentRuleSchema),
  assignmentRuleController.updateRule
);
router.delete(
  '/:id',
  requirePermission(MODULES.LEAD_ASSIGNMENT, ACTIONS.DELETE),
  assignmentRuleController.deleteRule
);

export default router;

