import { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Contact2,
  Eye,
  FileText,
  GitBranch,
  PackageCheck,
  Phone,
  Plus,
  Search,
  UserPlus,
  Users
} from 'lucide-react';
import EmptyState from '../common/EmptyState.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import { ACTIONS, MODULES } from '../../config/permissions.js';
import { usePermission } from '../../hooks/usePermission.js';
import { formatDate, formatDateTime, formatINR, formatNumber } from '../../utils/formatters.js';
import './DashboardCommand.css';
import './DashboardSections.css';

function ModuleSectionShell({
  icon: Icon,
  orbTone = 'blue',
  title,
  countText,
  subtitle,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Filter...',
  addLabel,
  onAdd,
  extraAction,
  children
}) {
  return (
    <section className="sec-card">
      <header className="sec-head">
        <div className="sec-title-group">
          {Icon && (
            <span className={`sec-icon-orb sec-orb-${orbTone}`} aria-hidden="true">
              <Icon size={18} />
            </span>
          )}
          <div className="sec-heading-text">
            <div className="sec-heading-row">
              <h3>{title}</h3>
              {countText !== undefined && <span className="sec-count-badge">{countText}</span>}
            </div>
            {subtitle && <p className="sec-subtitle">{subtitle}</p>}
          </div>
        </div>

        <div className="sec-head-right">
          {onSearchChange && (
            <div className="sec-search-box">
              <Search size={13} className="sec-search-icon" />
              <input
                type="search"
                className="sec-search-input"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={`Search ${title}`}
              />
            </div>
          )}
          {extraAction}
          {onAdd && (
            <button type="button" className="sec-add-btn" onClick={onAdd}>
              <Plus size={14} />
              <span>{addLabel || 'Add'}</span>
            </button>
          )}
        </div>
      </header>

      <div className="sec-body-scroll">{children}</div>
    </section>
  );
}

export function ContactsSection({
  items = [],
  totalCount = 0,
  unconvertedCount = 0,
  showCompanyBadge = false,
  onOpenRoute
}) {
  const { can } = usePermission();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) =>
      `${c.companyName} ${c.contactPerson} ${c.mobileNumber} ${c.city} ${c.source} ${c.codePrefix || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  const canAddContact = can(MODULES.CONTACTS, ACTIONS.ADD);
  const canAddLead = can(MODULES.LEADS, ACTIONS.ADD);

  return (
    <ModuleSectionShell
      icon={Contact2}
      orbTone="cyan"
      title="Contacts Directory"
      countText={`${formatNumber(totalCount)} Total`}
      subtitle={`${formatNumber(unconvertedCount)} prospects ready for Lead conversion`}
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search contacts..."
      addLabel="Add Contact"
      onAdd={canAddContact ? () => onOpenRoute('/contacts/new') : undefined}
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon={Contact2}
          title="No matching contacts"
          description="Click '+ Add Contact' above to open full Contact creation form."
        />
      ) : (
        <ul className="sec-list">
          {filtered.map((c) => {
            const isConverted = c.status === 'CONVERTED_TO_LEAD' || Boolean(c.convertedLeadId);
            return (
              <li key={c._id} className="sec-row">
                <div className="sec-row-main">
                  <div className="sec-row-top">
                    {showCompanyBadge && c.codePrefix && (
                      <span className="sec-comp-tag">{c.codePrefix}</span>
                    )}
                    <button
                      type="button"
                      className="sec-row-link"
                      onClick={() => onOpenRoute(`/contacts/${c._id}`, c.companyId)}
                    >
                      {c.companyName}
                    </button>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="sec-row-sub">
                    {c.contactPerson} • {c.mobileNumber}
                    {c.city ? ` • ${c.city}` : ''}
                    {c.source ? ` • ${c.source}` : ''}
                  </p>
                </div>

                <div className="sec-row-actions">
                  {c.mobileNumber && (
                    <a
                      className="dash-mini-btn"
                      href={`tel:${c.mobileNumber}`}
                      title={`Call ${c.mobileNumber}`}
                    >
                      <Phone size={12} />
                      <span>Call</span>
                    </a>
                  )}
                  <button
                    type="button"
                    className="dash-mini-btn"
                    onClick={() => onOpenRoute(`/contacts/${c._id}`, c.companyId)}
                  >
                    <Eye size={12} />
                    <span>Details</span>
                  </button>
                  {canAddLead && !isConverted && (
                    <button
                      type="button"
                      className="dash-mini-btn is-cobalt"
                      onClick={() => onOpenRoute(`/leads/new?contactId=${c._id}`, c.companyId)}
                    >
                      <ArrowRightCircle size={12} />
                      <span>To Lead</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ModuleSectionShell>
  );
}

export function LeadsSection({
  items = [],
  totalCount = 0,
  conversionRate = 0,
  showCompanyBadge = false,
  onOpenRoute
}) {
  const { can } = usePermission();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((l) =>
      `${l.leadNumber} ${l.customerOrCompanyName} ${l.contactPerson} ${l.mobileNumber} ${l.city} ${l.status} ${l.codePrefix || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  const canAddLead = can(MODULES.LEADS, ACTIONS.ADD);
  const canAddFollowUp = can(MODULES.FOLLOW_UPS, ACTIONS.ADD);

  return (
    <ModuleSectionShell
      icon={UserPlus}
      orbTone="blue"
      title="Leads Pipeline"
      countText={`${formatNumber(totalCount)} Leads`}
      subtitle={`Conversion rate: ${conversionRate}% • Open full Lead details, pipeline & assignment`}
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search leads..."
      addLabel="Add Lead"
      onAdd={canAddLead ? () => onOpenRoute('/leads/new') : undefined}
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No matching leads"
          description="Click '+ Add Lead' above to open the full Lead form."
        />
      ) : (
        <ul className="sec-list">
          {filtered.map((lead) => (
            <li key={lead._id} className="sec-row">
              <div className="sec-row-main">
                <div className="sec-row-top">
                  {showCompanyBadge && lead.codePrefix && (
                    <span className="sec-comp-tag">{lead.codePrefix}</span>
                  )}
                  <span className="sec-code-tag">{lead.leadNumber}</span>
                  <button
                    type="button"
                    className="sec-row-link"
                    onClick={() => onOpenRoute(`/leads/${lead._id}`, lead.companyId)}
                  >
                    {lead.customerOrCompanyName}
                  </button>
                  <StatusBadge status={lead.status} />
                </div>
                <p className="sec-row-sub">
                  {lead.contactPerson} ({lead.mobileNumber}) • {lead.city}, {lead.state}
                  {lead.assignedToUser?.name ? ` • Owner: ${lead.assignedToUser.name}` : ''}
                </p>
              </div>

              <div className="sec-row-actions">
                {canAddFollowUp && (
                  <button
                    type="button"
                    className="dash-mini-btn"
                    onClick={() => onOpenRoute(`/follow-ups?leadId=${lead._id}`, lead.companyId)}
                  >
                    <BellRing size={12} />
                    <span>Follow-Up</span>
                  </button>
                )}
                <button
                  type="button"
                  className="dash-mini-btn is-cobalt"
                  onClick={() => onOpenRoute(`/leads/${lead._id}`, lead.companyId)}
                >
                  <GitBranch size={12} />
                  <span>Operate</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ModuleSectionShell>
  );
}

export function FollowUpsSection({
  items = [],
  dueCount = 0,
  overdueCount = 0,
  showCompanyBadge = false,
  onOpenRoute
}) {
  const { can } = usePermission();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((fu) => {
      const entity =
        fu.leadId?.customerOrCompanyName || fu.customerId?.customerName || '';
      return `${entity} ${fu.reminderNote} ${fu.status} ${fu.assignedToUser?.name || ''} ${fu.codePrefix || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, query]);

  const canAddFollowUp = can(MODULES.FOLLOW_UPS, ACTIONS.ADD);
  const canComplete = can(MODULES.FOLLOW_UPS, ACTIONS.EDIT);

  return (
    <ModuleSectionShell
      icon={BellRing}
      orbTone="amber"
      title="Follow-Ups & Calendar"
      countText={`${formatNumber(dueCount)} Due • ${formatNumber(overdueCount)} Overdue`}
      subtitle="Full follow-up scheduler, team calendar & pipeline sync inside popup"
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search follow-ups..."
      extraAction={
        <button
          type="button"
          className="dash-mini-btn"
          onClick={() => onOpenRoute('/follow-ups?view=calendar')}
        >
          <CalendarDays size={13} />
          <span>Calendar</span>
        </button>
      }
      addLabel="Schedule"
      onAdd={canAddFollowUp ? () => onOpenRoute('/follow-ups') : undefined}
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="No follow-ups found"
          description="Click '+ Schedule' above to open the Follow-Ups workspace."
        />
      ) : (
        <ul className="sec-list">
          {filtered.map((fu) => {
            const name =
              fu.leadId?.customerOrCompanyName ||
              fu.customerId?.customerName ||
              'CRM Contact';
            const phone =
              fu.leadId?.mobileNumber || fu.customerId?.mobileNumber || '';
            const ownerName = fu.assignedToUser?.name || '';
            const isPending = fu.status === 'PENDING';

            return (
              <li key={fu._id} className={`sec-row ${fu.isOverdue ? 'is-overdue' : ''}`}>
                <div className="sec-row-main">
                  <div className="sec-row-top">
                    {showCompanyBadge && fu.codePrefix && (
                      <span className="sec-comp-tag">{fu.codePrefix}</span>
                    )}
                    <button
                      type="button"
                      className="sec-row-link"
                      onClick={() => onOpenRoute('/follow-ups', fu.companyId)}
                    >
                      {name}
                    </button>
                    {fu.isOverdue ? (
                      <span className="dash-overdue-pill">Overdue</span>
                    ) : (
                      <StatusBadge status={fu.status} />
                    )}
                    {fu.leadId?.status && <StatusBadge status={fu.leadId.status} />}
                  </div>
                  <p className="sec-row-sub">
                    {fu.reminderNote} • {formatDateTime(fu.scheduledAt)}
                    {ownerName ? ` • ${ownerName}` : ''}
                  </p>
                </div>

                <div className="sec-row-actions">
                  {phone && (
                    <a className="dash-mini-btn" href={`tel:${phone}`} title={`Call ${phone}`}>
                      <Phone size={12} />
                      <span>Call</span>
                    </a>
                  )}
                  {canComplete && isPending && (
                    <button
                      type="button"
                      className="dash-mini-btn is-primary"
                      onClick={() => onOpenRoute(`/follow-ups?completeId=${fu._id}`, fu.companyId)}
                    >
                      <CheckCircle2 size={12} />
                      <span>Complete</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ModuleSectionShell>
  );
}

export function CustomersSection({
  items = [],
  totalCount = 0,
  showCompanyBadge = false,
  onOpenRoute
}) {
  const { can } = usePermission();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) =>
      `${c.customerName} ${c.contactPerson} ${c.mobileNumber} ${c.gstNumber || ''} ${c.city || ''} ${c.codePrefix || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  const canAddCustomer = can(MODULES.CUSTOMERS, ACTIONS.ADD);

  return (
    <ModuleSectionShell
      icon={Users}
      orbTone="emerald"
      title="Customers Directory"
      countText={`${formatNumber(totalCount)} Active`}
      subtitle="Full customer profiles & 360° deal history inside popup"
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search customers..."
      addLabel="Add Customer"
      onAdd={canAddCustomer ? () => onOpenRoute('/customers/new') : undefined}
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching customers"
          description="Use '+ Add Customer' above to open the full Customer form."
        />
      ) : (
        <ul className="sec-list">
          {filtered.map((cust) => (
            <li key={cust._id} className="sec-row">
              <div className="sec-row-main">
                <div className="sec-row-top">
                  {showCompanyBadge && cust.codePrefix && (
                    <span className="sec-comp-tag">{cust.codePrefix}</span>
                  )}
                  <button
                    type="button"
                    className="sec-row-link"
                    onClick={() => onOpenRoute(`/customers/${cust._id}`, cust.companyId)}
                  >
                    {cust.customerName}
                  </button>
                  {cust.gstNumber && <span className="sec-gst-chip">{cust.gstNumber}</span>}
                </div>
                <p className="sec-row-sub">
                  {cust.contactPerson} • {cust.mobileNumber}
                  {cust.city ? ` • ${cust.city}, ${cust.state || ''}` : ''}
                  {cust.assignedToUser?.name ? ` • ${cust.assignedToUser.name}` : ''}
                </p>
              </div>

              <div className="sec-row-actions">
                {cust.mobileNumber && (
                  <a
                    className="dash-mini-btn"
                    href={`tel:${cust.mobileNumber}`}
                    title={`Call ${cust.mobileNumber}`}
                  >
                    <Phone size={12} />
                    <span>Call</span>
                  </a>
                )}
                <button
                  type="button"
                  className="dash-mini-btn"
                  onClick={() => onOpenRoute(`/customers/${cust._id}`, cust.companyId)}
                >
                  <Eye size={12} />
                  <span>360°</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ModuleSectionShell>
  );
}

export function QuotationsSection({
  items = [],
  totalCount = 0,
  totalValue = 0,
  showCompanyBadge = false,
  onOpenRoute,
  onApproveQuotation,
  approvingId = ''
}) {
  const { can } = usePermission();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((qt) =>
      `${qt.quotationNumber} ${qt.customerSnapshot?.customerName || ''} ${qt.status} ${qt.codePrefix || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  const canAddQuote = can(MODULES.QUOTATIONS, ACTIONS.ADD);
  const canApprove = can(MODULES.QUOTATIONS, ACTIONS.APPROVE);

  return (
    <ModuleSectionShell
      icon={FileText}
      orbTone="purple"
      title="Quotations Provided"
      countText={`${formatNumber(totalCount)} • ${formatINR(totalValue)}`}
      subtitle="Full Quotation builder, PDF/WhatsApp preview, Re-Quote (RE) & Approval"
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search quotes..."
      addLabel="New Quote"
      onAdd={canAddQuote ? () => onOpenRoute('/quotations/new') : undefined}
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No matching quotations"
          description="Click '+ New Quote' above to create a full GST quotation."
        />
      ) : (
        <ul className="sec-list">
          {filtered.map((q) => {
            const canApproveThis =
              canApprove && (q.status === 'DRAFT' || q.status === 'PENDING_APPROVAL');
            return (
              <li key={q._id} className="sec-row">
                <div className="sec-row-main">
                  <div className="sec-row-top">
                    {showCompanyBadge && q.codePrefix && (
                      <span className="sec-comp-tag">{q.codePrefix}</span>
                    )}
                    <span className="sec-code-tag">{q.quotationNumber}</span>
                    {q.revisionNumber > 0 && (
                      <span className="sec-re-tag">RE-{q.revisionNumber}</span>
                    )}
                    <button
                      type="button"
                      className="sec-row-link"
                      onClick={() => onOpenRoute(`/quotations/${q._id}`, q.companyId)}
                    >
                      {q.customerSnapshot?.customerName || '—'}
                    </button>
                    <StatusBadge status={q.status} />
                  </div>
                  <p className="sec-row-sub">
                    {formatDate(q.quotationDate || q.createdAt)} •{' '}
                    {formatNumber(q.itemsCount || 0)} item(s)
                    {q.customRefNo ? ` • Ref: ${q.customRefNo}` : ''}
                  </p>
                </div>

                <div className="sec-row-actions">
                  <span className="sec-amount">{formatINR(q.grandTotal)}</span>
                  <button
                    type="button"
                    className="dash-mini-btn"
                    onClick={() => onOpenRoute(`/quotations/${q._id}`, q.companyId)}
                  >
                    <Eye size={12} />
                    <span>Open</span>
                  </button>
                  {canApproveThis && onApproveQuotation && (
                    <button
                      type="button"
                      className="dash-mini-btn is-cobalt"
                      disabled={approvingId === q._id}
                      onClick={() => onApproveQuotation(q)}
                    >
                      <CheckCircle2 size={12} />
                      <span>{approvingId === q._id ? '...' : 'Approve'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ModuleSectionShell>
  );
}

export function OrdersSection({
  items = [],
  totalCount = 0,
  totalRevenue = 0,
  showCompanyBadge = false,
  onOpenRoute
}) {
  const { can } = usePermission();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((o) =>
      `${o.orderNumber} ${o.customerId?.customerName || ''} ${o.orderStatus} ${o.codePrefix || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  const canAddOrder = can(MODULES.ORDERS, ACTIONS.ADD);

  return (
    <ModuleSectionShell
      icon={PackageCheck}
      orbTone="navy"
      title="Confirmed Orders & Sales"
      countText={`${formatNumber(totalCount)} Orders • ${formatINR(totalRevenue)}`}
      subtitle="Full order creation, dispatch tracking & fulfillment status"
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search orders..."
      addLabel="New Order"
      onAdd={canAddOrder ? () => onOpenRoute('/orders/new') : undefined}
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No matching orders"
          description="Click '+ New Order' above to create a confirmed sales order."
        />
      ) : (
        <ul className="sec-list">
          {filtered.map((ord) => (
            <li key={ord._id} className="sec-row">
              <div className="sec-row-main">
                <div className="sec-row-top">
                  {showCompanyBadge && ord.codePrefix && (
                    <span className="sec-comp-tag">{ord.codePrefix}</span>
                  )}
                  <span className="sec-code-tag">{ord.orderNumber}</span>
                  <button
                    type="button"
                    className="sec-row-link"
                    onClick={() => onOpenRoute(`/orders/${ord._id}`, ord.companyId)}
                  >
                    {ord.customerId?.customerName || 'Customer'}
                  </button>
                  <StatusBadge status={ord.orderStatus} />
                </div>
                <p className="sec-row-sub">
                  {formatDate(ord.createdAt)} • {formatNumber(ord.itemsCount || 0)} item(s)
                  {ord.expectedDeliveryDate
                    ? ` • Delivery: ${formatDate(ord.expectedDeliveryDate)}`
                    : ''}
                </p>
              </div>

              <div className="sec-row-actions">
                <span className="sec-amount">{formatINR(ord.grandTotal)}</span>
                <button
                  type="button"
                  className="dash-mini-btn"
                  onClick={() => onOpenRoute(`/orders/${ord._id}`, ord.companyId)}
                >
                  <Eye size={12} />
                  <span>Details</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ModuleSectionShell>
  );
}
