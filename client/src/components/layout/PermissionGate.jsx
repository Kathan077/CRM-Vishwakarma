import { usePermission } from '../../hooks/usePermission.js';

export default function PermissionGate({ module, action = 'view', fallback = null, children }) {
  const { can } = usePermission();
  if (!can(module, action)) {
    return fallback;
  }
  return children;
}

