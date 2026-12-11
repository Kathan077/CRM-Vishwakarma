import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createOrderSchema, updateOrderStatusSchema } from '../validators/order.validator.js';
import * as orderController from '../controllers/order.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.ORDERS, ACTIONS.VIEW), orderController.listOrders);
router.get('/:id', requirePermission(MODULES.ORDERS, ACTIONS.VIEW), orderController.getOrder);
router.post(
  '/',
  requirePermission(MODULES.ORDERS, ACTIONS.ADD),
  validateRequest(createOrderSchema),
  orderController.createOrder
);
router.patch(
  '/:id/status',
  requirePermission(MODULES.ORDERS, ACTIONS.EDIT),
  validateRequest(updateOrderStatusSchema),
  orderController.updateOrderStatus
);

export default router;

