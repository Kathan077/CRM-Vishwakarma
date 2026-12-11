import { createContext, useCallback, useMemo } from 'react';
import { ROLES } from '../config/constants.js';
import { useAuth } from '../hooks/useAuth.js';
import { useIsMobile } from '../hooks/useIsMobile.js';

export const PermissionContext = createContext(null);

const MOBILE_WRITE_ACTIONS = new Set(['add', 'edit', 'delete', 'assign', 'approve']);

export const PermissionProvider = ({ children }) => {
  const { user } = useAuth();
  const isMobileReadOnly = useIsMobile();

  const can = useCallback(
    (moduleName, actionName = 'view') => {
      if (!user) return false;
      if (isMobileReadOnly && MOBILE_WRITE_ACTIONS.has(actionName)) {
        return false;
      }
      if (user.role === ROLES.SUPER_ADMIN) return true;
      return Boolean(user.effectivePermissions?.[moduleName]?.[actionName]);
    },
    [user, isMobileReadOnly]
  );

  const value = useMemo(
    () => ({ can, isMobileReadOnly }),
    [can, isMobileReadOnly]
  );

  return (
    <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
  );
};

