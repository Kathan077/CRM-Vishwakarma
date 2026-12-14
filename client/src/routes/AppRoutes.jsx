import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import AppShell from '../components/layout/AppShell.jsx';
import ProtectedRoute from '../components/layout/ProtectedRoute.jsx';
import { ROLES } from '../config/constants.js';
import { MODULES } from '../config/permissions.js';
import { ROUTES } from '../config/routes.js';
import { useAuth } from '../hooks/useAuth.js';
import { usePermission } from '../hooks/usePermission.js';
import ChangePasswordPage from '../pages/auth/ChangePasswordPage.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import UnauthorizedPage from '../pages/auth/UnauthorizedPage.jsx';
import CompanyDetailPage from '../pages/companies/CompanyDetailPage.jsx';
import CompanyFormPage from '../pages/companies/CompanyFormPage.jsx';
import CompanyListPage from '../pages/companies/CompanyListPage.jsx';
import ContactDetailPage from '../pages/contacts/ContactDetailPage.jsx';
import ContactFormPage from '../pages/contacts/ContactFormPage.jsx';
import ContactListPage from '../pages/contacts/ContactListPage.jsx';
import CustomerDetailPage from '../pages/customers/CustomerDetailPage.jsx';
import CustomerFormPage from '../pages/customers/CustomerFormPage.jsx';
import CustomerListPage from '../pages/customers/CustomerListPage.jsx';
import DashboardRouterPage from '../pages/dashboard/DashboardRouterPage.jsx';
import FollowUpsPage from '../pages/followups/FollowUpsPage.jsx';
import LabelsPage from '../pages/labels/LabelsPage.jsx';
import BankClosingMasterPage from '../pages/masters/BankClosingMasterPage.jsx';
import PaymentTermsMasterPage from '../pages/masters/PaymentTermsMasterPage.jsx';
import SourcesIndustryMasterPage from '../pages/masters/SourcesIndustryMasterPage.jsx';
import SpecPresetsMasterPage from '../pages/masters/SpecPresetsMasterPage.jsx';
import WhatsAppSetupMasterPage from '../pages/masters/WhatsAppSetupMasterPage.jsx';
import AssignmentRulesPage from '../pages/leads/AssignmentRulesPage.jsx';
import LeadDetailPage from '../pages/leads/LeadDetailPage.jsx';
import LeadFormPage from '../pages/leads/LeadFormPage.jsx';
import LeadListPage from '../pages/leads/LeadListPage.jsx';
import LeadPipelinePage from '../pages/leads/LeadPipelinePage.jsx';
import OrderDetailPage from '../pages/orders/OrderDetailPage.jsx';
import OrderFormPage from '../pages/orders/OrderFormPage.jsx';
import OrderListPage from '../pages/orders/OrderListPage.jsx';
import ProductFormPage from '../pages/products/ProductFormPage.jsx';
import ProductListPage from '../pages/products/ProductListPage.jsx';
import QuotationDetailPage from '../pages/quotations/QuotationDetailPage.jsx';
import QuotationFormPage from '../pages/quotations/QuotationFormPage.jsx';
import QuotationListPage from '../pages/quotations/QuotationListPage.jsx';
import CompanyReportsPage from '../pages/reports/CompanyReportsPage.jsx';
import PermissionMatrixPage from '../pages/users/PermissionMatrixPage.jsx';
import UserFormPage from '../pages/users/UserFormPage.jsx';
import UserListPage from '../pages/users/UserListPage.jsx';

function MobileViewOnlyNotice() {
  const navigate = useNavigate();
  return (
    <div
      style={{
        maxWidth: 520,
        margin: '32px auto',
        padding: '24px 20px',
        borderRadius: 18,
        background: 'rgba(255, 255, 255, 0.88)',
        border: '1px solid rgba(15, 53, 84, 0.14)',
        boxShadow: '0 18px 36px -18px rgba(15, 53, 84, 0.2)',
        textAlign: 'center'
      }}
    >
      <h2 style={{ margin: '0 0 8px', color: '#0f3554', fontSize: '1.15rem' }}>
        Mobile View-Only Mode
      </h2>
      <p style={{ margin: '0 0 18px', color: '#475569', fontSize: '0.9rem', lineHeight: 1.5 }}>
        Creating or editing CRM records is enabled on Desktop screens only. On mobile, you can
        freely view Leads, Contacts, Quotation PDFs, and send PDFs via Central Office WhatsApp.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => navigate(-1)}
          style={{
            padding: '9px 16px',
            borderRadius: 10,
            border: '1px solid #cbd5e1',
            background: '#fff',
            color: '#0f172a',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Go Back
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.QUOTATIONS)}
          style={{
            padding: '9px 16px',
            borderRadius: 10,
            border: 'none',
            background: '#0f3554',
            color: '#fff',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Open Quotations
        </button>
      </div>
    </div>
  );
}

function RequireRole({ roles, desktopOnly = false }) {
  const { user } = useAuth();
  const { isMobileReadOnly } = usePermission();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to={ROUTES.HOME} replace />;
  }
  if (desktopOnly && isMobileReadOnly) {
    return <MobileViewOnlyNotice />;
  }
  return <Outlet />;
}

function RequirePermission({ module, action = 'view' }) {
  const { can, isMobileReadOnly } = usePermission();
  if (isMobileReadOnly && action !== 'view') {
    return <MobileViewOnlyNotice />;
  }
  if (!can(module, action)) {
    return <Navigate to={ROUTES.HOME} replace />;
  }
  return <Outlet />;
}

function RequireAnyPermission({ modules = [], action = 'view' }) {
  const { can, isMobileReadOnly } = usePermission();
  if (isMobileReadOnly && action !== 'view') {
    return <MobileViewOnlyNotice />;
  }
  if (!modules.some((m) => can(m, action))) {
    return <Navigate to={ROUTES.HOME} replace />;
  }
  return <Outlet />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.LOGIN} element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path={ROUTES.HOME} element={<DashboardRouterPage />} />

          <Route element={<RequireRole roles={[ROLES.SUPER_ADMIN]} />}>
            <Route path={ROUTES.COMPANIES} element={<CompanyListPage />} />
            <Route path={ROUTES.COMPANIES_DETAIL} element={<CompanyDetailPage />} />
          </Route>
          <Route element={<RequireRole roles={[ROLES.SUPER_ADMIN]} desktopOnly />}>
            <Route path={ROUTES.COMPANIES_NEW} element={<CompanyFormPage />} />
            <Route path={ROUTES.COMPANIES_EDIT} element={<CompanyFormPage />} />
          </Route>

          <Route element={<RequirePermission module={MODULES.USERS} action="view" />}>
            <Route path={ROUTES.USERS} element={<UserListPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.USERS} action="add" />}>
            <Route path={ROUTES.USERS_NEW} element={<UserFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.USERS} action="edit" />}>
            <Route path={ROUTES.USERS_EDIT} element={<UserFormPage />} />
            <Route path={ROUTES.USERS_PERMISSIONS} element={<PermissionMatrixPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.CONTACTS} action="view" />}>
            <Route path={ROUTES.CONTACTS} element={<ContactListPage />} />
            <Route path={ROUTES.CONTACTS_DETAIL} element={<ContactDetailPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.CONTACTS} action="add" />}>
            <Route path={ROUTES.CONTACTS_NEW} element={<ContactFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.CONTACTS} action="edit" />}>
            <Route path={ROUTES.CONTACTS_EDIT} element={<ContactFormPage />} />
          </Route>

          <Route element={<RequirePermission module={MODULES.LEADS} action="view" />}>
            <Route path={ROUTES.LEADS} element={<LeadListPage />} />
            <Route path={ROUTES.LEAD_PIPELINE} element={<LeadPipelinePage />} />
            <Route path={ROUTES.LEADS_DETAIL} element={<LeadDetailPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.LEADS} action="add" />}>
            <Route path={ROUTES.LEADS_NEW} element={<LeadFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.LEADS} action="edit" />}>
            <Route path={ROUTES.LEADS_EDIT} element={<LeadFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.LEAD_ASSIGNMENT} action="view" />}>
            <Route path={ROUTES.ASSIGNMENT_RULES} element={<AssignmentRulesPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.CUSTOMERS} action="view" />}>
            <Route path={ROUTES.CUSTOMERS} element={<CustomerListPage />} />
            <Route path={ROUTES.CUSTOMERS_DETAIL} element={<CustomerDetailPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.CUSTOMERS} action="add" />}>
            <Route path={ROUTES.CUSTOMERS_NEW} element={<CustomerFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.CUSTOMERS} action="edit" />}>
            <Route path={ROUTES.CUSTOMERS_EDIT} element={<CustomerFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.FOLLOW_UPS} action="view" />}>
            <Route path={ROUTES.FOLLOW_UPS} element={<FollowUpsPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.PRODUCTS} action="view" />}>
            <Route path={ROUTES.PRODUCTS} element={<ProductListPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.PRODUCTS} action="add" />}>
            <Route path={ROUTES.PRODUCTS_NEW} element={<ProductFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.PRODUCTS} action="edit" />}>
            <Route path={ROUTES.PRODUCTS_EDIT} element={<ProductFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.QUOTATIONS} action="view" />}>
            <Route path={ROUTES.QUOTATIONS} element={<QuotationListPage />} />
            <Route path={ROUTES.QUOTATIONS_DETAIL} element={<QuotationDetailPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.QUOTATIONS} action="add" />}>
            <Route path={ROUTES.QUOTATIONS_NEW} element={<QuotationFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.QUOTATIONS} action="edit" />}>
            <Route path={ROUTES.QUOTATIONS_EDIT} element={<QuotationFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.ORDERS} action="view" />}>
            <Route path={ROUTES.ORDERS} element={<OrderListPage />} />
            <Route path={ROUTES.ORDERS_DETAIL} element={<OrderDetailPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.ORDERS} action="add" />}>
            <Route path={ROUTES.ORDERS_NEW} element={<OrderFormPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.LABELS} action="view" />}>
            <Route path={ROUTES.LABELS} element={<LabelsPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.REPORTS} action="view" />}>
            <Route path={ROUTES.REPORTS} element={<CompanyReportsPage />} />
          </Route>
          <Route
            element={
              <RequireAnyPermission modules={[MODULES.CONTACTS, MODULES.LEADS]} action="view" />
            }
          >
            <Route path={ROUTES.MASTERS_SOURCES} element={<SourcesIndustryMasterPage />} />
          </Route>
          <Route element={<RequirePermission module={MODULES.PRODUCTS} action="view" />}>
            <Route path={ROUTES.MASTERS_SPEC_PRESETS} element={<SpecPresetsMasterPage />} />
          </Route>
          <Route
            element={
              <RequireAnyPermission
                modules={[MODULES.QUOTATIONS, MODULES.PRODUCTS]}
                action="view"
              />
            }
          >
            <Route path={ROUTES.MASTERS_PAYMENT_TERMS} element={<PaymentTermsMasterPage />} />
            <Route path={ROUTES.MASTERS_BANK_CLOSING} element={<BankClosingMasterPage />} />
          </Route>
          <Route element={<RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER]} />}>
            <Route path={ROUTES.MASTERS_WHATSAPP} element={<WhatsAppSetupMasterPage />} />
          </Route>
          <Route path={ROUTES.CHANGE_PASSWORD} element={<ChangePasswordPage />} />
          <Route path={ROUTES.UNAUTHORIZED} element={<UnauthorizedPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
    </Routes>
  );
}
