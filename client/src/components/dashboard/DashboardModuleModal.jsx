import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Building2, X } from 'lucide-react';
import { EmbeddedModalProvider } from '../../context/EmbeddedModalContext.jsx';
import { useCompany } from '../../hooks/useCompany.js';
import { useIsMobile } from '../../hooks/useIsMobile.js';
import ContactDetailPage from '../../pages/contacts/ContactDetailPage.jsx';
import ContactFormPage from '../../pages/contacts/ContactFormPage.jsx';
import CustomerDetailPage from '../../pages/customers/CustomerDetailPage.jsx';
import CustomerFormPage from '../../pages/customers/CustomerFormPage.jsx';
import FollowUpsPage from '../../pages/followups/FollowUpsPage.jsx';
import LeadDetailPage from '../../pages/leads/LeadDetailPage.jsx';
import LeadFormPage from '../../pages/leads/LeadFormPage.jsx';
import OrderDetailPage from '../../pages/orders/OrderDetailPage.jsx';
import OrderFormPage from '../../pages/orders/OrderFormPage.jsx';
import QuotationDetailPage from '../../pages/quotations/QuotationDetailPage.jsx';
import QuotationFormPage from '../../pages/quotations/QuotationFormPage.jsx';
import './DashboardModuleModal.css';

const LIST_CLOSE_ROUTES = new Set([
  '/contacts',
  '/leads',
  '/leads/pipeline',
  '/customers',
  '/quotations',
  '/orders'
]);

function parseModalRoute(target) {
  const raw = typeof target === 'string' ? target : String(target?.pathname || '');
  const [pathname, query = ''] = raw.split('?');
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  if (LIST_CLOSE_ROUTES.has(cleanPath)) {
    return { close: true };
  }

  // Contacts
  if (cleanPath === '/contacts/new') {
    return { view: 'contact_form', params: {}, search: query, title: 'Add New Contact' };
  }
  const contactEditMatch = cleanPath.match(/^\/contacts\/([^/]+)\/edit$/);
  if (contactEditMatch) {
    return {
      view: 'contact_form',
      params: { id: contactEditMatch[1] },
      search: query,
      title: 'Edit Contact'
    };
  }
  const contactDetailMatch = cleanPath.match(/^\/contacts\/([^/]+)$/);
  if (contactDetailMatch) {
    return {
      view: 'contact_detail',
      params: { id: contactDetailMatch[1] },
      search: query,
      title: 'Contact Details'
    };
  }

  // Leads
  if (cleanPath === '/leads/new') {
    return { view: 'lead_form', params: {}, search: query, title: 'Create New Lead' };
  }
  const leadEditMatch = cleanPath.match(/^\/leads\/([^/]+)\/edit$/);
  if (leadEditMatch) {
    return {
      view: 'lead_form',
      params: { id: leadEditMatch[1] },
      search: query,
      title: 'Edit Lead'
    };
  }
  const leadDetailMatch = cleanPath.match(/^\/leads\/([^/]+)$/);
  if (leadDetailMatch) {
    return {
      view: 'lead_detail',
      params: { id: leadDetailMatch[1] },
      search: query,
      title: 'Lead Pipeline & Details'
    };
  }

  // Follow-ups
  if (cleanPath === '/follow-ups') {
    return {
      view: 'followups',
      params: {},
      search: query,
      title: 'Follow-Ups & Schedule'
    };
  }

  // Customers
  if (cleanPath === '/customers/new') {
    return { view: 'customer_form', params: {}, search: query, title: 'Add New Customer' };
  }
  const customerEditMatch = cleanPath.match(/^\/customers\/([^/]+)\/edit$/);
  if (customerEditMatch) {
    return {
      view: 'customer_form',
      params: { id: customerEditMatch[1] },
      search: query,
      title: 'Edit Customer'
    };
  }
  const customerDetailMatch = cleanPath.match(/^\/customers\/([^/]+)$/);
  if (customerDetailMatch) {
    return {
      view: 'customer_detail',
      params: { id: customerDetailMatch[1] },
      search: query,
      title: 'Customer 360° Profile'
    };
  }

  // Quotations
  if (cleanPath === '/quotations/new') {
    return {
      view: 'quotation_form',
      params: {},
      search: query,
      title: 'Create GST Quotation'
    };
  }
  const quoteEditMatch = cleanPath.match(/^\/quotations\/([^/]+)\/edit$/);
  if (quoteEditMatch) {
    return {
      view: 'quotation_form',
      params: { id: quoteEditMatch[1] },
      search: query,
      title: 'Edit Quotation'
    };
  }
  const quoteDetailMatch = cleanPath.match(/^\/quotations\/([^/]+)$/);
  if (quoteDetailMatch) {
    return {
      view: 'quotation_detail',
      params: { id: quoteDetailMatch[1] },
      search: query,
      title: 'Quotation Preview & Actions'
    };
  }

  // Orders
  if (cleanPath === '/orders/new') {
    return {
      view: 'order_form',
      params: {},
      search: query,
      title: 'Create Sales Order'
    };
  }
  const orderDetailMatch = cleanPath.match(/^\/orders\/([^/]+)$/);
  if (orderDetailMatch) {
    return {
      view: 'order_detail',
      params: { id: orderDetailMatch[1] },
      search: query,
      title: 'Order Details & Tracking'
    };
  }

  return { close: true };
}

/**
 * Renders the exact full module Form/Detail page inside a frosted-glass Dashboard popup
 * so every detail, section, preview, PDF/WhatsApp/Stage action works without leaving Dashboard.
 */
export default function DashboardModuleModal({
  initialRoute,
  companyId = '',
  onClose,
  onSaved
}) {
  const { companies, activeCompany } = useCompany();
  const isMobile = useIsMobile();
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    companyId || activeCompany?._id || ''
  );
  const [history, setHistory] = useState(() => {
    const parsed = parseModalRoute(initialRoute);
    return parsed.close ? [] : [parsed];
  });

  useEffect(() => {
    if (companyId) {
      setSelectedCompanyId(companyId);
    } else if (activeCompany?._id) {
      setSelectedCompanyId(activeCompany._id);
    }
  }, [companyId, activeCompany?._id]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const effectiveCompany = useMemo(() => {
    if (selectedCompanyId) {
      const found = companies.find((c) => String(c._id) === String(selectedCompanyId));
      if (found) return found;
    }
    return activeCompany || null;
  }, [selectedCompanyId, companies, activeCompany]);

  const currentStep = history[history.length - 1] || null;

  const modalNavigate = useCallback(
    (to, options = {}) => {
      const parsed = parseModalRoute(to);
      if (parsed.close) {
        onClose?.();
        return;
      }
      setHistory((prev) => {
        if (options.replace && prev.length > 0) {
          return [...prev.slice(0, -1), parsed];
        }
        return [...prev, parsed];
      });
    },
    [onClose]
  );

  const updateSearch = useCallback((nextSearch) => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      return [...prev.slice(0, -1), { ...last, search: nextSearch }];
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      company: effectiveCompany,
      params: currentStep?.params || {},
      search: currentStep?.search || '',
      navigate: modalNavigate,
      updateSearch,
      onClose,
      onSaved
    }),
    [effectiveCompany, currentStep, modalNavigate, updateSearch, onClose, onSaved]
  );

  if (!currentStep) return null;

  const renderActiveView = () => {
    if (!effectiveCompany?._id) {
      return (
        <div className="dm-company-picker-box">
          <h3>Select Target Company</h3>
          <p>Choose which company workspace you want to open this module popup in:</p>
          <div className="dm-company-grid">
            {companies.map((c) => (
              <button
                key={c._id}
                type="button"
                className="dm-company-option"
                onClick={() => setSelectedCompanyId(c._id)}
              >
                <div>
                  <strong>{c.name}</strong>
                  <span>GSTIN: {c.gstNumber || 'N/A'}</span>
                </div>
                <Building2 size={18} color="#2563eb" />
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (isMobile && currentStep.view?.endsWith('_form')) {
      return (
        <div className="dm-company-picker-box">
          <h3>Mobile View-Only Mode</h3>
          <p>
            Creating or editing CRM records is restricted to Desktop screens. Quotation PDF viewing
            and Central Office WhatsApp PDF sending work normally on mobile.
          </p>
        </div>
      );
    }

    const viewKey = `${effectiveCompany._id}-${currentStep.view}-${currentStep.params?.id || 'new'}`;

    switch (currentStep.view) {
      case 'contact_form':
        return <ContactFormPage key={viewKey} />;
      case 'contact_detail':
        return <ContactDetailPage key={viewKey} />;
      case 'lead_form':
        return <LeadFormPage key={viewKey} />;
      case 'lead_detail':
        return <LeadDetailPage key={viewKey} />;
      case 'followups':
        return <FollowUpsPage key={viewKey} />;
      case 'customer_form':
        return <CustomerFormPage key={viewKey} />;
      case 'customer_detail':
        return <CustomerDetailPage key={viewKey} />;
      case 'quotation_form':
        return <QuotationFormPage key={viewKey} />;
      case 'quotation_detail':
        return <QuotationDetailPage key={viewKey} />;
      case 'order_form':
        return <OrderFormPage key={viewKey} />;
      case 'order_detail':
        return <OrderDetailPage key={viewKey} />;
      default:
        return null;
    }
  };

  const modalNode = (
    <div
      className="dm-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="dm-shell">
        <div className="dm-topbar">
          <div className="dm-topbar-left">
            {effectiveCompany?.codePrefix && (
              <span className="dm-topbar-badge">
                {effectiveCompany.codePrefix} • {effectiveCompany.name}
              </span>
            )}
            <h2 className="dm-topbar-title">{currentStep.title}</h2>
          </div>

          <div className="dm-topbar-actions">
            {history.length > 1 && (
              <button
                type="button"
                className="dm-top-btn"
                onClick={() => setHistory((prev) => prev.slice(0, -1))}
              >
                <ArrowLeft size={14} />
                <span>Previous</span>
              </button>
            )}
            <button
              type="button"
              className="dm-close-btn"
              onClick={onClose}
              aria-label="Close popup"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="dm-body">
          <EmbeddedModalProvider value={contextValue}>
            {renderActiveView()}
          </EmbeddedModalProvider>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
