import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  addLeadRemarkSchema,
  assignLeadSchema,
  createLeadSchema,
  createLeadSourceSchema,
  updateLeadSchema,
  updateLeadStatusSchema
} from '../validators/lead.validator.js';
import * as leadController from '../controllers/lead.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.LEADS, ACTIONS.VIEW), leadController.listLeads);
router.get('/sources', requirePermission(MODULES.LEADS, ACTIONS.VIEW), leadController.listLeadSources);
router.post(
  '/sources',
  requirePermission(MODULES.LEADS, ACTIONS.ADD),
  validateRequest(createLeadSourceSchema),
  leadController.createLeadSource
);
router.get('/pipeline', requirePermission(MODULES.LEADS, ACTIONS.VIEW), leadController.getLeadPipeline);
router.get('/:id', requirePermission(MODULES.LEADS, ACTIONS.VIEW), leadController.getLead);
router.post(
  '/',
  requirePermission(MODULES.LEADS, ACTIONS.ADD),
  validateRequest(createLeadSchema),
  leadController.createLead
);
router.put(
  '/:id',
  requirePermission(MODULES.LEADS, ACTIONS.EDIT),
  validateRequest(updateLeadSchema),
  leadController.updateLead
);
router.patch(
  '/:id/status',
  requirePermission(MODULES.LEADS, ACTIONS.EDIT),
  validateRequest(updateLeadStatusSchema),
  leadController.updateLeadStatus
);
router.patch(
  '/:id/assign',
  requirePermission(MODULES.LEADS, ACTIONS.ASSIGN),
  validateRequest(assignLeadSchema),
  leadController.assignLead
);
router.post(
  '/:id/remarks',
  requirePermission(MODULES.LEADS, ACTIONS.EDIT),
  validateRequest(addLeadRemarkSchema),
  leadController.addLeadRemark
);
router.post(
  '/:id/convert-to-customer',
  requirePermission(MODULES.LEADS, ACTIONS.EDIT),
  requirePermission(MODULES.CUSTOMERS, ACTIONS.ADD),
  leadController.convertLeadToCustomer
);
router.delete(
  '/:id',
  requirePermission(MODULES.LEADS, ACTIONS.DELETE),
  leadController.deleteLead
);

export default router;

