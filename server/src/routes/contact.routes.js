import { Router } from 'express';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  createContactOptionSchema,
  createContactSchema,
  createPhoneSyncLinkSchema,
  updateContactSchema
} from '../validators/contact.validator.js';
import * as contactController from '../controllers/contact.controller.js';

const router = Router();

// Signed short-lived vCard download endpoint for external mobile camera QR scans
router.get('/phone-sync/:tokenFile', contactController.downloadPhoneSyncVcfByToken);

router.use(authenticate, requireCompanyContext);

router.get('/', requirePermission(MODULES.CONTACTS, ACTIONS.VIEW), contactController.listContacts);
router.get('/options', requirePermission(MODULES.CONTACTS, ACTIONS.VIEW), contactController.listContactOptions);
router.post(
  '/options',
  requirePermission(MODULES.CONTACTS, ACTIONS.ADD),
  validateRequest(createContactOptionSchema),
  contactController.createContactOption
);
router.post(
  '/check-phone',
  requirePermission(MODULES.CONTACTS, ACTIONS.VIEW),
  contactController.checkPhoneDuplicate
);
router.post(
  '/check-duplicate',
  requirePermission(MODULES.CONTACTS, ACTIONS.VIEW),
  contactController.checkContactDuplicates
);
router.get('/export', requirePermission(MODULES.CONTACTS, ACTIONS.VIEW), contactController.exportContactsCsv);
router.post(
  '/phone-sync-link',
  requirePermission(MODULES.CONTACTS, ACTIONS.VIEW),
  validateRequest(createPhoneSyncLinkSchema),
  contactController.createPhoneSyncLink
);
router.post(
  '/phone-sync-vcf',
  requirePermission(MODULES.CONTACTS, ACTIONS.VIEW),
  validateRequest(createPhoneSyncLinkSchema),
  contactController.downloadPhoneSyncVcfDirect
);
router.get('/:id', requirePermission(MODULES.CONTACTS, ACTIONS.VIEW), contactController.getContact);
router.post(
  '/',
  requirePermission(MODULES.CONTACTS, ACTIONS.ADD),
  validateRequest(createContactSchema),
  contactController.createContact
);
router.put(
  '/:id',
  requirePermission(MODULES.CONTACTS, ACTIONS.EDIT),
  validateRequest(updateContactSchema),
  contactController.updateContact
);
router.delete(
  '/:id',
  requirePermission(MODULES.CONTACTS, ACTIONS.DELETE),
  contactController.deleteContact
);

export default router;

