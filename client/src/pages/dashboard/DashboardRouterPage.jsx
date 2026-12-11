import { ROLES } from '../../config/constants.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import CompanyDashboard from './CompanyDashboard.jsx';
import EmployeeDashboard from './EmployeeDashboard.jsx';
import SuperAdminDashboard from './SuperAdminDashboard.jsx';

export default function DashboardRouterPage() {
  const { user } = useAuth();
  const { isAllCompaniesMode } = useCompany();

  if (user?.role === ROLES.SUPER_ADMIN) {
    return isAllCompaniesMode ? <SuperAdminDashboard /> : <CompanyDashboard />;
  }

  if (user?.role === ROLES.SALES_EMPLOYEE) {
    return <EmployeeDashboard />;
  }

  return <CompanyDashboard />;
}

