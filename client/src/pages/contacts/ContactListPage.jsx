import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BookUser,
  CheckCircle2,
  Clock,
  Download,
  Factory,
  Filter,
  Globe,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Smartphone,
  Tag,
  Target,
  Trash2,
  UserCheck
} from 'lucide-react';
import PhoneSyncModal from '../../components/contacts/PhoneSyncModal.jsx';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { CONTACT_STATUSES, CONTACT_STATUS_META, ROLES } from '../../config/constants.js';
import { CITY_OPTIONS, COUNTRIES_LIST, STATE_OPTIONS } from '../../config/geoData.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { contactService } from '../../services/contactService.js';
import { labelService } from '../../services/labelService.js';
import { userService } from '../../services/userService.js';
import { formatAssigneesSummary, getInitials } from '../../utils/formatters.js';
import './ContactListPage.css';

export default function ContactListPage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;
  const canAddLead = can(MODULES.LEADS, 'add');
  const canDelete = can(MODULES.CONTACTS, 'delete');

  const [contacts, setContacts] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [labels, setLabels] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [sourceMasterOptions, setSourceMasterOptions] = useState([]);
  const [industryMasterOptions, setIndustryMasterOptions] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [labelFilter, setLabelFilter] = useState('');
  const [labelSort, setLabelSort] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [enteredByFilter, setEnteredByFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [phoneSyncFilter, setPhoneSyncFilter] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [selectedIds, setSelectedIds] = useState([]);
  const [phoneSyncModal, setPhoneSyncModal] = useState({
    open: false,
    mode: 'unsynced',
    contactIds: [],
    singleContactName: ''
  });

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLabels([]);
      setEmployees([]);
      return;
    }

    let active = true;
    const loadFilters = async () => {
      try {
        const [labelList, employeeList, masterOpts] = await Promise.all([
          labelService.listLabels({ includeInactive: false, scope: 'CONTACT' }).catch(() => []),
          isSalesEmployee
            ? Promise.resolve([])
            : userService.listCompanyEmployees(activeCompany._id).catch(() => []),
          contactService.listOptions().catch(() => ({ sources: [], industries: [] }))
        ]);
        if (!active) return;
        setLabels(labelList);
        setEmployees(employeeList);
        setSourceMasterOptions(masterOpts.sources || []);
        setIndustryMasterOptions(masterOpts.industries || []);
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
    setSourceFilter('');
    setEnteredByFilter('');
    setIndustryFilter('');
    setCityFilter('');
    setStateFilter('');
    setCountryFilter('');
    setPhoneSyncFilter('');
    setSelectedIds([]);
  }, [activeCompany?._id]);

  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [
    debouncedSearch,
    statusFilter,
    labelFilter,
    assignedFilter,
    sourceFilter,
    enteredByFilter,
    industryFilter,
    cityFilter,
    stateFilter,
    countryFilter,
    phoneSyncFilter
  ]);

  const buildQueryParams = useCallback(
    (includePage = true) => {
      const params = includePage ? { page, limit: 15 } : {};
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter) params.status = statusFilter;
      if (labelFilter) params.labelId = labelFilter;
      if (sourceFilter) params.sourceDetail = sourceFilter;
      if (enteredByFilter) params.enteredBy = enteredByFilter;
      if (industryFilter) params.industryType = industryFilter;
      if (cityFilter) params.city = cityFilter;
      if (stateFilter) params.state = stateFilter;
      if (countryFilter) params.country = countryFilter;
      if (phoneSyncFilter) params.phoneSyncStatus = phoneSyncFilter;
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;
      return params;
    },
    [
      page,
      debouncedSearch,
      statusFilter,
      labelFilter,
      sourceFilter,
      enteredByFilter,
      industryFilter,
      cityFilter,
      stateFilter,
      countryFilter,
      phoneSyncFilter,
      isSalesEmployee,
      assignedFilter
    ]
  );

  const fetchContacts = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setContacts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await contactService.listContacts(buildQueryParams(true));
      setContacts(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load contacts.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, buildQueryParams, toast]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await contactService.deleteContact(deleteTarget._id);
      toast.success(`Contact "${deleteTarget.companyName}" deleted.`);
      setDeleteTarget(null);
      fetchContacts();
    } catch (err) {
      toast.error(err.message || 'Unable to delete contact.');
    } finally {
      setDeleting(false);
    }
  };

  const statusOptions = useMemo(
    () => [
      { value: '', label: 'All Statuses' },
      ...CONTACT_STATUSES.map((st) => ({
        value: st,
        label: CONTACT_STATUS_META[st]?.label || st,
        dotColor: CONTACT_STATUS_META[st]?.dotColor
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

  const sourceFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Sources' },
      ...sourceMasterOptions.map((s) => ({ value: s, label: s }))
    ],
    [sourceMasterOptions]
  );

  const industryFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Industries' },
      ...industryMasterOptions.map((i) => ({ value: i, label: i }))
    ],
    [industryMasterOptions]
  );

  const cityFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Cities' },
      ...CITY_OPTIONS.map((c) => ({ value: c.value, label: c.value }))
    ],
    []
  );

  const stateFilterOptions = useMemo(
    () => [
      { value: '', label: 'All States' },
      ...STATE_OPTIONS.map((s) => ({ value: s, label: s }))
    ],
    []
  );

  const countryFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Countries' },
      ...COUNTRIES_LIST.map((c) => ({ value: c, label: c }))
    ],
    []
  );

  const hasFilters = Boolean(
    debouncedSearch.trim() ||
      statusFilter ||
      labelFilter ||
      assignedFilter ||
      sourceFilter ||
      enteredByFilter ||
      industryFilter ||
      cityFilter ||
      stateFilter ||
      countryFilter ||
      phoneSyncFilter
  );

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setLabelFilter('');
    setAssignedFilter('');
    setSourceFilter('');
    setEnteredByFilter('');
    setIndustryFilter('');
    setCityFilter('');
    setStateFilter('');
    setCountryFilter('');
    setPhoneSyncFilter('');
    setPage(1);
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await contactService.exportCsv(buildQueryParams(false));
      toast.success('Filtered contacts exported as CSV.');
    } catch (err) {
      toast.error(err.message || 'Unable to export contacts.');
    } finally {
      setExportingCsv(false);
    }
  };

  const allPageSelected =
    contacts.length > 0 && contacts.every((c) => selectedIds.includes(c._id));

  const toggleSelectAllPage = () => {
    if (allPageSelected) {
      const pageSet = new Set(contacts.map((c) => c._id));
      setSelectedIds((prev) => prev.filter((idVal) => !pageSet.has(idVal)));
    } else {
      const merged = new Set([...selectedIds, ...contacts.map((c) => c._id)]);
      setSelectedIds([...merged]);
    }
  };

  const toggleSelectRow = (idVal) => {
    setSelectedIds((prev) =>
      prev.includes(idVal) ? prev.filter((x) => x !== idVal) : [...prev, idVal]
    );
  };

  const openBulkPhoneSync = () => {
    if (selectedIds.length > 0) {
      setPhoneSyncModal({
        open: true,
        mode: 'selected',
        contactIds: selectedIds,
        singleContactName: ''
      });
    } else {
      setPhoneSyncModal({
        open: true,
        mode: 'unsynced',
        contactIds: [],
        singleContactName: ''
      });
    }
  };

  const unsyncedCount = Number(meta?.unsyncedCount ?? 0);
  const syncedCount = Number(meta?.syncedCount ?? 0);
  const totalActiveCount = Number(meta?.totalActiveCount ?? syncedCount + unsyncedCount);
  const syncPercent =
    totalActiveCount > 0 ? Math.round((syncedCount / totalActiveCount) * 100) : 0;

  return (
    <div className="contacts-page">
      <PageHeader
        title="Contacts Directory"
        subtitle={
          isAllCompaniesMode
            ? 'Initial prospect companies & enquiries before converting into Leads'
            : `Capture all new company prospects here first before promoting to Leads in ${
                activeCompany?.name || 'your company'
              }`
        }
        actions={
          !isAllCompaniesMode && (
            <div className="contacts-header-actions">
              <Button
                variant="secondary"
                icon={Download}
                loading={exportingCsv}
                onClick={handleExportCsv}
              >
                Export CSV
              </Button>
              <Button
                variant="secondary"
                icon={Smartphone}
                onClick={openBulkPhoneSync}
              >
                {selectedIds.length > 0
                  ? `Sync Selected (${selectedIds.length})`
                  : unsyncedCount > 0
                  ? `Sync to Phone (${unsyncedCount} New)`
                  : 'Sync to Phone'}
              </Button>
              <PermissionGate module={MODULES.CONTACTS} action="add">
                <Button icon={Plus} onClick={() => navigate(ROUTES.CONTACTS_NEW)}>
                  Add Contact
                </Button>
              </PermissionGate>
            </div>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Contacts Directory"
          description="Contacts represent initial company enquiries stored in each company's isolated database. Pick a company below."
        />
      ) : (
        <>
          <section className="contacts-sync-tracker" aria-label="Phone import progress">
            <div className="contacts-sync-pills">
              <button
                type="button"
                className={`contacts-sync-stat-pill ${phoneSyncFilter === '' ? 'is-active' : ''}`}
                onClick={() => setPhoneSyncFilter('')}
              >
                <BookUser size={14} />
                <span>All Active</span>
                <strong>{totalActiveCount}</strong>
              </button>

              <button
                type="button"
                className={`contacts-sync-stat-pill is-synced ${
                  phoneSyncFilter === 'synced' ? 'is-active' : ''
                }`}
                onClick={() =>
                  setPhoneSyncFilter((prev) => (prev === 'synced' ? '' : 'synced'))
                }
              >
                <CheckCircle2 size={14} />
                <span>Imported in Phone</span>
                <strong>{syncedCount}</strong>
              </button>

              <button
                type="button"
                className={`contacts-sync-stat-pill is-pending ${
                  phoneSyncFilter === 'unsynced' ? 'is-active' : ''
                }`}
                onClick={() =>
                  setPhoneSyncFilter((prev) => (prev === 'unsynced' ? '' : 'unsynced'))
                }
              >
                <Clock size={14} />
                <span>Pending Import</span>
                <strong>{unsyncedCount}</strong>
              </button>
            </div>

            <div className="contacts-sync-meter">
              <div className="contacts-sync-meter-labels">
                <span>
                  {totalActiveCount === 0
                    ? 'No active contacts to sync'
                    : unsyncedCount === 0
                    ? `All ${syncedCount} active contacts imported in phone`
                    : `${syncedCount} of ${totalActiveCount} imported (${unsyncedCount} remaining)`}
                </span>
                <strong>{syncPercent}%</strong>
              </div>
              <div className="contacts-sync-track">
                <div
                  className="contacts-sync-fill"
                  style={{ width: `${syncPercent}%` }}
                />
              </div>
            </div>
          </section>

          <section className="contacts-toolbar-card" aria-label="Filter contacts">
            <div className="contacts-toolbar-search">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search company, contact person, mobile, email, city, or GST..."
              />
            </div>

            <span className="contacts-toolbar-divider" aria-hidden="true" />

            <div className="contacts-toolbar-filters">
              <GlassSelect
                icon={Activity}
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                ariaLabel="Filter by contact status"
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
                ariaLabel="Sort contacts by label"
              />

              {!isSalesEmployee && (
                <GlassSelect
                  icon={UserCheck}
                  value={enteredByFilter}
                  onChange={setEnteredByFilter}
                  options={enteredByOptions}
                  ariaLabel="Filter by details entered by"
                />
              )}

              <GlassSelect
                icon={Filter}
                value={sourceFilter}
                onChange={setSourceFilter}
                options={sourceFilterOptions}
                ariaLabel="Filter by source of contact details"
              />

              <GlassSelect
                icon={Factory}
                value={industryFilter}
                onChange={setIndustryFilter}
                options={industryFilterOptions}
                ariaLabel="Filter by industry type"
              />

              <GlassSelect
                icon={MapPin}
                value={cityFilter}
                onChange={setCityFilter}
                options={cityFilterOptions}
                allowCustom
                ariaLabel="Filter by city"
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
                icon={Globe}
                value={countryFilter}
                onChange={setCountryFilter}
                options={countryFilterOptions}
                allowCustom
                align="right"
                ariaLabel="Filter by country"
              />

              {!isSalesEmployee && (
                <GlassSelect
                  icon={UserCheck}
                  value={assignedFilter}
                  onChange={setAssignedFilter}
                  options={employeeOptions}
                  align="right"
                  ariaLabel="Filter by executive"
                />
              )}

              {hasFilters ? (
                <button type="button" className="contacts-reset-pill" onClick={clearFilters}>
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="contacts-count-badge">
                  {meta.total} {meta.total === 1 ? 'contact' : 'contacts'}
                </span>
              )}
            </div>
          </section>

          <section className="contacts-table-card">
            {loading ? (
              <div className="contacts-loader-wrap">
                <Loader label="Loading contacts directory..." />
              </div>
            ) : contacts.length === 0 ? (
              <EmptyState
                icon={BookUser}
                title={hasFilters ? 'No matching contacts found' : 'No contacts added yet'}
                description={
                  hasFilters
                    ? 'Try clearing your search, status, or label filters.'
                    : 'Add incoming prospective companies to Contacts first. They stay here until you promote them into Leads.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : (
                    <PermissionGate module={MODULES.CONTACTS} action="add">
                      <Button icon={Plus} onClick={() => navigate(ROUTES.CONTACTS_NEW)}>
                        Add First Contact
                      </Button>
                    </PermissionGate>
                  )
                }
              />
            ) : (
              <>
                <div className="contacts-table-scroll">
                  <table className="contacts-table">
                    <thead>
                      <tr>
                        <th className="contacts-col-check">
                          <input
                            type="checkbox"
                            checked={allPageSelected}
                            onChange={toggleSelectAllPage}
                            aria-label="Select all contacts on this page"
                          />
                        </th>
                        <th>Prospect / Company</th>
                        <th>Contact & Location</th>
                        <th>Labels</th>
                        <th>Stage</th>
                        <th>Executive</th>
                        <th className="contacts-col-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(labelSort
                        ? [...contacts].sort((a, b) => {
                            const la = (a.labelIds?.[0]?.name || '').toLowerCase();
                            const lb = (b.labelIds?.[0]?.name || '').toLowerCase();
                            if (!la && !lb) return 0;
                            if (!la) return 1;
                            if (!lb) return -1;
                            return labelSort === 'asc'
                              ? la.localeCompare(lb)
                              : lb.localeCompare(la);
                          })
                        : contacts
                      ).map((c) => {
                        const tagList = Array.isArray(c.labelIds) ? c.labelIds : [];
                        const visibleTags = tagList.slice(0, 2);
                        const extraTags = Math.max(0, tagList.length - 2);
                        const statusMeta =
                          CONTACT_STATUS_META[c.status] || CONTACT_STATUS_META.NEW;
                        const linkedLead =
                          c.convertedLeadId && typeof c.convertedLeadId === 'object'
                            ? c.convertedLeadId
                            : null;
                        const isConverted = Boolean(linkedLead || c.status === 'CONVERTED_TO_LEAD');
                        const locationText = [c.city, c.state].filter(Boolean).join(', ');
                        const isChecked = selectedIds.includes(c._id);

                        return (
                          <tr key={c._id} className={isChecked ? 'is-row-selected' : ''}>
                            <td className="contacts-col-check">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectRow(c._id)}
                                aria-label={`Select ${c.companyName}`}
                              />
                            </td>
                            <td>
                              <div className="contact-identity-cell">
                                <span className="contact-avatar">{getInitials(c.companyName)}</span>
                                <div className="contact-identity-text">
                                  <button
                                    type="button"
                                    className="contact-name-link"
                                    onClick={() => navigate(`/contacts/${c._id}`)}
                                  >
                                    {c.companyName}
                                  </button>
                                  <div className="contact-sub-row">
                                    {c.contactNumber && (
                                      <span className="contact-num-chip">#{c.contactNumber}</span>
                                    )}
                                    <span>
                                      {c.contactPerson}
                                      {c.designation ? ` (${c.designation})` : ''}
                                    </span>
                                    {c.industryType && (
                                      <span className="contact-industry-chip">
                                        {c.industryType}
                                      </span>
                                    )}
                                    {c.gstNumber && (
                                      <span className="contact-gst-chip">{c.gstNumber}</span>
                                    )}
                                    {c.isSyncedByMe && (
                                      <span className="contact-phone-synced-chip" title="Already exported to your phone">
                                        In Phone
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td>
                              <div className="contact-info-cell">
                                <span className="contact-info-line">
                                  <Phone size={13} />
                                  <span>{c.mobileNumber}</span>
                                </span>
                                {c.email && (
                                  <span className="contact-info-line">
                                    <Mail size={13} />
                                    <span>{c.email}</span>
                                  </span>
                                )}
                                {locationText && (
                                  <span className="contact-info-line is-muted">
                                    <MapPin size={13} />
                                    <span>{locationText}</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            <td>
                              {tagList.length > 0 ? (
                                <div className="contact-tags-cell">
                                  {visibleTags.map((lbl) => (
                                    <LabelTag
                                      key={lbl._id}
                                      name={lbl.name}
                                      color={lbl.color}
                                      size="sm"
                                    />
                                  ))}
                                  {extraTags > 0 && (
                                    <span className="contact-tags-more">+{extraTags}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="contact-empty-cell">—</span>
                              )}
                            </td>

                            <td>
                              <div className="contact-stage-cell">
                                <span className={`contact-status-pill ${statusMeta.cls}`}>
                                  <span className="contact-status-dot" />
                                  <span>{statusMeta.label}</span>
                                </span>
                                {linkedLead && (
                                  <button
                                    type="button"
                                    className="contact-lead-link"
                                    onClick={() => navigate(`/leads/${linkedLead._id}`)}
                                  >
                                    <Target size={11} />
                                    <span>{linkedLead.leadNumber}</span>
                                  </button>
                                )}
                              </div>
                            </td>

                            <td>
                              {c.assignedToUser || (c.assignedToUsers && c.assignedToUsers.length > 0) ? (
                                <span
                                  className="contact-exec-pill"
                                  title={formatAssigneesSummary(c, { full: true })}
                                >
                                  {formatAssigneesSummary(c)}
                                </span>
                              ) : (
                                <span className="contact-empty-cell">Unassigned</span>
                              )}
                            </td>

                            <td className="contacts-col-actions">
                              <div className="contact-row-actions">
                                {!isConverted && canAddLead && c.status !== 'ARCHIVED' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={ArrowUpRight}
                                    className="contact-to-lead-btn"
                                    onClick={() => navigate(`/leads/new?contactId=${c._id}`)}
                                    title="Convert to Lead"
                                    aria-label={`Convert ${c.companyName} to Lead`}
                                  />
                                )}

                                <PermissionGate module={MODULES.CONTACTS} action="edit">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => navigate(`/contacts/${c._id}/edit`)}
                                    title="Edit Contact"
                                    aria-label={`Edit ${c.companyName}`}
                                  />
                                </PermissionGate>

                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Trash2}
                                    className="contact-delete-btn"
                                    onClick={() => setDeleteTarget(c)}
                                    title="Delete Contact"
                                    aria-label={`Delete ${c.companyName}`}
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

                <div className="contacts-pagination-wrap">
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
        title={`Delete Contact "${deleteTarget?.companyName}"?`}
        message="This removes the prospect record from Contacts. Any Lead already created from this contact will remain intact."
        confirmLabel="Delete Contact"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <PhoneSyncModal
        open={phoneSyncModal.open}
        initialMode={phoneSyncModal.mode}
        contactIds={phoneSyncModal.contactIds}
        singleContactName={phoneSyncModal.singleContactName}
        syncedCount={syncedCount}
        unsyncedCount={unsyncedCount}
        totalActiveCount={totalActiveCount}
        onClose={() =>
          setPhoneSyncModal({
            open: false,
            mode: 'unsynced',
            contactIds: [],
            singleContactName: ''
          })
        }
        onSynced={() => {
          setSelectedIds([]);
          fetchContacts();
        }}
      />
    </div>
  );
}

