import { Navigate, Outlet } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import Loader from '../common/Loader.jsx';

export default function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return <Loader label="Loading your CRM workspace..." fullScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  return <Outlet />;
}

