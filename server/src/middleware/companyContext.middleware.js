import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { getTenantModels, resolveCompanyDbName } from '../config/tenantDbManager.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Enforces strict company-level data separation.
 * - Super Admin must specify an active company via x-company-id header (or ?companyId) for tenant routes.
 * - Non-Super-Admin users are locked exclusively to their assigned company and rejected if requesting another.
 */
export const requireCompanyContext = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required');
  }

  const requestedCompanyId =
    req.headers['x-company-id'] || req.query.companyId || req.params.companyId || null;

  let targetCompanyId = null;

  if (req.user.role === ROLES.SUPER_ADMIN) {
    if (!requestedCompanyId) {
      throw new ApiError(400, 'x-company-id header is required for Super Admin on company-scoped routes');
    }
    targetCompanyId = requestedCompanyId;
  } else {
    const assignedIds = (req.user.assignedCompanyIds || []).map((id) => String(id));
    if (assignedIds.length === 0) {
      throw new ApiError(403, 'No company has been assigned to your account');
    }

    if (requestedCompanyId) {
      if (!assignedIds.includes(String(requestedCompanyId))) {
        throw new ApiError(403, 'Access denied: you are not authorized for this company');
      }
      targetCompanyId = requestedCompanyId;
    } else {
      targetCompanyId = assignedIds[0];
    }
  }

  if (!mongoose.Types.ObjectId.isValid(targetCompanyId)) {
    throw new ApiError(400, 'Invalid company identifier');
  }

  const { Company } = getMasterModels();
  const company = await Company.findById(targetCompanyId).lean();
  if (!company || !company.isActive) {
    throw new ApiError(404, 'Assigned company not found or inactive');
  }

  req.activeCompany = company;
  req.tenantModels = getTenantModels(resolveCompanyDbName(company));
  next();
});

/**
 * Attaches company context when provided or mandatory (for non-Super-Admin users),
 * while allowing Super Admin to operate globally when no x-company-id header is passed.
 */
export const attachOptionalCompanyContext = asyncHandler(async (req, res, next) => {
  const requestedCompanyId =
    req.headers['x-company-id'] || req.query.companyId || req.params.companyId || null;

  if (req.user?.role === ROLES.SUPER_ADMIN && !requestedCompanyId) {
    req.activeCompany = null;
    req.tenantModels = null;
    return next();
  }

  return requireCompanyContext(req, res, next);
});
