import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createPaymentTermSchema,
  createProductSchema,
  createSpecPresetSchema,
  updateProductSchema
} from '../validators/product.validator.js';
import * as productController from '../controllers/product.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.PRODUCTS, ACTIONS.VIEW), productController.listProducts);
router.get(
  '/spec-presets',
  requirePermission(MODULES.PRODUCTS, ACTIONS.VIEW),
  productController.listSpecPresets
);
router.post(
  '/spec-presets',
  requirePermission(MODULES.PRODUCTS, ACTIONS.ADD),
  validateRequest(createSpecPresetSchema),
  productController.createSpecPreset
);
router.put(
  '/spec-presets/:presetId',
  requirePermission(MODULES.PRODUCTS, ACTIONS.EDIT),
  validateRequest(createSpecPresetSchema),
  productController.updateSpecPreset
);
router.delete(
  '/spec-presets/:presetId',
  requirePermission(MODULES.PRODUCTS, ACTIONS.DELETE),
  productController.deleteSpecPreset
);
router.get(
  '/payment-terms',
  requirePermission(MODULES.PRODUCTS, ACTIONS.VIEW),
  productController.listPaymentTerms
);
router.post(
  '/payment-terms',
  requirePermission(MODULES.PRODUCTS, ACTIONS.ADD),
  validateRequest(createPaymentTermSchema),
  productController.createPaymentTerm
);
router.get('/:id', requirePermission(MODULES.PRODUCTS, ACTIONS.VIEW), productController.getProduct);
router.post(
  '/',
  requirePermission(MODULES.PRODUCTS, ACTIONS.ADD),
  validateRequest(createProductSchema),
  productController.createProduct
);
router.put(
  '/:id',
  requirePermission(MODULES.PRODUCTS, ACTIONS.EDIT),
  validateRequest(updateProductSchema),
  productController.updateProduct
);
router.delete(
  '/:id',
  requirePermission(MODULES.PRODUCTS, ACTIONS.DELETE),
  productController.deleteProduct
);

export default router;

