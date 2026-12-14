import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar,
  ChevronRight,
  KeyRound,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { ROLES, ROLE_LABELS } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePermission } from '../../hooks/usePermission.js';
import { whatsappService } from '../../services/whatsappService.js';
import WhatsAppConnectModal from '../whatsapp/WhatsAppConnectModal.jsx';
import CompanySwitcher from './CompanySwitcher.jsx';
import './Topbar.css';

const ROUTE_TITLES = {
  [ROUTES.HOME]: 'Dashboard',
  [ROUTES.COMPANIES]: 'Companies',
  [ROUTES.USERS]: 'Users & Access',
  [ROUTES.CONTACTS]: 'Contacts',
  [ROUTES.LEADS]: 'Leads',
  [ROUTES.LEAD_PIPELINE]: 'Lead Pipeline',
  [ROUTES.ASSIGNMENT_RULES]: 'Geo Assignment',
  [ROUTES.CUSTOMERS]: 'Customers',
  [ROUTES.FOLLOW_UPS]: 'Follow-ups',
  [ROUTES.PRODUCTS]: 'Products',
  [ROUTES.QUOTATIONS]: 'Quotations',
  [ROUTES.ORDERS]: 'Orders',
  [ROUTES.LABELS]: 'Custom Labels',
  [ROUTES.REPORTS]: 'Reports',
  [ROUTES.MASTERS_SOURCES]: 'Sources & Industry Master',
  [ROUTES.MASTERS_SPEC_PRESETS]: 'Tech Spec Presets Master',
  [ROUTES.MASTERS_PAYMENT_TERMS]: 'Payment & Terms Master',
  [ROUTES.MASTERS_BANK_CLOSING]: 'Bank & Closing Master',
  [ROUTES.MASTERS_WHATSAPP]: 'WhatsApp Setup',
  [ROUTES.CHANGE_PASSWORD]: 'Change Password',
  [ROUTES.UNAUTHORIZED]: 'Access Restricted'
};

export default function Topbar({ sidebarOpen, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { can } = usePermission();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  const [waStatus, setWaStatus] = useState({ connected: false, phoneNumber: '' });
  const [waModalOpen, setWaModalOpen] = useState(false);

  useEffect(() => {
    if (!user?._id) return undefined;
    let active = true;
    whatsappService
      .getStatus()
      .then((data) => {
        if (active && data) setWaStatus(data);
      })
      .catch(() => {});

    const handleStatusEvent = (ev) => {
      if (ev?.detail) {
        setWaStatus(ev.detail);
      }
    };
    window.addEventListener('crm-whatsapp-status-changed', handleStatusEvent);
    return () => {
      active = false;
      window.removeEventListener('crm-whatsapp-status-changed', handleStatusEvent);
    };
  }, [user?._id]);

  const canViewFollowUps = can(MODULES.FOLLOW_UPS, 'view');
  const isCalendarActive =
    pathname === ROUTES.FOLLOW_UPS && new URLSearchParams(search).get('view') === 'calendar';

  const currentPageLabel = ROUTE_TITLES[pathname] || 'Workspace';
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const userInitial = user?.name?.charAt(0)?.toUpperCase() || 'U';
  const roleLabel = ROLE_LABELS[user?.role] || user?.role;

  return (
    <header className="crm-topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-menu-btn"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>

        <nav className="topbar-breadcrumb" aria-label="Current location">
          <span className="topbar-crumb-root">Vishwakarma CRM</span>
          <ChevronRight size={14} className="topbar-crumb-sep" aria-hidden="true" />
          <span className="topbar-crumb-current">{currentPageLabel}</span>
        </nav>
      </div>

      <div className="topbar-right">
        <CompanySwitcher />

        <button
          type="button"
          className={`topbar-wa-pill ${waStatus?.connected ? 'is-connected' : ''}`}
          onClick={() => setWaModalOpen(true)}
          title={
            waStatus?.connected
              ? `Central Office WhatsApp linked (+${waStatus.phoneNumber || 'Active'})`
              : [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(user?.role)
                ? 'Connect Central Office WhatsApp via QR code'
                : 'Central Office WhatsApp status'
          }
        >
          <MessageCircle size={14} aria-hidden="true" />
          <span className="topbar-wa-dot" aria-hidden="true" />
          <span>{waStatus?.connected ? 'Office WA Linked' : 'Office WhatsApp'}</span>
        </button>

        {canViewFollowUps ? (
          <button
            type="button"
            className={`topbar-status-pill is-clickable ${isCalendarActive ? 'is-active' : ''}`}
            title="Open Follow-up Calendar"
            onClick={() => navigate(`${ROUTES.FOLLOW_UPS}?view=calendar`)}
          >
            <Calendar size={14} className="topbar-date-icon" aria-hidden="true" />
            <span>{todayLabel} · Calendar</span>
          </button>
        ) : (
          <div className="topbar-status-pill" title="Today">
            <Calendar size={14} className="topbar-date-icon" aria-hidden="true" />
            <span>{todayLabel}</span>
          </div>
        )}

        <div className="topbar-profile-card">
          <span className="topbar-avatar" aria-hidden="true">
            {userInitial}
          </span>
          <div className="topbar-profile-meta">
            <span className="topbar-profile-name">{user?.name}</span>
            <span className="topbar-profile-role">{roleLabel}</span>
          </div>
        </div>

        <button
          type="button"
          className={`topbar-password-icon-btn ${
            pathname === ROUTES.CHANGE_PASSWORD ? 'is-active' : ''
          }`}
          onClick={() => navigate(ROUTES.CHANGE_PASSWORD)}
          title="Change Password"
          aria-label="Change Password"
        >
          <KeyRound size={16} />
        </button>

        <button
          type="button"
          className="topbar-logout-icon-btn"
          onClick={logout}
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut size={16} />
        </button>
      </div>

      <WhatsAppConnectModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        onConnected={(nextStatus) => setWaStatus(nextStatus)}
      />
    </header>
  );
}
