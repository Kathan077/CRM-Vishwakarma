import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  attachOptionalCompanyContext,
  requireCompanyContext
} from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createUserSchema,
  updateUserPermissionsSchema,
  updateUserSchema
} from '../validators/user.validator.js';
import * as userController from '../controllers/user.controller.js';

const router = Router();

router.use(authenticate);

router.get('/company-employees', requireCompanyContext, userController.listCompanyEmployees);
router.get(
  '/role-template/:role',
  attachOptionalCompanyContext,
  requirePermission(MODULES.USERS, ACTIONS.VIEW),
  userController.getRolePermissionTemplate
);

router.get(
  '/',
  attachOptionalCompanyContext,
  requirePermission(MODULES.USERS, ACTIONS.VIEW),
  userController.listUsers
);
router.get(
  '/:id',
  attachOptionalCompanyContext,
  requirePermission(MODULES.USERS, ACTIONS.VIEW),
  userController.getUser
);
router.post(
  '/',
  attachOptionalCompanyContext,
  requirePermission(MODULES.USERS, ACTIONS.ADD),
  validateRequest(createUserSchema),
  userController.createUser
);
router.put(
  '/:id',
  attachOptionalCompanyContext,
  requirePermission(MODULES.USERS, ACTIONS.EDIT),
  validateRequest(updateUserSchema),
  userController.updateUser
);
router.patch(
  '/:id/permissions',
  attachOptionalCompanyContext,
  requirePermission(MODULES.USERS, ACTIONS.EDIT),
  validateRequest(updateUserPermissionsSchema),
  userController.updateUserPermissions
);

export default router;

