import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  RotateCcw,
  Shield,
  UserPlus,
  Users
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { ROLES, ROLE_LABELS } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useToast } from '../../hooks/useToast.js';
import { userService } from '../../services/userService.js';
import { getInitials } from '../../utils/formatters.js';
import './UserListPage.css';

const ROLE_BADGE_CLASS = {
  [ROLES.SUPER_ADMIN]: 'is-super-admin',
  [ROLES.COMPANY_ADMIN]: 'is-company-admin',
  [ROLES.MANAGER]: 'is-manager',
  [ROLES.SALES_EMPLOYEE]: 'is-sales'
};

export default function UserListPage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { companies, activeCompany, isAllCompaniesMode } = useCompany();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [page, setPage] = useState(1);

  const isSuperAdmin = actor?.role === ROLES.SUPER_ADMIN;

  // Reset to page 1 when filters or active company switcher changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, roleFilter, statusFilter, companyFilter, activeCompany?._id, isAllCompaniesMode]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: 15
      };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (roleFilter) params.role = roleFilter;
      if (statusFilter !== '') params.isActive = statusFilter;
      if (isSuperAdmin && isAllCompaniesMode && companyFilter) {
        params.companyId = companyFilter;
      }

      const data = await userService.listUsers(params);
      setUsers(data.items || []);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, roleFilter, statusFilter, companyFilter, isSuperAdmin, isAllCompaniesMode, activeCompany?._id, toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const hasActiveFilters = Boolean(
    debouncedSearch.trim() || roleFilter || statusFilter !== '' || companyFilter
  );

  const clearFilters = () => {
    setSearchInput('');
    setRoleFilter('');
    setStatusFilter('');
    setCompanyFilter('');
    setPage(1);
  };

  const canManageTarget = (targetUser) => {
    if (!actor) return false;
    if (isSuperAdmin) return true;
    // Company Admin can only manage Manager and Sales Employee
    return ![ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN].includes(targetUser.role);
  };

  const roleFilterOptions = isSuperAdmin
    ? Object.values(ROLES)
    : [ROLES.COMPANY_ADMIN, ROLES.MANAGER, ROLES.SALES_EMPLOYEE];

  const ROLE_DOT_COLORS = {
    [ROLES.SUPER_ADMIN]: '#0f3554',
    [ROLES.COMPANY_ADMIN]: '#2563eb',
    [ROLES.MANAGER]: '#0e7490',
    [ROLES.SALES_EMPLOYEE]: '#64748b'
  };

  const roleSelectOptions = [
    { value: '', label: 'All Roles' },
    ...roleFilterOptions.map((roleKey) => ({
      value: roleKey,
      label: ROLE_LABELS[roleKey],
      dotColor: ROLE_DOT_COLORS[roleKey]
    }))
  ];

  const statusSelectOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'true', label: 'Active Only', dotColor: '#10b981' },
    { value: 'false', label: 'Inactive Only', dotColor: '#f43f5e' }
  ];

  const companySelectOptions = [
    { value: '', label: 'All Companies' },
    ...companies.map((c) => ({
      value: c._id,
      label: c.name,
      badge: c.codePrefix
    }))
  ];

  return (
    <div className="users-page">
      <PageHeader
        title="Users & Access Control"
        subtitle={
          isSuperAdmin && isAllCompaniesMode
            ? 'Manage logins, roles, and 12×7 permission matrices across all companies'
            : `Managing team members for ${activeCompany?.name || 'your company'}`
        }
        actions={
          <PermissionGate module={MODULES.USERS} action="add">
            <Button icon={UserPlus} onClick={() => navigate(ROUTES.USERS_NEW)}>
              Add User
            </Button>
          </PermissionGate>
        }
      />

      {/* Filter & Search Command Bar */}
      <section className="users-toolbar-card" aria-label="Filter users">
        <div className="users-toolbar-search">
          <SearchBar
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search by name, login ID, email, or phone..."
          />
        </div>

        <span className="users-toolbar-divider" aria-hidden="true" />

        <div className="users-toolbar-filters">
          <GlassSelect
            icon={Shield}
            value={roleFilter}
            onChange={setRoleFilter}
            options={roleSelectOptions}
            ariaLabel="Filter by role"
          />

          <GlassSelect
            icon={Activity}
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusSelectOptions}
            ariaLabel="Filter by status"
          />

          {isSuperAdmin && isAllCompaniesMode && (
            <GlassSelect
              icon={Building2}
              value={companyFilter}
              onChange={setCompanyFilter}
              options={companySelectOptions}
              align="right"
              ariaLabel="Filter by company"
            />
          )}

          {hasActiveFilters ? (
            <button type="button" className="users-reset-pill" onClick={clearFilters}>
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          ) : (
            <span className="users-count-badge" title="Total matching accounts">
              {meta.total} {meta.total === 1 ? 'user' : 'users'}
            </span>
          )}
        </div>
      </section>

      {/* Users Table */}
      <section className="users-table-card">
        {loading ? (
          <div className="users-loader-wrap">
            <Loader label="Loading team accounts..." />
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasActiveFilters ? 'No matching users found' : 'No users created yet'}
            description={
              hasActiveFilters
                ? 'Try clearing or adjusting your search and filter criteria.'
                : 'Add your first manager or sales representative and assign granular permissions.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Clear Filters
                </Button>
              ) : (
                <PermissionGate module={MODULES.USERS} action="add">
                  <Button icon={UserPlus} onClick={() => navigate(ROUTES.USERS_NEW)}>
                    Add First User
                  </Button>
                </PermissionGate>
              )
            }
          />
        ) : (
          <>
            <div className="users-table-scroll">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Team Member</th>
                    <th>Contact</th>
                    <th>Role</th>
                    <th>Company Scope</th>
                    <th>Status</th>
                    <th className="users-col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const assignedCompanies = Array.isArray(u.assignedCompanyIds)
                      ? u.assignedCompanyIds.filter(Boolean)
                      : [];
                    const manageable = canManageTarget(u);

                    return (
                      <tr key={u._id} className={!u.isActive ? 'is-inactive-row' : ''}>
                        <td>
                          <div className="user-identity-cell">
                            <span
                              className={`user-avatar-circle ${ROLE_BADGE_CLASS[u.role] || ''}`}
                            >
                              {getInitials(u.name)}
                            </span>
                            <div className="user-identity-text">
                              <span className="user-name-primary">{u.name}</span>
                              <span className="user-login-id">@{u.loginId}</span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className="user-contact-cell">
                            <span className="user-contact-line">
                              <Mail size={13} />
                              <span>{u.email || '—'}</span>
                            </span>
                            <span className="user-contact-line">
                              <Phone size={13} />
                              <span>{u.phone || '—'}</span>
                            </span>
                          </div>
                        </td>

                        <td>
                          <span className={`user-role-pill ${ROLE_BADGE_CLASS[u.role] || ''}`}>
                            <Shield size={12} />
                            <span>{ROLE_LABELS[u.role] || u.role}</span>
                          </span>
                        </td>

                        <td>
                          {u.role === ROLES.SUPER_ADMIN ? (
                            <span className="user-company-pill is-global">
                              <Building2 size={12} />
                              <span>All Companies</span>
                            </span>
                          ) : assignedCompanies.length > 0 ? (
                            <div className="user-company-pills-wrap">
                              {assignedCompanies.map((comp) => (
                                <span key={comp._id || comp} className="user-company-pill">
                                  <span className="user-company-prefix">
                                    {comp.codePrefix || 'CO'}
                                  </span>
                                  <span className="user-company-name">
                                    {comp.name || 'Company'}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="user-unassigned">Unassigned</span>
                          )}
                        </td>

                        <td>
                          <span
                            className={`user-status-pill ${u.isActive ? 'is-active' : 'is-inactive'}`}
                          >
                            <span className="user-status-dot" />
                            <span>{u.isActive ? 'Active' : 'Inactive'}</span>
                          </span>
                        </td>

                        <td className="users-col-actions">
                          <PermissionGate
                            module={MODULES.USERS}
                            action="edit"
                            fallback={<span className="user-view-only-tag">Read-only</span>}
                          >
                            {manageable ? (
                              <div className="user-row-actions">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  icon={Pencil}
                                  onClick={() => navigate(`/users/${u._id}/edit`)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={KeyRound}
                                  onClick={() => navigate(`/users/${u._id}/permissions`)}
                                  title="Configure 12×7 permission matrix"
                                >
                                  Permissions
                                </Button>
                              </div>
                            ) : (
                              <span className="user-protected-tag">Protected Role</span>
                            )}
                          </PermissionGate>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="users-pagination-wrap">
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
    </div>
  );
}

