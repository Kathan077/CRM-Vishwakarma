import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRoles } from '../middleware/permission.middleware.js';
import * as whatsappController from '../controllers/whatsapp.controller.js';

const router = Router();

router.use(authenticate);

router.get('/status', whatsappController.getStatus);
router.post('/connect', requireRoles(ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN), whatsappController.connect);
router.post('/disconnect', requireRoles(ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN), whatsappController.disconnect);

export default router;

