import { ROLES } from '../config/constants.js';
import { getDefaultPermissionsForRole } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';

export const resolveEffectivePermissions = (user) => {
  const defaults = getDefaultPermissionsForRole(user.role);
  const custom = user.permissions || {};
  const merged = {};

  for (const mod of Object.keys(defaults)) {
    merged[mod] = {
      ...defaults[mod],
      ...(custom[mod] || {})
    };
  }
  return merged;
};

export const hasModulePermission = (user, moduleName, actionName) => {
  if (!user) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;

  const effective = resolveEffectivePermissions(user);
  return Boolean(effective[moduleName]?.[actionName]);
};

export const requireRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'Access denied for your role'));
  }
  return next();
};

export const requirePermission = (moduleName, actionName) => (req, _res, next) => {
  if (!hasModulePermission(req.user, moduleName, actionName)) {
    return next(
      new ApiError(403, `Permission denied: requires '${actionName}' access on '${moduleName}'`)
    );
  }
  return next();
};

