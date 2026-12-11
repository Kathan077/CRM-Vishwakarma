import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  assignCustomerSchema,
  createCustomerSchema,
  updateCustomerSchema
} from '../validators/customer.validator.js';
import * as customerController from '../controllers/customer.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.CUSTOMERS, ACTIONS.VIEW), customerController.listCustomers);
router.get(
  '/:id',
  requirePermission(MODULES.CUSTOMERS, ACTIONS.VIEW),
  customerController.getCustomerProfile
);
router.get(
  '/:id/history',
  requirePermission(MODULES.CUSTOMERS, ACTIONS.VIEW),
  customerController.getCustomerProfile
);
router.post(
  '/',
  requirePermission(MODULES.CUSTOMERS, ACTIONS.ADD),
  validateRequest(createCustomerSchema),
  customerController.createCustomer
);
router.put(
  '/:id',
  requirePermission(MODULES.CUSTOMERS, ACTIONS.EDIT),
  validateRequest(updateCustomerSchema),
  customerController.updateCustomer
);
router.patch(
  '/:id/assign',
  requirePermission(MODULES.CUSTOMERS, ACTIONS.ASSIGN),
  validateRequest(assignCustomerSchema),
  customerController.assignCustomer
);
router.delete(
  '/:id',
  requirePermission(MODULES.CUSTOMERS, ACTIONS.DELETE),
  customerController.deleteCustomer
);

export default router;

