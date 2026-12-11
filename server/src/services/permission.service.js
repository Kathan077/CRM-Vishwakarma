import { getDefaultPermissionsForRole, ALL_MODULES, ALL_ACTIONS, MODULES } from '../config/permissions.js';
import { resolveEffectivePermissions } from '../middleware/permission.middleware.js';

export const sanitizePermissionsInput = (inputPermissions = {}, allowCompanyManagement = false) => {
  const sanitized = {};
  for (const mod of ALL_MODULES) {
    if (inputPermissions[mod]) {
      sanitized[mod] = {};
      for (const act of ALL_ACTIONS) {
        if (typeof inputPermissions[mod][act] === 'boolean') {
          if (!allowCompanyManagement && mod === MODULES.COMPANIES && act !== 'view') {
            sanitized[mod][act] = false;
          } else {
            sanitized[mod][act] = inputPermissions[mod][act];
          }
        }
      }
    }
  }
  return sanitized;
};

export const getUserEffectivePermissions = (user) => {
  return resolveEffectivePermissions(user);
};

export const getRoleTemplatePermissions = (role) => {
  return getDefaultPermissionsForRole(role);
};

