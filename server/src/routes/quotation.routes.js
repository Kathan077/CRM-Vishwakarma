import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createQuotationSchema,
  updateQuotationSchema,
  sendQuotationWhatsAppSchema
} from '../validators/quotation.validator.js';
import * as quotationController from '../controllers/quotation.controller.js';

const router = Router();

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.QUOTATIONS, ACTIONS.VIEW), quotationController.listQuotations);
router.get('/:id', requirePermission(MODULES.QUOTATIONS, ACTIONS.VIEW), quotationController.getQuotation);
router.get(
  '/:id/pdf',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.VIEW),
  quotationController.downloadQuotationPdf
);
router.get(
  '/:id/whatsapp-share',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.VIEW),
  quotationController.shareQuotationOnWhatsApp
);

router.post(
  '/:id/whatsapp-send',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.VIEW),
  validateRequest(sendQuotationWhatsAppSchema),
  quotationController.sendQuotationPdfOnWhatsApp
);
router.post(
  '/',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.ADD),
  validateRequest(createQuotationSchema),
  quotationController.createQuotation
);
router.put(
  '/:id',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.EDIT),
  validateRequest(updateQuotationSchema),
  quotationController.updateQuotation
);
router.patch(
  '/:id/approve',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.APPROVE),
  quotationController.approveQuotation
);
router.delete(
  '/:id',
  requirePermission(MODULES.QUOTATIONS, ACTIONS.DELETE),
  quotationController.deleteQuotation
);

export default router;

