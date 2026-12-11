import { useContext } from 'react';
import { PermissionContext } from '../context/PermissionContext.jsx';

export const usePermission = () => {
  const ctx = useContext(PermissionContext);
  if (!ctx) {
    throw new Error('usePermission must be used inside a PermissionProvider');
  }
  return ctx;
};

