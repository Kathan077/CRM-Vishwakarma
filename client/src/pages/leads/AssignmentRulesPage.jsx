import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Pencil,
  Plus,
  Route,
  Save,
  Search,
  Trash2,
  Users,
  X,
  Zap
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { INDIAN_STATES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { assignmentRuleService } from '../../services/assignmentRuleService.js';
import { userService } from '../../services/userService.js';
import { formatAssigneesSummary } from '../../utils/formatters.js';
import './AssignmentRulesPage.css';

const INITIAL_FORM = {
  state: '',
  city: '',
  assignedToIds: [],
  isActive: true,
  applyToExisting: true
};

export default function AssignmentRulesPage() {
  const navigate = useNavigate();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const canAssign = can(MODULES.LEAD_ASSIGNMENT, 'assign');
  const canDelete = can(MODULES.LEAD_ASSIGNMENT, 'delete');

  const [rules, setRules] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingRule, setEditingRule] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [applyingId, setApplyingId] = useState('');
  const [empSearch, setEmpSearch] = useState('');

  const fetchData = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setRules([]);
      setEmployees([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [ruleList, employeeList] = await Promise.all([
        assignmentRuleService.listRules(),
        userService.listCompanyEmployees(activeCompany._id).catch(() => [])
      ]);
      setRules(ruleList);
      setEmployees(employeeList);
    } catch (err) {
      toast.error(err.message || 'Unable to load geo assignment rules.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setEditingRule(null);
    setForm(INITIAL_FORM);
    setEmpSearch('');
    setErrors({});
  }, [activeCompany?._id]);

  const startCreate = () => {
    setEditingRule(null);
    setForm(INITIAL_FORM);
    setEmpSearch('');
    setErrors({});
  };

  const startEdit = (rule) => {
    setEditingRule(rule);
    const ruleIds =
      Array.isArray(rule.assignedToIds) && rule.assignedToIds.length > 0
        ? rule.assignedToIds.map(String)
        : rule.assignedTo
          ? [String(rule.assignedTo)]
          : [];
    setForm({
      state: rule.state || '',
      city: rule.city || '',
      assignedToIds: [...new Set(ruleIds)],
      isActive: rule.isActive !== false,
      applyToExisting: true
    });
    setEmpSearch('');
    setErrors({});
  };

  const handleField = (field) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const toggleEmployeeSelection = (empId) => {
    const idStr = String(empId);
    setForm((prev) => {
      const exists = prev.assignedToIds.includes(idStr);
      const nextIds = exists
        ? prev.assignedToIds.filter((x) => x !== idStr)
        : [...prev.assignedToIds, idStr];
      return { ...prev, assignedToIds: nextIds };
    });
    if (errors.assignedToIds) {
      setErrors((prev) => ({ ...prev, assignedToIds: '' }));
    }
  };

  const validate = () => {
    const next = {};
    if (!form.state.trim()) next.state = 'State is required.';
    if (!Array.isArray(form.assignedToIds) || form.assignedToIds.length === 0) {
      next.assignedToIds = 'Select at least one employee.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        state: form.state.trim(),
        city: form.city.trim(),
        assignedTo: form.assignedToIds[0],
        assignedToIds: form.assignedToIds,
        isActive: form.isActive,
        applyToExisting: Boolean(form.isActive && form.applyToExisting)
      };

      if (editingRule) {
        const updated = await assignmentRuleService.updateRule(editingRule._id, payload);
        setRules((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
        const stats = updated.syncStats;
        const extra =
          stats && (stats.contactsUpdated > 0 || stats.leadsUpdated > 0)
            ? ` Synced ${stats.contactsUpdated} Contact(s) & ${stats.leadsUpdated} Lead(s).`
            : '';
        toast.success(`Geo assignment rule updated.${extra}`);
        startCreate();
      } else {
        const created = await assignmentRuleService.createRule(payload);
        setRules((prev) => [...prev, created]);
        const stats = created.syncStats;
        const extra =
          stats && (stats.contactsUpdated > 0 || stats.leadsUpdated > 0)
            ? ` Synced ${stats.contactsUpdated} Contact(s) & ${stats.leadsUpdated} Lead(s).`
            : '';
        toast.success(`Geo assignment rule created.${extra}`);
        setForm(INITIAL_FORM);
        setEmpSearch('');
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save assignment rule.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyExisting = async (rule) => {
    setApplyingId(rule._id);
    try {
      const stats = await assignmentRuleService.applyRule(rule._id);
      const targetNames = formatAssigneesSummary(rule, { full: true, fallback: 'executives' });
      if (stats.contactsUpdated > 0 || stats.leadsUpdated > 0) {
        toast.success(
          `Synced ${stats.contactsUpdated} Contact(s) & ${stats.leadsUpdated} Lead(s) to ${targetNames}.`
        );
      } else {
        toast.info('All matching Contacts & Leads are already synced to these executives.');
      }
    } catch (err) {
      toast.error(err.message || 'Unable to sync unassigned records.');
    } finally {
      setApplyingId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await assignmentRuleService.deleteRule(deleteTarget._id);
      setRules((prev) => prev.filter((r) => r._id !== deleteTarget._id));
      if (editingRule?._id === deleteTarget._id) startCreate();
      toast.success('Assignment rule deleted.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Unable to delete rule.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        String(e.name || '').toLowerCase().includes(q) ||
        String(e.role || '').toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  return (
    <div className="geo-rules-page">
      <PageHeader
        title="Geo Auto-Assignment Rules"
        subtitle={
          isAllCompaniesMode
            ? 'Territory-based lead routing rules'
            : `Automatically route new enquiries by State & City inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.LEADS)}>
            Back to Leads
          </Button>
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt moduleName="Geo Assignment Rules" />
      ) : (
        <div className={`geo-workspace ${canAssign ? 'has-editor' : ''}`}>
          {canAssign && (
            <aside className="geo-editor-col">
              <VerticalForm onSubmit={handleSubmit}>
                <VerticalFormSection
                  step={editingRule ? 'Edit' : 'Rule'}
                  title={editingRule ? 'Update Territory Rule' : 'Add Territory Rule'}
                  description="Exact State + City matches run first; blank City acts as State-wide fallback."
                >
                  <FormSelect
                    name="state"
                    label="Target State"
                    value={form.state}
                    onChange={handleField('state')}
                    options={INDIAN_STATES}
                    placeholder="Select state..."
                    required
                    error={errors.state}
                  />

                  <FormInput
                    name="city"
                    label="Target City (Optional)"
                    icon={MapPin}
                    value={form.city}
                    onChange={handleField('city')}
                    placeholder="e.g. Surat (leave blank for entire state)"
                    helperText="Leave empty to auto-assign any city in the selected state when no exact city rule exists."
                  />

                  <div className={`geo-emp-picker ${errors.assignedToIds ? 'has-error' : ''}`}>
                    <div className="geo-emp-picker-head">
                      <label className="geo-emp-picker-label">
                        <Users size={14} />
                        <span>
                          Route To Employees (Equal Priority){' '}
                          <em className="geo-req-star">*</em>
                        </span>
                      </label>
                      <div className="geo-emp-quick-btns">
                        {employees.length > 1 && (
                          <button
                            type="button"
                            className="geo-emp-text-btn"
                            onClick={() => {
                              setForm((prev) => ({
                                ...prev,
                                assignedToIds: employees.map((e) => String(e._id))
                              }));
                              setErrors((prev) => ({ ...prev, assignedToIds: '' }));
                            }}
                          >
                            All
                          </button>
                        )}
                        {form.assignedToIds.length > 0 && (
                          <button
                            type="button"
                            className="geo-emp-text-btn is-muted"
                            onClick={() => setForm((prev) => ({ ...prev, assignedToIds: [] }))}
                          >
                            Clear ({form.assignedToIds.length})
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="geo-emp-search-wrap">
                      <Search size={13} />
                      <input
                        type="text"
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        placeholder="Search employees to assign..."
                        className="geo-emp-search-input"
                      />
                    </div>

                    <div className="geo-emp-list">
                      {filteredEmployees.length === 0 ? (
                        <p className="geo-emp-empty">No matching active employees.</p>
                      ) : (
                        filteredEmployees.map((emp) => {
                          const empId = String(emp._id);
                          const checked = form.assignedToIds.includes(empId);
                          return (
                            <label
                              key={empId}
                              className={`geo-emp-item ${checked ? 'is-checked' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleEmployeeSelection(empId)}
                              />
                              <span className="geo-emp-name">{emp.name}</span>
                              {emp.role && <span className="geo-emp-role">{emp.role}</span>}
                            </label>
                          );
                        })
                      )}
                    </div>

                    <p className="geo-emp-hint">
                      Select 1 employee for exclusive routing, or select 2, 3, or more so every
                      selected executive can view &amp; handle leads from this territory equally.
                    </p>
                    {errors.assignedToIds && (
                      <p className="geo-emp-err">{errors.assignedToIds}</p>
                    )}
                  </div>

                  <label className="geo-active-toggle">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={handleField('isActive')}
                    />
                    <span>Rule active for incoming Contacts &amp; Leads</span>
                  </label>

                  {form.isActive && (
                    <label className="geo-active-toggle">
                      <input
                        type="checkbox"
                        checked={form.applyToExisting}
                        onChange={handleField('applyToExisting')}
                      />
                      <span>Also assign existing unassigned Leads &amp; Contacts</span>
                    </label>
                  )}

                  <div className="geo-form-actions">
                    {editingRule && (
                      <Button variant="secondary" icon={X} onClick={startCreate}>
                        Cancel
                      </Button>
                    )}
                    <Button type="submit" icon={editingRule ? Save : Plus} loading={saving}>
                      {editingRule ? 'Save Rule' : 'Create Rule'}
                    </Button>
                  </div>
                </VerticalFormSection>
              </VerticalForm>
            </aside>
          )}

          <section className="geo-list-col">
            <div className="geo-info-banner">
              <Route size={16} />
              <span>
                When a new Contact or Lead is added without a specific executive, Vishwakarma CRM
                checks <strong>State + City</strong> rules first, then falls back to{' '}
                <strong>State-wide</strong> rules — granting equal access to all selected territory
                employees.
              </span>
            </div>

            <div className="geo-table-card">
              {loading ? (
                <div className="geo-loader-wrap">
                  <Loader label="Loading territory rules..." />
                </div>
              ) : rules.length === 0 ? (
                <EmptyState
                  icon={Route}
                  title="No geo assignment rules configured"
                  description="Create your first State or City routing rule to automatically assign new enquiries."
                />
              ) : (
                <div className="geo-table-scroll">
                  <table className="geo-table">
                    <thead>
                      <tr>
                        <th>State</th>
                        <th>City Scope</th>
                        <th>Assigned Employees (Equal Access)</th>
                        <th>Status</th>
                        {(canAssign || canDelete) && <th className="geo-col-actions">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map((rule) => {
                        const assignees =
                          Array.isArray(rule.assignedToUsers) && rule.assignedToUsers.length > 0
                            ? rule.assignedToUsers
                            : rule.assignedToUser
                              ? [rule.assignedToUser]
                              : [];
                        return (
                          <tr key={rule._id} className={!rule.isActive ? 'is-inactive-row' : ''}>
                            <td>
                              <strong className="geo-state-text">{rule.state}</strong>
                            </td>
                            <td>
                              {rule.city ? (
                                <span className="geo-city-pill">{rule.city}</span>
                              ) : (
                                <span className="geo-fallback-pill">All Cities (Fallback)</span>
                              )}
                            </td>
                            <td>
                              <div className="geo-exec-list">
                                {assignees.length > 0 ? (
                                  assignees.map((u) => (
                                    <span key={u._id || u.name} className="geo-exec-pill">
                                      {u.name}
                                    </span>
                                  ))
                                ) : (
                                  <span className="geo-exec-pill">User</span>
                                )}
                              </div>
                            </td>
                          <td>
                            <span
                              className={`geo-status-pill ${
                                rule.isActive ? 'is-active' : 'is-inactive'
                              }`}
                            >
                              {rule.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          {(canAssign || canDelete) && (
                            <td className="geo-col-actions">
                              <div className="geo-row-actions">
                                {canAssign && rule.isActive && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Zap}
                                    loading={applyingId === rule._id}
                                    onClick={() => handleApplyExisting(rule)}
                                    title="Assign existing unassigned Contacts & Leads in this territory"
                                  >
                                    Sync Existing
                                  </Button>
                                )}
                                {canAssign && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => startEdit(rule)}
                                  >
                                    Edit
                                  </Button>
                                )}
                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Trash2}
                                    className="geo-delete-btn"
                                    onClick={() => setDeleteTarget(rule)}
                                    aria-label={`Delete rule for ${rule.state}`}
                                  />
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete rule for "${deleteTarget?.state}${
          deleteTarget?.city ? ` — ${deleteTarget.city}` : ''
        }"?`}
        message="Incoming enquiries in this territory will no longer auto-route using this rule."
        confirmLabel="Delete Rule"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}

