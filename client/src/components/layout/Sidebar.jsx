import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BellRing,
  BookUser,
  Briefcase,
  Building2,
  ChevronDown,
  ClipboardList,
  Factory,
  FileCheck2,
  FileText,
  FolderKanban,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  PanelLeftClose,
  ShieldCheck,
  Tag,
  UserCheck,
  Users
} from 'lucide-react';
import vishwakarmaPlastLogo from '../../assets/images/vishwakarma-plast-logo.jpg';
import vishwakarmaExtrusionLogo from '../../assets/images/vishwakarma-extrusion-logo.jpg';
import { ROLES, ROLE_LABELS } from '../../config/constants.js';
import { ACTIONS, MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { resolveAssetUrl } from '../../utils/formatters.js';
import './Sidebar.css';

const MAIN_NAV_ITEMS = [
  { label: 'Dashboard', to: ROUTES.HOME, icon: LayoutDashboard, module: MODULES.DASHBOARD },
  { label: 'Contact Master', to: ROUTES.CONTACTS, icon: BookUser, module: MODULES.CONTACTS }
];

const SALES_NAV_ITEMS = [
  { label: 'Lead Management', to: ROUTES.LEADS, icon: UserCheck, module: MODULES.LEADS },
  { label: 'Quotation Management', to: ROUTES.QUOTATIONS, icon: FileText, module: MODULES.QUOTATIONS },
  { label: 'Followup Management', to: ROUTES.FOLLOW_UPS, icon: BellRing, module: MODULES.FOLLOW_UPS },
  { label: 'Order Management', to: ROUTES.ORDERS, icon: ClipboardList, module: MODULES.ORDERS },
  { label: 'Customer List', to: ROUTES.CUSTOMERS, icon: Users, module: MODULES.CUSTOMERS },
  { label: 'Sales Report', to: ROUTES.REPORTS, icon: BarChart3, module: MODULES.REPORTS }
];

const MASTER_NAV_ITEMS = [
  { label: 'Companies', to: ROUTES.COMPANIES, icon: Building2, roles: [ROLES.SUPER_ADMIN] },
  { label: 'Products', to: ROUTES.PRODUCTS, icon: Package, module: MODULES.PRODUCTS },
  { label: 'Spec Presets', to: ROUTES.MASTERS_SPEC_PRESETS, icon: Layers, module: MODULES.PRODUCTS },
  { label: 'Geo Assignment', to: ROUTES.ASSIGNMENT_RULES, icon: MapPin, module: MODULES.LEAD_ASSIGNMENT },
  { label: 'Custom Labels', to: ROUTES.LABELS, icon: Tag, module: MODULES.LABELS },
  {
    label: 'Sources & Industry',
    to: ROUTES.MASTERS_SOURCES,
    icon: Factory,
    anyModules: [MODULES.CONTACTS, MODULES.LEADS]
  },
  {
    label: 'Payment & Terms',
    to: ROUTES.MASTERS_PAYMENT_TERMS,
    icon: FileCheck2,
    anyModules: [MODULES.QUOTATIONS, MODULES.PRODUCTS]
  },
  {
    label: 'Bank & Closing',
    to: ROUTES.MASTERS_BANK_CLOSING,
    icon: Landmark,
    anyModules: [MODULES.QUOTATIONS, MODULES.PRODUCTS]
  },
  {
    label: 'WhatsApp Setup',
    to: ROUTES.MASTERS_WHATSAPP,
    icon: MessageCircle,
    roles: [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER]
  },
  { label: 'Users & Access', to: ROUTES.USERS, icon: ShieldCheck, module: MODULES.USERS }
];

export default function Sidebar({ isOpen, onClose, onExpand }) {
  const { user, logout } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const { pathname } = useLocation();
  const masterSectionRef = useRef(null);

  const canViewItem = (item) => {
    if (item.roles && !item.roles.includes(user?.role)) return false;
    if (item.module && !can(item.module, ACTIONS.VIEW)) return false;
    if (item.anyModules && !item.anyModules.some((m) => can(m, ACTIONS.VIEW))) return false;
    return true;
  };

  const visibleMainItems = MAIN_NAV_ITEMS.filter(canViewItem);
  const visibleSalesItems = SALES_NAV_ITEMS.filter(canViewItem);
  const visibleMasterItems = MASTER_NAV_ITEMS.filter(canViewItem);

  const hasActiveSalesChild = useMemo(
    () =>
      visibleSalesItems.some(
        (item) =>
          pathname === item.to ||
          pathname.startsWith(`${item.to}/`) ||
          (item.to === ROUTES.LEADS && pathname === ROUTES.LEAD_PIPELINE)
      ),
    [visibleSalesItems, pathname]
  );

  const hasActiveMasterChild = useMemo(
    () =>
      visibleMasterItems.some((item) =>
        pathname === item.to || pathname.startsWith(`${item.to}/`)
      ),
    [visibleMasterItems, pathname]
  );

  const [salesOpen, setSalesOpen] = useState(hasActiveSalesChild);
  const [masterOpen, setMasterOpen] = useState(hasActiveMasterChild);

  useEffect(() => {
    if (hasActiveSalesChild) {
      setSalesOpen(true);
    }
  }, [hasActiveSalesChild]);

  useEffect(() => {
    if (hasActiveMasterChild) {
      setMasterOpen(true);
    }
  }, [hasActiveMasterChild]);

  const resolvedSingleLogo = activeCompany?.logoPath
    ? resolveAssetUrl(activeCompany.logoPath)
    : activeCompany?.name?.toLowerCase().includes('extrusion')
      ? vishwakarmaExtrusionLogo
      : vishwakarmaPlastLogo;

  const handleNavClick = () => {
    if (window.innerWidth <= 960) {
      onClose();
    }
  };

  const handleToggleSales = () => {
    if (!isOpen) {
      onExpand?.();
      setSalesOpen(true);
      return;
    }
    setSalesOpen((prev) => !prev);
  };

  const handleToggleMaster = () => {
    if (!isOpen) {
      onExpand?.();
      setMasterOpen(true);
      return;
    }
    setMasterOpen((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => {
          masterSectionRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }
      return next;
    });
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside className={`crm-sidebar ${isOpen ? 'is-open' : 'is-collapsed'}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand-wrap">
            {isOpen ? (
              isAllCompaniesMode ? (
                <div className="sidebar-dual-logos" title="Vishwakarma Plast & Extrusion Technik">
                  <img
                    src={vishwakarmaPlastLogo}
                    alt="Vishwakarma Plast"
                    className="sidebar-logo-dual-img"
                  />
                  <span className="sidebar-logo-sep" aria-hidden="true" />
                  <img
                    src={vishwakarmaExtrusionLogo}
                    alt="Vishwakarma Extrusion Technik"
                    className="sidebar-logo-dual-img"
                  />
                </div>
              ) : (
                <img
                  src={resolvedSingleLogo}
                  alt={activeCompany?.name || 'Vishwakarma Group'}
                  className="sidebar-logo-img"
                />
              )
            ) : (
              <div className="sidebar-mini-mark" title={activeCompany?.name || 'Vishwakarma CRM'}>
                <span>{activeCompany?.codePrefix || 'VP'}</span>
              </div>
            )}
          </div>

          {isOpen && (
            <button
              type="button"
              className="sidebar-collapse-btn"
              onClick={onClose}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        <nav className="sidebar-nav" aria-label="Main CRM navigation">
          <div className="sidebar-main-links">
            {visibleMainItems.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === ROUTES.HOME}
                onClick={handleNavClick}
                title={!isOpen ? label : undefined}
                className={({ isActive }) =>
                  `sidebar-nav-link ${isActive ? 'is-active' : ''}`
                }
              >
                <span className="sidebar-nav-icon">
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="sidebar-nav-label">{label}</span>
              </NavLink>
            ))}

            {visibleSalesItems.length > 0 && (
              <div className="sidebar-sales-section">
                <button
                  type="button"
                  className={`sidebar-nav-link sidebar-master-trigger ${
                    hasActiveSalesChild ? 'has-active-child' : ''
                  } ${salesOpen && isOpen ? 'is-expanded' : ''}`}
                  onClick={handleToggleSales}
                  aria-expanded={salesOpen && isOpen}
                  title={!isOpen ? 'Sales Master' : undefined}
                >
                  <span className="sidebar-nav-icon">
                    <Briefcase size={18} strokeWidth={2} />
                  </span>
                  <span className="sidebar-nav-label">Sales Master</span>
                  <span className="sidebar-master-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </button>

                {isOpen && salesOpen && (
                  <div className="sidebar-master-submenu" role="group" aria-label="Sales Master pages">
                    {visibleSalesItems.map(({ label, to, icon: Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        onClick={handleNavClick}
                        className={({ isActive }) =>
                          `sidebar-master-link ${
                            isActive || (to === ROUTES.LEADS && pathname === ROUTES.LEAD_PIPELINE)
                              ? 'is-active'
                              : ''
                          }`
                        }
                      >
                        <span className="sidebar-master-icon">
                          <Icon size={16} strokeWidth={2} />
                        </span>
                        <span className="sidebar-master-label">{label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {visibleMasterItems.length > 0 && (
            <div ref={masterSectionRef} className="sidebar-master-section">
              <button
                type="button"
                className={`sidebar-nav-link sidebar-master-trigger ${
                  hasActiveMasterChild ? 'has-active-child' : ''
                } ${masterOpen && isOpen ? 'is-expanded' : ''}`}
                onClick={handleToggleMaster}
                aria-expanded={masterOpen && isOpen}
                title={!isOpen ? 'CRM Master' : undefined}
              >
                <span className="sidebar-nav-icon">
                  <FolderKanban size={18} strokeWidth={2} />
                </span>
                <span className="sidebar-nav-label">CRM Master</span>
                <span className="sidebar-master-chevron" aria-hidden="true">
                  <ChevronDown size={15} />
                </span>
              </button>

              {isOpen && masterOpen && (
                <div className="sidebar-master-submenu" role="group" aria-label="CRM Master pages">
                  {visibleMasterItems.map(({ label, to, icon: Icon }) => (
                    <NavLink
                      key={to}
                      to={to}
                      onClick={handleNavClick}
                      className={({ isActive }) =>
                        `sidebar-master-link ${isActive ? 'is-active' : ''}`
                      }
                    >
                      <span className="sidebar-master-icon">
                        <Icon size={16} strokeWidth={2} />
                      </span>
                      <span className="sidebar-master-label">{label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-box" title={!isOpen ? user?.name || '' : undefined}>
            <div className="sidebar-user-avatar" aria-hidden="true">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="sidebar-user-meta">
              <span className="sidebar-user-name">{user?.name}</span>
              <span className="sidebar-user-role">
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={logout}
            title={!isOpen ? 'Sign Out' : undefined}
            aria-label="Sign Out"
          >
            <LogOut size={16} />
            <span className="sidebar-logout-label">Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
