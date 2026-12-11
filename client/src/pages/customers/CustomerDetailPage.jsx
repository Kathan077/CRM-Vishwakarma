import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  FileBadge2,
  FileText,
  Mail,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Pencil,
  Phone,
  Target,
  User,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { useToast } from '../../hooks/useToast.js';
import { customerService } from '../../services/customerService.js';
import { formatDate, formatDateTime, formatINR, getInitials } from '../../utils/formatters.js';
import './CustomerDetailPage.css';

const HISTORY_TABS = [
  { key: 'leads', label: 'Leads' },
  { key: 'quotations', label: 'Quotations' },
  { key: 'orders', label: 'Orders' },
  { key: 'followUps', label: 'Follow-ups' },
  { key: 'communication', label: 'Activity Log' }
];

export default function CustomerDetailPage() {
  const { params, navigate, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('leads');

  const fetchProfile = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await customerService.getCustomerProfile(id);
      setProfile(data);
    } catch (err) {
      toast.error(err.message || 'Unable to load customer profile.');
      navigate(ROUTES.CUSTOMERS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, id, navigate, toast]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  if (isAllCompaniesMode) {
    return (
      <div className="customer-detail-page">
        <PageHeader title="Customer 360° Profile" subtitle="Select a company to view profile" />
        <CompanyScopePrompt moduleName="Customer Profile" />
      </div>
    );
  }

  if (loading || !profile) {
    return <Loader label="Loading 360° customer profile..." />;
  }

  const { customer, history = {} } = profile;
  const {
    leads = [],
    quotations = [],
    orders = [],
    followUps = [],
    communicationHistory = []
  } = history;

  const fullLocation = [customer.address, customer.city, customer.state]
    .filter(Boolean)
    .join(', ');

  const tabCounts = {
    leads: leads.length,
    quotations: quotations.length,
    orders: orders.length,
    followUps: followUps.length,
    communication: communicationHistory.length
  };

  return (
    <div className="customer-detail-page">
      <PageHeader
        title="Customer 360° Profile"
        subtitle={`Complete commercial & communication timeline inside ${activeCompany?.name || 'company'}`}
        actions={
          <div className="customer-detail-header-actions">
            <PermissionGate module={MODULES.CUSTOMERS} action="edit">
              <Button icon={Pencil} onClick={() => navigate(`/customers/${id}/edit`)}>
                Edit Customer
              </Button>
            </PermissionGate>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.CUSTOMERS)}>
              Back to Directory
            </Button>
          </div>
        }
      />

      {/* Customer Identity Hero Card */}
      <section className="customer-hero-card">
        <div className="customer-hero-main">
          <span className="customer-hero-avatar">{getInitials(customer.customerName)}</span>

          <div className="customer-hero-info">
            <div className="customer-hero-title-row">
              <h2>{customer.customerName}</h2>
              <span
                className={`customer-hero-status ${
                  customer.isActive ? 'is-active' : 'is-inactive'
                }`}
              >
                {customer.isActive ? 'Active' : 'Inactive'}
              </span>
              {customer.gstNumber && (
                <span className="customer-hero-gst">
                  <FileBadge2 size={12} />
                  <span>{customer.gstNumber}</span>
                </span>
              )}
            </div>

            <div className="customer-hero-meta-grid">
              <span>
                <User size={14} />
                <strong>{customer.contactPerson}</strong>
              </span>
              <span>
                <Phone size={14} />
                <span>{customer.mobileNumber}</span>
              </span>
              {customer.email && (
                <span>
                  <Mail size={14} />
                  <span>{customer.email}</span>
                </span>
              )}
              {fullLocation && (
                <span>
                  <MapPin size={14} />
                  <span>{fullLocation}</span>
                </span>
              )}
              <span>
                <UserCheck size={14} />
                <span>
                  Owner: <strong>{customer.assignedToUser?.name || 'Unassigned'}</strong>
                </span>
              </span>
            </div>

            {Array.isArray(customer.labelIds) && customer.labelIds.length > 0 && (
              <div className="customer-hero-labels">
                {customer.labelIds.map((lbl) => (
                  <LabelTag key={lbl._id} name={lbl.name} color={lbl.color} />
                ))}
              </div>
            )}

            {customer.remarks && (
              <p className="customer-hero-remarks">
                <strong>Remarks:</strong> {customer.remarks}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 360 KPI Metrics */}
      <section className="customer-kpi-strip" aria-label="Customer history summary">
        <div className="customer-kpi-card">
          <Target size={18} />
          <div>
            <span>Linked Leads</span>
            <strong>{leads.length}</strong>
          </div>
        </div>
        <div className="customer-kpi-card">
          <FileText size={18} />
          <div>
            <span>Quotations</span>
            <strong>{quotations.length}</strong>
          </div>
        </div>
        <div className="customer-kpi-card">
          <PackageCheck size={18} />
          <div>
            <span>Orders</span>
            <strong>{orders.length}</strong>
          </div>
        </div>
        <div className="customer-kpi-card">
          <CalendarClock size={18} />
          <div>
            <span>Follow-ups</span>
            <strong>{followUps.length}</strong>
          </div>
        </div>
      </section>

      {/* 360 Tabbed History Panel */}
      <section className="customer-history-card">
        <div className="customer-history-tabs" role="tablist">
          {HISTORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`customer-history-tab ${activeTab === tab.key ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="customer-tab-count">{tabCounts[tab.key]}</span>
            </button>
          ))}
        </div>

        <div className="customer-history-body">
          {activeTab === 'leads' && (
            leads.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No linked leads yet"
                description="Leads matched by phone or converted to this customer will appear here."
              />
            ) : (
              <div className="customer-history-list">
                {leads.map((lead) => (
                  <article key={lead._id} className="customer-history-row">
                    <div>
                      <div className="history-row-title">
                        <span className="history-code-chip">{lead.leadNumber}</span>
                        <strong>{lead.customerOrCompanyName}</strong>
                        <span className="history-stage-pill">{lead.status}</span>
                      </div>
                      <p className="history-row-sub">
                        {lead.city}, {lead.state} · Source: {lead.source || 'Direct'} · Owner:{' '}
                        {lead.assignedToUser?.name || 'Unassigned'}
                      </p>
                    </div>
                    <span className="history-date">{formatDate(lead.createdAt)}</span>
                  </article>
                ))}
              </div>
            )
          )}

          {activeTab === 'quotations' && (
            quotations.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No quotations created"
                description="All quotations generated for this customer will list here with total value and status."
              />
            ) : (
              <div className="customer-history-list">
                {quotations.map((qt) => (
                  <article key={qt._id} className="customer-history-row">
                    <div>
                      <div className="history-row-title">
                        <span className="history-code-chip">{qt.quotationNumber}</span>
                        <strong>{formatINR(qt.grandTotal)}</strong>
                        <span className="history-stage-pill">{qt.status}</span>
                      </div>
                      <p className="history-row-sub">
                        Valid until {formatDate(qt.validUntil)}
                      </p>
                    </div>
                    <span className="history-date">{formatDate(qt.createdAt)}</span>
                  </article>
                ))}
              </div>
            )
          )}

          {activeTab === 'orders' && (
            orders.length === 0 ? (
              <EmptyState
                icon={PackageCheck}
                title="No orders recorded"
                description="Confirmed sales orders linked to this customer will appear here."
              />
            ) : (
              <div className="customer-history-list">
                {orders.map((ord) => (
                  <article key={ord._id} className="customer-history-row">
                    <div>
                      <div className="history-row-title">
                        <span className="history-code-chip">{ord.orderNumber}</span>
                        <strong>{formatINR(ord.grandTotal)}</strong>
                        <span className="history-stage-pill">{ord.orderStatus}</span>
                      </div>
                      <p className="history-row-sub">
                        Expected delivery: {formatDate(ord.expectedDeliveryDate)}
                      </p>
                    </div>
                    <span className="history-date">{formatDate(ord.createdAt)}</span>
                  </article>
                ))}
              </div>
            )
          )}

          {activeTab === 'followUps' && (
            followUps.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No follow-ups scheduled"
                description="Scheduled calls, meetings, and completed follow-up notes for this customer appear here."
              />
            ) : (
              <div className="customer-history-list">
                {followUps.map((fu) => (
                  <article key={fu._id} className="customer-history-row">
                    <div>
                      <div className="history-row-title">
                        <strong>{fu.notes || fu.type || 'Follow-up'}</strong>
                        <span className="history-stage-pill">{fu.status}</span>
                      </div>
                      <p className="history-row-sub">
                        Assigned to {fu.assignedToUser?.name || 'Team'} · Scheduled:{' '}
                        {formatDateTime(fu.scheduledAt)}
                      </p>
                    </div>
                    <span className="history-date">{formatDate(fu.createdAt)}</span>
                  </article>
                ))}
              </div>
            )
          )}

          {activeTab === 'communication' && (
            communicationHistory.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="No activity recorded yet"
                description="Remarks, status transitions, and call logs linked to this buyer appear chronologically here."
              />
            ) : (
              <div className="customer-history-list">
                {communicationHistory.map((act) => (
                  <article key={act._id} className="customer-history-row">
                    <div>
                      <div className="history-row-title">
                        <span className="history-code-chip">{act.actionType || 'ACTIVITY'}</span>
                        <strong>{act.note || act.description || 'Updated record'}</strong>
                      </div>
                    </div>
                    <span className="history-date">{formatDateTime(act.createdAt)}</span>
                  </article>
                ))}
              </div>
            )
          )}
        </div>
      </section>
    </div>
  );
}

