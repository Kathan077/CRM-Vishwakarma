import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Pencil,
  Plus,
  Route,
  Save,
  Trash2,
  UserCheck,
  X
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
import './AssignmentRulesPage.css';

const INITIAL_FORM = {
  state: '',
  city: '',
  assignedTo: '',
  priority: '1',
  isActive: true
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
    setErrors({});
  }, [activeCompany?._id]);

  const startCreate = () => {
    setEditingRule(null);
    setForm(INITIAL_FORM);
    setErrors({});
  };

  const startEdit = (rule) => {
    setEditingRule(rule);
    setForm({
      state: rule.state || '',
      city: rule.city || '',
      assignedTo: rule.assignedTo ? String(rule.assignedTo) : '',
      priority: String(rule.priority ?? 1),
      isActive: rule.isActive !== false
    });
    setErrors({});
  };

  const handleField = (field) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.state.trim()) next.state = 'State is required.';
    if (!form.assignedTo) next.assignedTo = 'Please choose an executive.';
    const p = Number(form.priority);
    if (!Number.isInteger(p) || p < 1 || p > 100) {
      next.priority = 'Priority must be a whole number from 1 to 100.';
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
        assignedTo: form.assignedTo,
        priority: Number(form.priority),
        isActive: form.isActive
      };

      if (editingRule) {
        const updated = await assignmentRuleService.updateRule(editingRule._id, payload);
        setRules((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
        toast.success('Geo assignment rule updated.');
        startCreate();
      } else {
        const created = await assignmentRuleService.createRule(payload);
        setRules((prev) => [...prev, created]);
        toast.success('Geo assignment rule created.');
        setForm(INITIAL_FORM);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save assignment rule.');
    } finally {
      setSaving(false);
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

  const employeeOptions = useMemo(
    () => employees.map((e) => ({ value: e._id, label: e.name })),
    [employees]
  );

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

                  <FormSelect
                    name="assignedTo"
                    label="Route To Executive"
                    icon={UserCheck}
                    value={form.assignedTo}
                    onChange={handleField('assignedTo')}
                    options={employeeOptions}
                    placeholder="Select executive..."
                    required
                    error={errors.assignedTo}
                  />

                  <FormInput
                    name="priority"
                    label="Rule Priority (1 = Highest)"
                    type="number"
                    min={1}
                    max={100}
                    value={form.priority}
                    onChange={handleField('priority')}
                    required
                    error={errors.priority}
                  />

                  <label className="geo-active-toggle">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={handleField('isActive')}
                    />
                    <span>Rule active for incoming enquiries</span>
                  </label>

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
                When a new Lead is created without a manual assignee, Vishwakarma CRM checks{' '}
                <strong>State + City</strong> rules first, then falls back to{' '}
                <strong>State-wide</strong> rules ordered by lowest Priority number.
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
                        <th>Priority</th>
                        <th>Assigned Executive</th>
                        <th>Status</th>
                        {(canAssign || canDelete) && <th className="geo-col-actions">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map((rule) => (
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
                            <span className="geo-priority-chip">P{rule.priority ?? 1}</span>
                          </td>
                          <td>
                            <span className="geo-exec-pill">
                              {rule.assignedToUser?.name || 'User'}
                            </span>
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
                      ))}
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

