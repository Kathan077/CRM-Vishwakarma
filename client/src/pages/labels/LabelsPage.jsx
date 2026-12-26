import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Tag,
  Tags,
  Trash2,
  X
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import FormField from '../../components/forms/FormField.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { MODULES } from '../../config/permissions.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { labelService } from '../../services/labelService.js';
import './LabelsPage.css';

const PRESET_COLORS = [
  '#2563EB',
  '#E11D48',
  '#D97706',
  '#059669',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#4F46E5',
  '#0D9488',
  '#475569'
];

const SCOPE_OPTIONS = [
  { value: 'CONTACT', label: 'Contacts' },
  { value: 'LEAD', label: 'Leads' },
  { value: 'CUSTOMER', label: 'Customers' },
  { value: 'ALL', label: 'All Modules' }
];

const SCOPE_LABELS = {
  CONTACT: 'Contacts',
  LEAD: 'Leads',
  CUSTOMER: 'Customers',
  ALL: 'All Modules'
};

const INITIAL_FORM = {
  name: '',
  scope: 'CONTACT',
  color: '#2563EB',
  description: '',
  isActive: true
};

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

export default function LabelsPage() {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const canAdd = can(MODULES.LABELS, 'add');
  const canEdit = can(MODULES.LABELS, 'edit');
  const canDelete = can(MODULES.LABELS, 'delete');

  const [labels, setLabels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');

  const [editingLabel, setEditingLabel] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchLabels = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLabels([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await labelService.listLabels({ includeInactive: true });
      setLabels(data);
    } catch (err) {
      toast.error(err.message || 'Unable to load custom labels.');
    } finally {
      setLoading(false);
    }
  }, [activeCompany?._id, isAllCompaniesMode, toast]);

  useEffect(() => {
    fetchLabels();
  }, [fetchLabels]);

  // Reset form when company changes
  useEffect(() => {
    setEditingLabel(null);
    setForm(INITIAL_FORM);
    setErrors({});
  }, [activeCompany?._id]);

  const startCreate = () => {
    setEditingLabel(null);
    setForm(INITIAL_FORM);
    setErrors({});
  };

  const startEdit = (label) => {
    setEditingLabel(label);
    setForm({
      name: label.name || '',
      scope: label.scope || 'CONTACT',
      color: label.color || '#2563EB',
      description: label.description || '',
      isActive: label.isActive !== false
    });
    setErrors({});
  };

  const handleField = (field) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: field === 'color' ? value.toUpperCase() : value
    }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) {
      next.name = 'Label name is required.';
    } else if (form.name.trim().length > 40) {
      next.name = 'Label name cannot exceed 40 characters.';
    }

    if (!HEX_REGEX.test(form.color.trim())) {
      next.color = 'Choose a valid 6-digit hex color (e.g. #2563EB).';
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
        name: form.name.trim(),
        scope: form.scope || 'CONTACT',
        color: form.color.trim().toUpperCase(),
        description: form.description.trim()
      };

      if (editingLabel) {
        const updated = await labelService.updateLabel(editingLabel._id, {
          ...payload,
          isActive: form.isActive
        });
        setLabels((prev) => prev.map((item) => (item._id === updated._id ? updated : item)));
        toast.success(`Label "${updated.name}" updated.`);
        startCreate();
      } else {
        const created = await labelService.createLabel(payload);
        setLabels((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        toast.success(`Label "${created.name}" created.`);
        setForm(INITIAL_FORM);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save custom label.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await labelService.deleteLabel(deleteTarget._id);
      setLabels((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      if (editingLabel?._id === deleteTarget._id) {
        startCreate();
      }
      toast.success(`Label "${deleteTarget.name}" deleted and unlinked from leads & customers.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Unable to delete custom label.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredLabels = useMemo(() => {
    const query = search.trim().toLowerCase();
    return labels.filter((item) => {
      const itemScope = item.scope || 'CONTACT';
      if (scopeFilter && itemScope !== scopeFilter) return false;
      if (statusFilter === 'true' && !item.isActive) return false;
      if (statusFilter === 'false' && item.isActive) return false;
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        (item.description || '').toLowerCase().includes(query)
      );
    });
  }, [labels, search, statusFilter, scopeFilter]);

  const activeCount = useMemo(
    () => labels.filter((item) => item.isActive).length,
    [labels]
  );

  const showEditor = editingLabel ? canEdit : canAdd;
  const hasFilters = Boolean(search.trim() || statusFilter !== '' || scopeFilter !== '');

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'true', label: 'Active Only', dotColor: '#10b981' },
    { value: 'false', label: 'Inactive Only', dotColor: '#f43f5e' }
  ];

  return (
    <div className="labels-page">
      <PageHeader
        title="Custom Labels"
        subtitle={
          isAllCompaniesMode
            ? 'Color-coded segments for Leads & Customers'
            : `Organize leads & customers with reusable color tags inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          !isAllCompaniesMode && (
            <div className="labels-header-metrics">
              <span className="labels-metric-pill is-active">
                {activeCount} Active
              </span>
              <span className="labels-metric-pill">
                {labels.length} Total
              </span>
            </div>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Custom Labels"
          description="Custom labels belong to each company’s isolated database. Pick a company below to create and organize its color tags."
        />
      ) : (
        <div className={`labels-workspace ${showEditor ? 'has-editor' : ''}`}>
          {/* Left: Vertical Form Editor */}
          {showEditor && (
            <aside className="labels-editor-col">
              <VerticalForm onSubmit={handleSubmit}>
                <VerticalFormSection
                  step={editingLabel ? 'Edit' : 'New'}
                  title={editingLabel ? `Edit "${editingLabel.name}"` : 'Create Label Tag'}
                  description="Pick a distinctive color badge for leads and customer profiles."
                >
                  <div className="label-live-preview-box">
                    <span className="label-live-preview-kicker">Live Badge Preview</span>
                    <LabelTag
                      name={form.name.trim() || 'Sample Tag'}
                      color={HEX_REGEX.test(form.color) ? form.color : '#2563EB'}
                      size="lg"
                      inactive={editingLabel ? !form.isActive : false}
                    />
                  </div>

                  <FormInput
                    name="name"
                    label="Label Name"
                    icon={Tag}
                    value={form.name}
                    onChange={handleField('name')}
                    placeholder="e.g. Hot Lead, OEM Dealer, VIP"
                    maxLength={40}
                    required
                    helperText="Max 40 characters. Must be unique inside this company."
                    error={errors.name}
                  />

                  <FormSelect
                    name="scope"
                    label="Applies To (Module)"
                    icon={Tags}
                    value={form.scope}
                    onChange={handleField('scope')}
                    options={SCOPE_OPTIONS}
                    required
                  />

                  <FormField
                    label="Tag Color"
                    htmlFor="label-color-hex"
                    required
                    error={errors.color}
                  >
                    <div className="label-color-picker-card">
                      <div className="label-swatches-row" role="group" aria-label="Preset colors">
                        {PRESET_COLORS.map((hex) => {
                          const selected = form.color.toUpperCase() === hex;
                          return (
                            <button
                              key={hex}
                              type="button"
                              className={`label-swatch-btn ${selected ? 'is-selected' : ''}`}
                              style={{ backgroundColor: hex }}
                              onClick={() => {
                                setForm((prev) => ({ ...prev, color: hex }));
                                if (errors.color) setErrors((prev) => ({ ...prev, color: '' }));
                              }}
                              aria-label={`Select color ${hex}`}
                            >
                              {selected && <Check size={13} strokeWidth={3} />}
                            </button>
                          );
                        })}
                      </div>

                      <div className="label-custom-hex-row">
                        <label className="label-native-wheel-wrap" title="Pick custom hex color">
                          <Palette size={14} />
                          <input
                            type="color"
                            value={HEX_REGEX.test(form.color) ? form.color : '#2563EB'}
                            onChange={handleField('color')}
                            aria-label="Custom color wheel"
                          />
                        </label>
                        <input
                          id="label-color-hex"
                          type="text"
                          value={form.color}
                          onChange={handleField('color')}
                          placeholder="#2563EB"
                          maxLength={7}
                          className="label-hex-input"
                        />
                      </div>
                    </div>
                  </FormField>

                  <FormTextarea
                    name="description"
                    label="Description (Optional)"
                    value={form.description}
                    onChange={handleField('description')}
                    placeholder="When should sales executives apply this label?"
                    rows={3}
                  />

                  {editingLabel && (
                    <label className="label-active-toggle">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={handleField('isActive')}
                      />
                      <span>Active label (selectable in new Leads & Customers)</span>
                    </label>
                  )}

                  <div className="label-form-actions">
                    {editingLabel && (
                      <Button variant="secondary" icon={X} onClick={startCreate}>
                        Cancel
                      </Button>
                    )}
                    <Button
                      type="submit"
                      icon={editingLabel ? Save : Plus}
                      loading={saving}
                    >
                      {editingLabel ? 'Save Label' : 'Create Label'}
                    </Button>
                  </div>
                </VerticalFormSection>
              </VerticalForm>
            </aside>
          )}

          {/* Right: Frosted Label Directory */}
          <section className="labels-library-col">
            <div className="labels-toolbar-card">
              <div className="labels-toolbar-search">
                <SearchBar
                  value={search}
                  onChange={setSearch}
                  placeholder="Search labels by name or usage..."
                />
              </div>

              <div className="labels-toolbar-filters">
                <GlassSelect
                  icon={Tags}
                  value={scopeFilter}
                  onChange={setScopeFilter}
                  options={[{ value: '', label: 'All Modules' }, ...SCOPE_OPTIONS]}
                  align="right"
                  ariaLabel="Filter labels by module"
                />

                <GlassSelect
                  icon={Activity}
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={statusOptions}
                  align="right"
                  ariaLabel="Filter labels by status"
                />

                {hasFilters && (
                  <button
                    type="button"
                    className="labels-reset-pill"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('');
                      setScopeFilter('');
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="labels-state-card">
                <Loader label="Loading custom labels..." />
              </div>
            ) : filteredLabels.length === 0 ? (
              <div className="labels-state-card">
                <EmptyState
                  icon={Tags}
                  title={hasFilters ? 'No labels match your filter' : 'No custom labels yet'}
                  description={
                    hasFilters
                      ? 'Clear your search or status filter to see all company tags.'
                      : 'Create tags like "Hot Lead", "Distributor", or "Priority" on the left to classify customers & leads.'
                  }
                  action={
                    hasFilters && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSearch('');
                          setStatusFilter('');
                        }}
                      >
                        Clear Filters
                      </Button>
                    )
                  }
                />
              </div>
            ) : (
              <div className="labels-grid">
                {filteredLabels.map((item) => {
                  const isBeingEdited = editingLabel?._id === item._id;
                  return (
                    <article
                      key={item._id}
                      className={`label-card ${!item.isActive ? 'is-inactive' : ''} ${
                        isBeingEdited ? 'is-editing' : ''
                      }`}
                    >
                      <div className="label-card-top">
                        <LabelTag
                          name={item.name}
                          color={item.color}
                          inactive={!item.isActive}
                        />
                        <span
                          className={`label-status-chip ${
                            item.isActive ? 'is-active' : 'is-inactive'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <p className="label-card-desc">
                        {item.description || 'No usage notes added yet.'}
                      </p>

                      <div className="label-card-footer">
                        <span className="label-hex-pill">
                          {SCOPE_LABELS[item.scope || 'CONTACT'] || 'Contacts'} · {item.color || '#2563EB'}
                        </span>

                        {(canEdit || canDelete) && (
                          <div className="label-card-actions">
                            {canEdit && (
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={Pencil}
                                onClick={() => startEdit(item)}
                              >
                                Edit
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={Trash2}
                                className="label-delete-btn"
                                onClick={() => setDeleteTarget(item)}
                                aria-label={`Delete ${item.name}`}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name}"?`}
        message="This label will be permanently removed and automatically unlinked from any existing leads and customers."
        confirmLabel="Delete Label"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}

