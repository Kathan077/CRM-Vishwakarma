import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import TechnicalSpecsBuilder, {
  cloneSubSections,
  normalizeSubSections
} from '../../components/quotations/TechnicalSpecsBuilder.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { MODULES } from '../../config/permissions.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { productService } from '../../services/productService.js';
import './MastersShared.css';

const INITIAL_PRESET = {
  title: '',
  category: 'SCREW BARREL',
  hsnCode: '8477',
  description: '',
  subSections: [
    {
      heading: 'SCREW',
      specs: [{ label: '', value: '' }]
    }
  ]
};

export default function SpecPresetsMasterPage() {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const canAdd = can(MODULES.PRODUCTS, 'add');
  const canEdit = can(MODULES.PRODUCTS, 'edit');
  const canDelete = can(MODULES.PRODUCTS, 'delete');

  const [presets, setPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(INITIAL_PRESET);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPresets = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await productService.listSpecPresets();
      setPresets(list || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load specification presets.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, toast]);

  useEffect(() => {
    fetchPresets();
  }, [fetchPresets]);

  const filteredPresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return presets;
    return presets.filter(
      (p) =>
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p.hsnCode || '').toLowerCase().includes(q)
    );
  }, [presets, search]);

  const resetForm = () => {
    setEditingId('');
    setForm(INITIAL_PRESET);
  };

  const handleStartEdit = (preset) => {
    setEditingId(preset._id);
    setForm({
      title: preset.title || '',
      category: preset.category || 'GENERAL',
      hsnCode: preset.hsnCode || '',
      description: preset.description || '',
      subSections:
        Array.isArray(preset.subSections) && preset.subSections.length > 0
          ? cloneSubSections(preset.subSections)
          : cloneSubSections(INITIAL_PRESET.subSections)
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanTitle = form.title.trim();
    if (cleanTitle.length < 2) {
      toast.error('Preset title is required (min 2 characters).');
      return;
    }
    const cleanSections = normalizeSubSections(form.subSections);
    if (cleanSections.length === 0) {
      toast.error('Add at least one technical specification section or row.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        category: (form.category || 'GENERAL').trim().toUpperCase(),
        hsnCode: form.hsnCode.trim(),
        description: form.description.trim(),
        subSections: cleanSections
      };

      if (editingId) {
        const updated = await productService.updateSpecPreset(editingId, payload);
        setPresets((prev) =>
          prev
            .map((p) => (String(p._id) === String(editingId) ? updated : p))
            .sort((a, b) => a.title.localeCompare(b.title))
        );
        toast.success(`Preset "${updated.title}" updated.`);
      } else {
        const created = await productService.createSpecPreset(payload);
        setPresets((prev) => {
          const rest = prev.filter((p) => String(p._id) !== String(created._id));
          return [...rest, created].sort((a, b) => a.title.localeCompare(b.title));
        });
        toast.success(`Preset "${created.title}" added to dropdown.`);
      }
      resetForm();
    } catch (err) {
      toast.error(err.message || 'Unable to save specification preset.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await productService.deleteSpecPreset(deleteTarget._id);
      setPresets((prev) => prev.filter((p) => String(p._id) !== String(deleteTarget._id)));
      if (String(editingId) === String(deleteTarget._id)) {
        resetForm();
      }
      toast.success(`Deleted preset "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Unable to delete preset.');
    } finally {
      setDeleting(false);
    }
  };

  if (isAllCompaniesMode) {
    return (
      <div className="master-page">
        <PageHeader
          title="Technical Spec Presets Master"
          subtitle="Select a company first to manage reusable SCREW / BARREL spec templates"
        />
        <CompanyScopePrompt moduleName="Technical Spec Presets Master" />
      </div>
    );
  }

  return (
    <div className="master-page">
      <PageHeader
        title="Technical Spec Presets Master"
        subtitle={`Reusable technical specification blocks loaded in Products & Quotations inside ${activeCompany?.name || 'Company'}`}
      />

      <div className="master-workspace">
        {(canAdd || (editingId && canEdit)) && (
          <form className="master-glass-card" onSubmit={handleSubmit}>
            <div className="master-card-head">
              <div>
                <h3 className="master-card-title">
                  {editingId ? 'Edit Spec Preset' : 'New Spec Preset'}
                </h3>
                <p className="master-card-subtitle">
                  Create reusable SCREW, BARREL, or custom technical groups.
                </p>
              </div>
              {editingId && (
                <Button type="button" size="sm" variant="ghost" icon={RotateCcw} onClick={resetForm}>
                  Reset
                </Button>
              )}
            </div>

            <FormInput
              name="presetTitle"
              label="Preset Title"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. 65MM Barrier Maddock Screw Set"
              required
            />

            <div className="master-grid-2">
              <FormInput
                name="presetCategory"
                label="Category Tag"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value.toUpperCase() }))
                }
                placeholder="e.g. SCREW BARREL"
              />

              <FormInput
                name="presetHsn"
                label="Default HSN"
                value={form.hsnCode}
                onChange={(e) => setForm((prev) => ({ ...prev, hsnCode: e.target.value }))}
                placeholder="e.g. 8477"
              />
            </div>

            <TechnicalSpecsBuilder
              compact
              subSections={form.subSections}
              onChange={(nextSub) => setForm((prev) => ({ ...prev, subSections: nextSub }))}
              title="Specification Groups & Rows"
            />

            <FormTextarea
              name="presetDesc"
              label="Notes (Optional)"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Optional description..."
              rows={2}
            />

            <div className="master-form-actions">
              <Button
                type="submit"
                icon={editingId ? Save : Plus}
                loading={saving}
              >
                {editingId ? 'Update Preset' : 'Save Spec Preset'}
              </Button>
            </div>
          </form>
        )}

        <section className="master-glass-card">
          <div className="master-toolbar">
            <div>
              <h3 className="master-card-title">Saved Presets ({filteredPresets.length})</h3>
              <p className="master-card-subtitle">
                Available in "Load Saved Technical Spec from Dropdown" across Product &amp; Quotation builders.
              </p>
            </div>
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search preset title or category..."
            />
          </div>

          {loading ? (
            <Loader label="Loading technical spec presets..." />
          ) : filteredPresets.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No specification presets found"
              description="Use the form on the left to add your first SCREW / BARREL preset template."
            />
          ) : (
            <div className="master-items-list">
              {filteredPresets.map((preset, idx) => {
                const sectionNames = (preset.subSections || [])
                  .map((s) => s.heading)
                  .filter(Boolean)
                  .join(', ');
                const rowCount = (preset.subSections || []).reduce(
                  (sum, s) => sum + (s.specs?.length || 0),
                  0
                );
                return (
                  <div
                    key={preset._id}
                    className={`master-item-row ${
                      String(editingId) === String(preset._id) ? 'is-editing' : ''
                    }`}
                  >
                    <div className="master-item-main">
                      <span className="master-item-index">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="master-item-meta">
                        <span className="master-item-label">{preset.title}</span>
                        <div className="master-item-badges">
                          {preset.category && <span className="master-pill">{preset.category}</span>}
                          {preset.hsnCode && (
                            <span className="master-pill is-muted">HSN: {preset.hsnCode}</span>
                          )}
                          <span className="master-pill is-muted">
                            {sectionNames || 'Custom'} · {rowCount} spec{rowCount === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="master-item-actions">
                      {canEdit && (
                        <button
                          type="button"
                          className="master-icon-btn"
                          onClick={() => handleStartEdit(preset)}
                          title="Edit preset"
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="master-icon-btn is-danger"
                          onClick={() => setDeleteTarget(preset)}
                          title="Delete preset"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Spec Preset"
        message={`Delete specification preset "${deleteTarget?.title}"? Quotations already created with these specs will keep their snapshot.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

