import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Eye,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  UserCheck,
  Users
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
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { customerService } from '../../services/customerService.js';
import { labelService } from '../../services/labelService.js';
import { userService } from '../../services/userService.js';
import { getInitials } from '../../utils/formatters.js';
import './CustomerListPage.css';

export default function CustomerListPage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;
  const canDelete = can(MODULES.CUSTOMERS, 'delete');

  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [labels, setLabels] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [labelFilter, setLabelFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Load company-scoped filter options (labels & team members)
  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLabels([]);
      setEmployees([]);
      return;
    }

    let active = true;
    const loadFilterOptions = async () => {
      try {
        const [labelList, employeeList] = await Promise.all([
          labelService.listLabels({ includeInactive: false }).catch(() => []),
          isSalesEmployee
            ? Promise.resolve([])
            : userService.listCompanyEmployees(activeCompany._id).catch(() => [])
        ]);
        if (!active) return;
        setLabels(labelList);
        setEmployees(employeeList);
      } catch {
        // Non-blocking filter metadata fetch
      }
    };

    loadFilterOptions();
    return () => {
      active = false;
    };
  }, [activeCompany?._id, isAllCompaniesMode, isSalesEmployee]);

  // Reset pagination & filters when switching company
  useEffect(() => {
    setPage(1);
    setLabelFilter('');
    setAssignedFilter('');
  }, [activeCompany?._id]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, labelFilter, assignedFilter, statusFilter]);

  const fetchCustomers = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setCustomers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (labelFilter) params.labelId = labelFilter;
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;
      if (statusFilter !== '') params.isActive = statusFilter;

      const data = await customerService.listCustomers(params);
      setCustomers(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    page,
    debouncedSearch,
    labelFilter,
    isSalesEmployee,
    assignedFilter,
    statusFilter,
    toast
  ]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await customerService.deleteCustomer(deleteTarget._id);
      toast.success(`Customer "${deleteTarget.customerName}" deleted.`);
      setDeleteTarget(null);
      fetchCustomers();
    } catch (err) {
      toast.error(err.message || 'Unable to delete customer.');
    } finally {
      setDeleting(false);
    }
  };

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

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'true', label: 'Active Only', dotColor: '#10b981' },
    { value: 'false', label: 'Inactive Only', dotColor: '#f43f5e' }
  ];

  const hasFilters = Boolean(
    debouncedSearch.trim() || labelFilter || assignedFilter || statusFilter !== ''
  );

  const clearFilters = () => {
    setSearchInput('');
    setLabelFilter('');
    setAssignedFilter('');
    setStatusFilter('');
    setPage(1);
  };

  return (
    <div className="customers-page">
      <PageHeader
        title="Customer Directory"
        subtitle={
          isAllCompaniesMode
            ? 'Company-isolated customer database & 360° history'
            : `Verified buyers, contact persons & history inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          !isAllCompaniesMode && (
            <PermissionGate module={MODULES.CUSTOMERS} action="add">
              <Button icon={Plus} onClick={() => navigate(ROUTES.CUSTOMERS_NEW)}>
                Add Customer
              </Button>
            </PermissionGate>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Customer Directory"
          description="Each company maintains its own isolated customer profiles, GSTIN records, and communication history. Select a company below."
        />
      ) : (
        <>
          {/* Frosted Command Filter Bar */}
          <section className="customers-toolbar-card" aria-label="Filter customers">
            <div className="customers-toolbar-search">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search customer, contact, mobile, email, or GSTIN..."
              />
            </div>

            <span className="customers-toolbar-divider" aria-hidden="true" />

            <div className="customers-toolbar-filters">
              <GlassSelect
                icon={Tag}
                value={labelFilter}
                onChange={setLabelFilter}
                options={labelOptions}
                ariaLabel="Filter by label"
              />

              {!isSalesEmployee && (
                <GlassSelect
                  icon={UserCheck}
                  value={assignedFilter}
                  onChange={setAssignedFilter}
                  options={employeeOptions}
                  ariaLabel="Filter by executive"
                />
              )}

              <GlassSelect
                icon={Activity}
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                align="right"
                ariaLabel="Filter by status"
              />

              {hasFilters ? (
                <button type="button" className="customers-reset-pill" onClick={clearFilters}>
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="customers-count-badge">
                  {meta.total} {meta.total === 1 ? 'customer' : 'customers'}
                </span>
              )}
            </div>
          </section>

          {/* Table Container */}
          <section className="customers-table-card">
            {loading ? (
              <div className="customers-loader-wrap">
                <Loader label="Loading customer directory..." />
              </div>
            ) : customers.length === 0 ? (
              <EmptyState
                icon={Users}
                title={hasFilters ? 'No matching customers found' : 'No customers added yet'}
                description={
                  hasFilters
                    ? 'Try adjusting or resetting your search, label, or executive filters.'
                    : 'Create your first customer profile directly or convert a won lead into a customer.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : (
                    <PermissionGate module={MODULES.CUSTOMERS} action="add">
                      <Button icon={Plus} onClick={() => navigate(ROUTES.CUSTOMERS_NEW)}>
                        Add First Customer
                      </Button>
                    </PermissionGate>
                  )
                }
              />
            ) : (
              <>
                <div className="customers-table-scroll">
                  <table className="customers-table">
                    <thead>
                      <tr>
                        <th>Customer / Company</th>
                        <th>Contact & Location</th>
                        <th>Labels</th>
                        <th>Executive</th>
                        <th>Status</th>
                        <th className="customers-col-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => {
                        const tagList = Array.isArray(c.labelIds) ? c.labelIds : [];
                        const visibleTags = tagList.slice(0, 3);
                        const extraTagCount = Math.max(0, tagList.length - 3);
                        const locationText = [c.city, c.state].filter(Boolean).join(', ');

                        return (
                          <tr key={c._id} className={!c.isActive ? 'is-inactive-row' : ''}>
                            <td>
                              <div className="customer-identity-cell">
                                <span className="customer-avatar">
                                  {getInitials(c.customerName)}
                                </span>
                                <div className="customer-identity-text">
                                  <button
                                    type="button"
                                    className="customer-name-link"
                                    onClick={() => navigate(`/customers/${c._id}`)}
                                  >
                                    {c.customerName}
                                  </button>
                                  <div className="customer-sub-row">
                                    <span>{c.contactPerson}</span>
                                    {c.gstNumber && (
                                      <span className="customer-gst-chip">{c.gstNumber}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td>
                              <div className="customer-contact-cell">
                                <span className="customer-contact-line">
                                  <Phone size={13} />
                                  <span>{c.mobileNumber}</span>
                                </span>
                                {c.email && (
                                  <span className="customer-contact-line">
                                    <Mail size={13} />
                                    <span>{c.email}</span>
                                  </span>
                                )}
                                {locationText && (
                                  <span className="customer-contact-line is-muted">
                                    <MapPin size={13} />
                                    <span>{locationText}</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            <td>
                              {tagList.length > 0 ? (
                                <div className="customer-tags-cell">
                                  {visibleTags.map((lbl) => (
                                    <LabelTag
                                      key={lbl._id}
                                      name={lbl.name}
                                      color={lbl.color}
                                      size="sm"
                                    />
                                  ))}
                                  {extraTagCount > 0 && (
                                    <span className="customer-tags-more">+{extraTagCount}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="customer-empty-cell">—</span>
                              )}
                            </td>

                            <td>
                              {c.assignedToUser ? (
                                <span className="customer-exec-pill">
                                  {c.assignedToUser.name}
                                </span>
                              ) : (
                                <span className="customer-empty-cell">Unassigned</span>
                              )}
                            </td>

                            <td>
                              <span
                                className={`customer-status-pill ${
                                  c.isActive ? 'is-active' : 'is-inactive'
                                }`}
                              >
                                <span className="customer-status-dot" />
                                <span>{c.isActive ? 'Active' : 'Inactive'}</span>
                              </span>
                            </td>

                            <td className="customers-col-actions">
                              <div className="customer-row-actions">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={Eye}
                                  onClick={() => navigate(`/customers/${c._id}`)}
                                >
                                  360°
                                </Button>
                                <PermissionGate module={MODULES.CUSTOMERS} action="edit">
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => navigate(`/customers/${c._id}/edit`)}
                                  >
                                    Edit
                                  </Button>
                                </PermissionGate>
                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Trash2}
                                    className="customer-delete-btn"
                                    onClick={() => setDeleteTarget(c)}
                                    aria-label={`Delete ${c.customerName}`}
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

                <div className="customers-pagination-wrap">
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
        title={`Delete "${deleteTarget?.customerName}"?`}
        message="Are you sure you want to remove this customer profile? Existing linked quotations or orders keep their historical records."
        confirmLabel="Delete Customer"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}

