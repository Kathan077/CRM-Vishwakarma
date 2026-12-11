import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCompanyContext } from '../middleware/companyContext.middleware.js';
import { requirePermission, requireRoles } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import * as reportController from '../controllers/report.controller.js';

const router = Router();

router.use(authenticate);

const requireCompanyUnlessConsolidated = (req, res, next) => {
  const reportType = req.query.reportType || req.body?.reportType || 'company';
  if (reportType === 'consolidated') {
    if (req.user?.role !== ROLES.SUPER_ADMIN) {
      return next(new ApiError(403, 'Consolidated report is restricted to Super Admin'));
    }
    return next();
  }
  return requireCompanyContext(req, res, next);
};

router.get(
  '/consolidated',
  requireRoles(ROLES.SUPER_ADMIN),
  reportController.getConsolidatedReport
);

router.get(
  '/company',
  requireCompanyContext,
  requirePermission(MODULES.REPORTS, ACTIONS.VIEW),
  reportController.getCompanySalesReport
);

router.get(
  '/employees',
  requireCompanyContext,
  requirePermission(MODULES.REPORTS, ACTIONS.VIEW),
  reportController.getEmployeePerformanceReport
);

router.get(
  '/pipeline-sources',
  requireCompanyContext,
  requirePermission(MODULES.REPORTS, ACTIONS.VIEW),
  reportController.getPipelineAndSourceReport
);

router.get(
  '/products',
  requireCompanyContext,
  requirePermission(MODULES.REPORTS, ACTIONS.VIEW),
  reportController.getProductPerformanceReport
);

router.get(
  '/customers',
  requireCompanyContext,
  requirePermission(MODULES.REPORTS, ACTIONS.VIEW),
  reportController.getCustomerSummaryReport
);

router.get(
  '/contacts',
  requireCompanyContext,
  requirePermission(MODULES.REPORTS, ACTIONS.VIEW),
  reportController.getContactSourceReport
);

router.get(
  '/export/pdf',
  requireCompanyUnlessConsolidated,
  requirePermission(MODULES.REPORTS, ACTIONS.EXPORT),
  reportController.exportReportPdf
);

router.post(
  '/whatsapp-send',
  requireCompanyUnlessConsolidated,
  requirePermission(MODULES.REPORTS, ACTIONS.EXPORT),
  reportController.sendReportPdfOnWhatsApp
);

export default router;
