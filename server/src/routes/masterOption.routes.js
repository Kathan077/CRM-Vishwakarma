import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import {
  createMasterOptionSchema,
  updateMasterOptionSchema
} from '../validators/masterOption.validator.js';
import * as masterOptionController from '../controllers/masterOption.controller.js';

const router = Router();

const requireMasterManageAccess = (req, _res, next) => {
  const user = req.user;
  const allowedByRole = [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER].includes(user?.role);
  const allowedByPerm =
    hasModulePermission(user, MODULES.CONTACTS, ACTIONS.EDIT) ||
    hasModulePermission(user, MODULES.LEADS, ACTIONS.EDIT) ||
    hasModulePermission(user, MODULES.PRODUCTS, ACTIONS.EDIT) ||
    hasModulePermission(user, MODULES.QUOTATIONS, ACTIONS.EDIT);

  if (!allowedByRole && !allowedByPerm) {
    return next(new ApiError(403, 'Permission denied: requires master edit permission'));
  }
  return next();
};

router.use(authenticate, requireCompanyContext);

router.get('/', masterOptionController.listMasterOptions);
router.post(
  '/',
  requireMasterManageAccess,
  validateRequest(createMasterOptionSchema),
  masterOptionController.createMasterOption
);
router.put(
  '/:id',
  requireMasterManageAccess,
  validateRequest(updateMasterOptionSchema),
  masterOptionController.updateMasterOption
);
router.delete('/:id', requireMasterManageAccess, masterOptionController.deleteMasterOption);

export default router;

