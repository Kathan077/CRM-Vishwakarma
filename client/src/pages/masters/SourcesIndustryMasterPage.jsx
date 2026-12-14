import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Factory, Megaphone, Pencil, Plus, Trash2, X } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import './MastersShared.css';

const TABS = [
  {
    key: 'CONTACT_SOURCE',
    label: 'Sources (Contacts & Leads)',
    buttonLabel: 'Add Source',
    icon: Megaphone,
    placeholder: 'e.g. Mumbai PlastIndia Expo, Channel Partner, Google Ads...',
    description:
      'Single unified source master used across Contacts, Leads, and Sales Reports. Adding, renaming, or removing updates both Contacts & Leads together.'
  },
  {
    key: 'INDUSTRY_TYPE',
    label: 'Industry (Contacts & Leads)',
    buttonLabel: 'Add Industry',
    icon: Factory,
    placeholder: 'e.g. Multilayer Blown Film, Drip Irrigation...',
    description:
      'Single unified Industry Type list shared across Contacts, Leads, and Sales Reports.'
  }
];

export default function SourcesIndustryMasterPage() {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { user } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canManage =
    [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER].includes(user?.role) ||
    can(MODULES.CONTACTS, 'edit') ||
    can(MODULES.LEADS, 'edit');

  const [activeTab, setActiveTab] = useState('CONTACT_SOURCE');
  const [grouped, setGrouped] = useState({
    CONTACT_SOURCE: [],
    INDUSTRY_TYPE: []
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState('');
  const [editingLabel, setEditingLabel] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await masterOptionService.listOptions();
      setGrouped({
        CONTACT_SOURCE: data?.grouped?.CONTACT_SOURCE || [],
        INDUSTRY_TYPE: data?.grouped?.INDUSTRY_TYPE || []
      });
    } catch (err) {
      toast.error(err.message || 'Unable to load master options.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, toast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const currentTabMeta = TABS.find((t) => t.key === activeTab) || TABS[0];
  const currentList = grouped[activeTab] || [];

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currentList;
    return currentList.filter((item) => item.label.toLowerCase().includes(q));
  }, [currentList, search]);

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = newLabel.trim();
    if (!clean) return;
    setAdding(true);
    try {
      const created = await masterOptionService.createOption(activeTab, clean);
      setGrouped((prev) => ({
        ...prev,
        [activeTab]: [...(prev[activeTab] || []), created].sort((a, b) =>
          a.label.localeCompare(b.label)
        )
      }));
      setNewLabel('');
      toast.success(`Added "${created.label}" to ${currentTabMeta.label}.`);
    } catch (err) {
      toast.error(err.message || 'Could not add option.');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async () => {
    const clean = editingLabel.trim();
    if (!editingId || !clean) return;
    setSavingEdit(true);
    try {
      const updated = await masterOptionService.updateOption(editingId, clean);
      setGrouped((prev) => ({
        ...prev,
        [activeTab]: (prev[activeTab] || [])
          .map((item) => (String(item._id) === String(editingId) ? updated : item))
          .sort((a, b) => a.label.localeCompare(b.label))
      }));
      setEditingId('');
      setEditingLabel('');
      toast.success(`Updated to "${updated.label}".`);
    } catch (err) {
      toast.error(err.message || 'Could not update option.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await masterOptionService.deleteOption(deleteTarget._id);
      setGrouped((prev) => ({
        ...prev,
        [activeTab]: (prev[activeTab] || []).filter(
          (item) => String(item._id) !== String(deleteTarget._id)
        )
      }));
      toast.success(`Removed "${deleteTarget.label}".`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete option.');
    } finally {
      setDeleting(false);
    }
  };

  if (isAllCompaniesMode) {
    return (
      <div className="master-page">
        <PageHeader
          title="Sources & Industry Master"
          subtitle="Select a company first to manage Contacts & Leads dropdown options"
        />
        <CompanyScopePrompt moduleName="Sources & Industry Master" />
      </div>
    );
  }

  return (
    <div className="master-page">
      <PageHeader
        title="Sources & Industry Master"
        subtitle={`Unified Sources (Contacts & Leads) and Industry (Contacts & Leads) inside ${activeCompany?.name || 'Company'}`}
      />

      <div className="master-workspace master-workspace--single">
        <section className="master-glass-card">
          <div className="master-tabs" role="tablist" aria-label="Master option categories">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                className={`master-tab-btn ${activeTab === key ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveTab(key);
                  setSearch('');
                  setEditingId('');
                }}
              >
                <Icon size={15} />
                <span>{label}</span>
                <span className="master-tab-count">{(grouped[key] || []).length}</span>
              </button>
            ))}
          </div>

          <div className="master-toolbar">
            <div>
              <h3 className="master-card-title">{currentTabMeta.label}</h3>
              <p className="master-card-subtitle">{currentTabMeta.description}</p>
            </div>
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder={`Filter ${currentTabMeta.label.toLowerCase()}...`}
            />
          </div>

          {canManage && (
            <form className="master-add-row" onSubmit={handleAdd}>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={currentTabMeta.placeholder}
                className="master-input"
              />
              <Button type="submit" icon={Plus} loading={adding} disabled={!newLabel.trim()}>
                {currentTabMeta.buttonLabel}
              </Button>
            </form>
          )}

          {loading ? (
            <Loader label="Loading master options..." />
          ) : filteredList.length === 0 ? (
            <EmptyState
              icon={currentTabMeta.icon}
              title={`No ${currentTabMeta.label} found`}
              description="Add a new item above or clear the search filter."
            />
          ) : (
            <div className="master-items-list">
              {filteredList.map((item, idx) => {
                const isEditing = String(editingId) === String(item._id);
                return (
                  <div
                    key={item._id}
                    className={`master-item-row ${isEditing ? 'is-editing' : ''}`}
                  >
                    <div className="master-item-main">
                      <span className="master-item-index">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingLabel}
                          onChange={(e) => setEditingLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEdit();
                            } else if (e.key === 'Escape') {
                              setEditingId('');
                            }
                          }}
                          className="master-input"
                          autoFocus
                        />
                      ) : (
                        <span className="master-item-label">{item.label}</span>
                      )}
                    </div>

                    {canManage && (
                      <div className="master-item-actions">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="master-icon-btn is-save"
                              onClick={handleSaveEdit}
                              disabled={savingEdit}
                              title="Save changes"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              className="master-icon-btn"
                              onClick={() => {
                                setEditingId('');
                                setEditingLabel('');
                              }}
                              title="Cancel"
                            >
                              <X size={15} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="master-icon-btn"
                              onClick={() => {
                                setEditingId(item._id);
                                setEditingLabel(item.label);
                              }}
                              title="Rename option"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="master-icon-btn is-danger"
                              onClick={() => setDeleteTarget(item)}
                              title="Delete option"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Master Option"
        message={`Remove "${deleteTarget?.label}" from ${currentTabMeta.label}? Existing saved Contacts or Leads will keep their historical value.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
