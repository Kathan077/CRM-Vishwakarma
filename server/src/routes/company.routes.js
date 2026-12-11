import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRoles } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { uploadCompanyLogo, uploadCompanyLetterhead } from '../middleware/upload.middleware.js';
import { createCompanySchema, updateCompanySchema } from '../validators/company.validator.js';
import * as companyController from '../controllers/company.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', companyController.listCompanies);
router.get('/:id', companyController.getCompany);
router.post(
  '/',
  requireRoles(ROLES.SUPER_ADMIN),
  validateRequest(createCompanySchema),
  companyController.createCompany
);
router.put(
  '/:id',
  requireRoles(ROLES.SUPER_ADMIN),
  validateRequest(updateCompanySchema),
  companyController.updateCompany
);
router.post(
  '/:id/logo',
  requireRoles(ROLES.SUPER_ADMIN),
  uploadCompanyLogo,
  companyController.uploadLogo
);
router.post(
  '/:id/letterhead/:slot',
  requireRoles(ROLES.SUPER_ADMIN),
  uploadCompanyLetterhead,
  companyController.uploadLetterhead
);
router.delete(
  '/:id/letterhead/:slot',
  requireRoles(ROLES.SUPER_ADMIN),
  companyController.removeLetterhead
);

export default router;

