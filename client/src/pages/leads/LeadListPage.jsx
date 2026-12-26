import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookUser,
  Eye,
  Filter,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Route,
  Tag,
  Target,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import LeadStatusBadge from '../../components/leads/LeadStatusBadge.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { LEAD_SOURCES, LEAD_STATUSES, LEAD_STATUS_COLORS, ROLES } from '../../config/constants.js';
import { CITY_OPTIONS, STATE_OPTIONS } from '../../config/geoData.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { contactService } from '../../services/contactService.js';
import { labelService } from '../../services/labelService.js';
import { leadService } from '../../services/leadService.js';
import { userService } from '../../services/userService.js';
import { formatAssigneesSummary } from '../../utils/formatters.js';
import WhatsAppQuickMessageModal from '../../components/whatsapp/WhatsAppQuickMessageModal.jsx';
import { WA_TEMPLATE_CATEGORIES } from '../../utils/whatsappTemplates.js';
import './LeadListPage.css';

export default function LeadListPage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;
  const canDelete = can(MODULES.LEADS, 'delete');

  const [leads, setLeads] = useState([]);
  const [pipelineCounts, setPipelineCounts] = useState({});
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [labels, setLabels] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [sourceMasterList, setSourceMasterList] = useState(LEAD_SOURCES);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [labelFilter, setLabelFilter] = useState('');
  const [labelSort, setLabelSort] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [enteredByFilter, setEnteredByFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [whatsAppLead, setWhatsAppLead] = useState(null);

  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [pickerContacts, setPickerContacts] = useState([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLabels([]);
      setEmployees([]);
      return;
    }

    let active = true;
    const loadFilters = async () => {
      try {
        const [labelList, employeeList, leadSourceList] = await Promise.all([
          labelService.listLabels({ includeInactive: false, scope: 'LEAD' }).catch(() => []),
          isSalesEmployee
            ? Promise.resolve([])
            : userService.listCompanyEmployees(activeCompany._id).catch(() => []),
          leadService.listSources().catch(() => LEAD_SOURCES)
        ]);
        if (!active) return;
        setLabels(labelList);
        setEmployees(employeeList);
        setSourceMasterList(leadSourceList?.length ? leadSourceList : LEAD_SOURCES);
      } catch {
        // Non-blocking
      }
    };
    loadFilters();
    return () => {
      active = false;
    };
  }, [activeCompany?._id, isAllCompaniesMode, isSalesEmployee]);

  useEffect(() => {
    setPage(1);
    setLabelFilter('');
    setAssignedFilter('');
    setEnteredByFilter('');
    setSourceFilter('');
    setStateFilter('');
    setCityFilter('');
  }, [activeCompany?._id]);

  useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    statusFilter,
    labelFilter,
    assignedFilter,
    enteredByFilter,
    sourceFilter,
    stateFilter,
    cityFilter
  ]);

  const fetchLeads = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLeads([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter) params.status = statusFilter;
      if (labelFilter) params.labelId = labelFilter;
      if (sourceFilter) params.source = sourceFilter;
      if (enteredByFilter) params.enteredBy = enteredByFilter;
      if (stateFilter) params.state = stateFilter;
      if (cityFilter) params.city = cityFilter;
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;

      const data = await leadService.listLeads(params);
      setLeads(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load leads.');
    } finally {
      setLoading(false);
    }
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    page,
    debouncedSearch,
    statusFilter,
    labelFilter,
    sourceFilter,
    enteredByFilter,
    stateFilter,
    cityFilter,
    isSalesEmployee,
    assignedFilter,
    toast
  ]);

  const fetchPipelineCounts = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setPipelineCounts({});
      return;
    }
    try {
      const params = {};
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;
      const data = await leadService.getLeadPipeline(params);
      const counts = {};
      for (const st of LEAD_STATUSES) {
        counts[st] = Array.isArray(data?.[st]) ? data[st].length : 0;
      }
      setPipelineCounts(counts);
    } catch {
      // Non-blocking stage summary
    }
  }, [isAllCompaniesMode, activeCompany?._id, isSalesEmployee, assignedFilter]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    fetchPipelineCounts();
  }, [fetchPipelineCounts]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await leadService.deleteLead(deleteTarget._id);
      toast.success(`Lead ${deleteTarget.leadNumber} deleted.`);
      setDeleteTarget(null);
      fetchLeads();
      fetchPipelineCounts();
    } catch (err) {
      toast.error(err.message || 'Unable to delete lead.');
    } finally {
      setDeleting(false);
    }
  };

  const stageOptions = useMemo(
    () => [
      { value: '', label: 'All 9 Stages' },
      ...LEAD_STATUSES.map((st) => ({
        value: st,
        label: st,
        dotColor: LEAD_STATUS_COLORS[st]
      }))
    ],
    []
  );

  const labelOptions = useMemo(
    () => [
      { value: '', label: 'All Labels' },
      ...labels.map((l) => ({ value: l._id, label: l.name, dotColor: l.color }))
    ],
    [labels]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'All Executives' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  const enteredByOptions = useMemo(
    () => [
      { value: '', label: 'Entered By: All' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  const leadSourceFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Sources' },
      ...sourceMasterList.map((s) => ({ value: s, label: s }))
    ],
    [sourceMasterList]
  );

  const stateFilterOptions = useMemo(
    () => [
      { value: '', label: 'All States' },
      ...STATE_OPTIONS.map((s) => ({ value: s, label: s }))
    ],
    []
  );

  const cityFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Cities' },
      ...CITY_OPTIONS.map((c) => ({ value: c.value, label: c.value }))
    ],
    []
  );

  const hasFilters = Boolean(
    debouncedSearch.trim() ||
      statusFilter ||
      labelFilter ||
      assignedFilter ||
      enteredByFilter ||
      sourceFilter ||
      stateFilter ||
      cityFilter
  );

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setLabelFilter('');
    setAssignedFilter('');
    setEnteredByFilter('');
    setSourceFilter('');
    setStateFilter('');
    setCityFilter('');
    setPage(1);
  };

  const openContactPicker = async () => {
    setContactPickerOpen(true);
    setPickerSearch('');
    setPickerLoading(true);
    try {
      const data = await contactService.listContacts({
        unconvertedOnly: 'true',
        limit: 100
      });
      setPickerContacts(data.items || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load unconverted contacts.');
      setPickerContacts([]);
    } finally {
      setPickerLoading(false);
    }
  };

  const filteredPickerContacts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return pickerContacts;
    return pickerContacts.filter((c) =>
      [c.companyName, c.contactPerson, c.mobileNumber, c.city, c.state]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [pickerContacts, pickerSearch]);

  return (
    <div className="leads-page">
      <PageHeader
        title="Lead Management"
        subtitle={
          isAllCompaniesMode
            ? 'Enquiries, geo-routing & 9-stage sales pipeline'
            : `Track enquiries, auto-assignments & conversions inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          !isAllCompaniesMode && (
            <div className="leads-header-actions">
              <PermissionGate module={MODULES.LEAD_ASSIGNMENT} action="view">
                <Button
                  variant="secondary"
                  icon={Route}
                  onClick={() => navigate(ROUTES.ASSIGNMENT_RULES)}
                >
                  Geo Rules
                </Button>
              </PermissionGate>
              <PermissionGate module={MODULES.LEADS} action="add">
                <Button variant="secondary" icon={BookUser} onClick={openContactPicker}>
                  From Contact
                </Button>
                <Button icon={Plus} onClick={() => navigate(ROUTES.LEADS_NEW)}>
                  Add Lead
                </Button>
              </PermissionGate>
            </div>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Lead Management"
          description="Leads, 9-stage pipelines, and geo auto-assignment rules belong to each company’s isolated database. Pick a company below."
        />
      ) : (
        <>
          <section className="leads-stage-strip" aria-label="Lead pipeline stages">
            {LEAD_STATUSES.map((stage) => {
              const count = pipelineCounts[stage] ?? 0;
              const isSelected = statusFilter === stage;
              const stageColor = LEAD_STATUS_COLORS[stage] || '#2563EB';
              return (
                <button
                  key={stage}
                  type="button"
                  className={`leads-stage-card ${isSelected ? 'is-active' : ''}`}
                  style={{ '--stage-color': stageColor }}
                  onClick={() =>
                    setStatusFilter((prev) => (prev === stage ? '' : stage))
                  }
                >
                  <span className="leads-stage-card-head">
                    <span
                      className="leads-stage-dot"
                      style={{ backgroundColor: stageColor }}
                    />
                    <span className="leads-stage-name">{stage}</span>
                  </span>
                  <strong className="leads-stage-count">{count}</strong>
                </button>
              );
            })}
          </section>

          <section className="leads-toolbar-card" aria-label="Filter leads">
            <div className="leads-toolbar-search">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search lead #, company, contact, mobile, or city..."
              />
            </div>

            <span className="leads-toolbar-divider" aria-hidden="true" />

            <div className="leads-toolbar-filters">
              <GlassSelect
                icon={Target}
                value={statusFilter}
                onChange={setStatusFilter}
                options={stageOptions}
                ariaLabel="Filter by stage"
              />

              <GlassSelect
                icon={Tag}
                value={labelFilter}
                onChange={setLabelFilter}
                options={labelOptions}
                ariaLabel="Filter by label"
              />

              <GlassSelect
                icon={Tag}
                value={labelSort}
                onChange={setLabelSort}
                options={[
                  { value: '', label: 'Sort by Label: Default' },
                  { value: 'asc', label: 'Sort by Label: A → Z' },
                  { value: 'desc', label: 'Sort by Label: Z → A' }
                ]}
                ariaLabel="Sort leads by label"
              />

              <GlassSelect
                icon={Filter}
                value={sourceFilter}
                onChange={setSourceFilter}
                options={leadSourceFilterOptions}
                ariaLabel="Filter by lead source"
              />

              <GlassSelect
                icon={MapPin}
                value={stateFilter}
                onChange={setStateFilter}
                options={stateFilterOptions}
                allowCustom
                ariaLabel="Filter by state"
              />

              <GlassSelect
                icon={MapPin}
                value={cityFilter}
                onChange={setCityFilter}
                options={cityFilterOptions}
                allowCustom
                ariaLabel="Filter by city"
              />

              {!isSalesEmployee && (
                <>
                  <GlassSelect
                    icon={UserCheck}
                    value={enteredByFilter}
                    onChange={setEnteredByFilter}
                    options={enteredByOptions}
                    ariaLabel="Filter by entered by"
                  />
                  <GlassSelect
                    icon={UserCheck}
                    value={assignedFilter}
                    onChange={setAssignedFilter}
                    options={employeeOptions}
                    align="right"
                    ariaLabel="Filter by executive"
                  />
                </>
              )}

              {hasFilters ? (
                <button type="button" className="leads-reset-pill" onClick={clearFilters}>
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="leads-count-badge">
                  {meta.total} {meta.total === 1 ? 'lead' : 'leads'}
                </span>
              )}
            </div>
          </section>

          <section className="leads-table-card">
            {loading ? (
              <div className="leads-loader-wrap">
                <Loader label="Loading sales enquiries..." />
              </div>
            ) : leads.length === 0 ? (
              <EmptyState
                icon={Target}
                title={hasFilters ? 'No matching leads found' : 'No leads created yet'}
                description={
                  hasFilters
                    ? 'Try adjusting or clearing your search, stage, or label filters.'
                    : 'Create your first enquiry — city & state auto-assignment rules will route it automatically.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : (
                    <PermissionGate module={MODULES.LEADS} action="add">
                      <div className="leads-empty-actions">
                        <Button variant="secondary" icon={BookUser} onClick={openContactPicker}>
                          Pick Contact
                        </Button>
                        <Button icon={Plus} onClick={() => navigate(ROUTES.LEADS_NEW)}>
                          Create First Lead
                        </Button>
                      </div>
                    </PermissionGate>
                  )
                }
              />
            ) : (
              <>
                <div className="leads-table-scroll">
                  <table className="leads-table">
                    <thead>
                      <tr>
                        <th>Lead & Enquiry</th>
                        <th>Contact & Region</th>
                        <th>Stage</th>
                        <th>Labels</th>
                        <th>Executive</th>
                        <th className="leads-col-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(labelSort
                        ? [...leads].sort((a, b) => {
                            const la = (
                              a.labelIds?.[0]?.name ||
                              a.contactId?.labelIds?.[0]?.name ||
                              ''
                            ).toLowerCase();
                            const lb = (
                              b.labelIds?.[0]?.name ||
                              b.contactId?.labelIds?.[0]?.name ||
                              ''
                            ).toLowerCase();
                            if (!la && !lb) return 0;
                            if (!la) return 1;
                            if (!lb) return -1;
                            return labelSort === 'asc'
                              ? la.localeCompare(lb)
                              : lb.localeCompare(la);
                          })
                        : leads
                      ).map((lead) => {
                        const ownTags = Array.isArray(lead.labelIds) ? lead.labelIds : [];
                        const contactTags = Array.isArray(lead.contactId?.labelIds)
                          ? lead.contactId.labelIds
                          : [];
                        const seenTagIds = new Set();
                        const tagList = [...ownTags, ...contactTags].filter((lbl) => {
                          const id = String(lbl?._id || '');
                          if (!id || seenTagIds.has(id)) return false;
                          seenTagIds.add(id);
                          return true;
                        });
                        const visibleTags = tagList.slice(0, 2);
                        const extraTags = Math.max(0, tagList.length - 2);

                        return (
                          <tr key={lead._id}>
                            <td>
                              <div className="lead-identity-cell">
                                <div className="lead-code-row">
                                  <span className="lead-number-chip">{lead.leadNumber}</span>
                                  {lead.assignmentMode === 'AUTO' && (
                                    <span className="lead-auto-chip" title="Geo auto-assigned">
                                      <Route size={10} />
                                      AUTO
                                    </span>
                                  )}
                                  {lead.customerId && (
                                    <span className="lead-converted-chip">Customer</span>
                                  )}
                                  {lead.contactId && (
                                    <span className="lead-from-contact-chip">From Contact</span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  className="lead-name-link"
                                  onClick={() => navigate(`/leads/${lead._id}`)}
                                >
                                  {lead.customerOrCompanyName}
                                </button>
                                <span className="lead-contact-sub">{lead.contactPerson}</span>
                              </div>
                            </td>

                            <td>
                              <div className="lead-region-cell">
                                <span className="lead-region-line">
                                  <Phone size={13} />
                                  <span>{lead.mobileNumber}</span>
                                </span>
                                <span className="lead-region-line">
                                  <MapPin size={13} />
                                  <span>
                                    {lead.city}, {lead.state}
                                  </span>
                                </span>
                                <span className="lead-source-chip">
                                  Source: {lead.source || 'Direct'}
                                </span>
                              </div>
                            </td>

                            <td>
                              <LeadStatusBadge status={lead.status} />
                            </td>

                            <td>
                              {tagList.length > 0 ? (
                                <div className="lead-tags-cell">
                                  {visibleTags.map((lbl) => (
                                    <LabelTag
                                      key={lbl._id}
                                      name={lbl.name}
                                      color={lbl.color}
                                      size="sm"
                                    />
                                  ))}
                                  {extraTags > 0 && (
                                    <span className="lead-tags-more">+{extraTags}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="lead-empty-cell">—</span>
                              )}
                            </td>

                            <td>
                              {lead.assignedToUser || (lead.assignedToUsers && lead.assignedToUsers.length > 0) ? (
                                <span
                                  className="lead-exec-pill"
                                  title={formatAssigneesSummary(lead, { full: true })}
                                >
                                  {formatAssigneesSummary(lead)}
                                </span>
                              ) : (
                                <span className="lead-empty-cell">Unassigned</span>
                              )}
                            </td>

                            <td className="leads-col-actions">
                              <div className="lead-row-actions">
                                {lead.mobileNumber && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={MessageCircle}
                                    className="lead-whatsapp-btn"
                                    onClick={() => setWhatsAppLead(lead)}
                                    title="Send WhatsApp message"
                                    aria-label={`Send WhatsApp message to ${lead.customerOrCompanyName}`}
                                  />
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={Eye}
                                  onClick={() => navigate(`/leads/${lead._id}`)}
                                  title="Open Lead Details"
                                  aria-label={`Open ${lead.leadNumber}`}
                                />
                                <PermissionGate module={MODULES.LEADS} action="edit">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => navigate(`/leads/${lead._id}/edit`)}
                                    title="Edit Lead"
                                    aria-label={`Edit ${lead.leadNumber}`}
                                  />
                                </PermissionGate>
                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Trash2}
                                    className="lead-delete-btn"
                                    onClick={() => setDeleteTarget(lead)}
                                    title="Delete Lead"
                                    aria-label={`Delete ${lead.leadNumber}`}
                                  />
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="leads-pagination-wrap">
                  <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    limit={meta.limit}
                    onPageChange={setPage}
                  />
                </div>
              </>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete Lead ${deleteTarget?.leadNumber}?`}
        message="This will permanently remove the enquiry along with its activity timeline and linked follow-ups."
        confirmLabel="Delete Lead"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      {contactPickerOpen && (
        <div
          className="lead-contact-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Select Contact to Convert into Lead"
          onClick={() => setContactPickerOpen(false)}
        >
          <div
            className="lead-contact-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lead-contact-modal-head">
              <div>
                <span className="lead-contact-modal-kicker">Contacts Directory</span>
                <h3>Pick a Contact to Create Lead</h3>
                <p>Click any Contact below to auto-fill all company details into the Lead Form.</p>
              </div>
              <button
                type="button"
                className="lead-contact-modal-close"
                onClick={() => setContactPickerOpen(false)}
                aria-label="Close contact picker"
              >
                <X size={18} />
              </button>
            </div>

            <div className="lead-contact-modal-search">
              <SearchBar
                value={pickerSearch}
                onChange={setPickerSearch}
                placeholder="Search company, person, mobile, or city..."
              />
            </div>

            <div className="lead-contact-modal-list">
              {pickerLoading ? (
                <div className="leads-loader-wrap">
                  <Loader label="Loading Contacts directory..." />
                </div>
              ) : filteredPickerContacts.length === 0 ? (
                <EmptyState
                  icon={BookUser}
                  title={
                    pickerContacts.length === 0
                      ? 'No unconverted Contacts available'
                      : 'No matching Contacts found'
                  }
                  description={
                    pickerContacts.length === 0
                      ? 'Add a new company in Contacts first, or create a Lead manually.'
                      : 'Try a different search keyword.'
                  }
                  action={
                    pickerContacts.length === 0 && (
                      <PermissionGate module={MODULES.CONTACTS} action="add">
                        <Button
                          icon={Plus}
                          onClick={() => {
                            setContactPickerOpen(false);
                            navigate(ROUTES.CONTACTS_NEW);
                          }}
                        >
                          Add Contact
                        </Button>
                      </PermissionGate>
                    )
                  }
                />
              ) : (
                filteredPickerContacts.map((contact) => (
                  <button
                    key={contact._id}
                    type="button"
                    className="lead-contact-picker-row"
                    onClick={() => {
                      setContactPickerOpen(false);
                      navigate(`${ROUTES.LEADS_NEW}?contactId=${contact._id}`);
                    }}
                  >
                    <div className="lead-contact-picker-main">
                      <div className="lead-contact-picker-title">
                        <strong>{contact.companyName}</strong>
                        <span className="lead-contact-picker-source">
                          {contact.source || 'Direct'}
                        </span>
                      </div>
                      <span className="lead-contact-picker-sub">
                        {contact.contactPerson} • {contact.mobileNumber}
                        {contact.city || contact.state
                          ? ` • ${[contact.city, contact.state].filter(Boolean).join(', ')}`
                          : ''}
                      </span>
                    </div>
                    <span className="lead-contact-picker-cta">
                      <span>Use in Lead</span>
                      <ArrowRight size={14} />
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      <WhatsAppQuickMessageModal
        open={Boolean(whatsAppLead)}
        category={WA_TEMPLATE_CATEGORIES.LEAD}
        record={whatsAppLead}
        title="Send Lead WhatsApp Message"
        defaultMobile={whatsAppLead?.mobileNumber || ''}
        onClose={() => setWhatsAppLead(null)}
      />
    </div>
  );
}

