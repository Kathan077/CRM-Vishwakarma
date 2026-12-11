import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission, requireRoles } from '../middleware/permission.middleware.js';
import * as dashboardController from '../controllers/dashboard.controller.js';

const router = Router();

router.use(authenticate);

router.get(
  '/super-admin',
  requireRoles(ROLES.SUPER_ADMIN),
  dashboardController.getSuperAdminDashboard
);

router.get(
  '/company',
  requireCompanyContext,
  requirePermission(MODULES.DASHBOARD, ACTIONS.VIEW),
  dashboardController.getCompanyDashboard
);

router.get(
  '/employee',
  requireCompanyContext,
  requirePermission(MODULES.DASHBOARD, ACTIONS.VIEW),
  dashboardController.getEmployeeDashboard
);

export default router;

