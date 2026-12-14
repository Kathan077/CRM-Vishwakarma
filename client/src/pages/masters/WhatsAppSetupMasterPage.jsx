import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle,
  MessageSquareText,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { WhatsAppConnectPanel } from '../../components/whatsapp/WhatsAppConnectModal.jsx';
import { ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import {
  WA_TEMPLATE_CATEGORIES,
  WA_TEMPLATE_PLACEHOLDERS,
  WA_TEMPLATE_TABS,
  serializeWhatsAppTemplateValue,
  sortWhatsAppTemplates
} from '../../utils/whatsappTemplates.js';
import './MastersShared.css';

export default function WhatsAppSetupMasterPage() {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { user } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canManageTemplates =
    [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER].includes(user?.role) ||
    can(MODULES.LEADS, 'edit') ||
    can(MODULES.QUOTATIONS, 'edit');

  const [activeTab, setActiveTab] = useState(WA_TEMPLATE_CATEGORIES.LEAD);
  const [groupedTemplates, setGroupedTemplates] = useState({
    WA_TEMPLATE_LEAD: [],
    WA_TEMPLATE_FOLLOWUP: [],
    WA_TEMPLATE_QUOTATION: []
  });
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchTemplates = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await masterOptionService.listOptions();
      const grouped = data?.grouped || {};
      setGroupedTemplates({
        WA_TEMPLATE_LEAD: sortWhatsAppTemplates(grouped.WA_TEMPLATE_LEAD || []),
        WA_TEMPLATE_FOLLOWUP: sortWhatsAppTemplates(grouped.WA_TEMPLATE_FOLLOWUP || []),
        WA_TEMPLATE_QUOTATION: sortWhatsAppTemplates(grouped.WA_TEMPLATE_QUOTATION || [])
      });
    } catch (err) {
      toast.error(err.message || 'Unable to load WhatsApp message formats.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, toast]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const activeTabMeta = useMemo(
    () => WA_TEMPLATE_TABS.find((t) => t.key === activeTab) || WA_TEMPLATE_TABS[0],
    [activeTab]
  );

  const currentList = groupedTemplates[activeTab] || [];
  const placeholders = WA_TEMPLATE_PLACEHOLDERS[activeTab] || [];
  const formRef = useRef(null);

  const resetForm = () => {
    setEditingId('');
    setTitle('');
    setBody('');
    setIsDefault(false);
  };

  const handleSwitchTab = (tabKey) => {
    setActiveTab(tabKey);
    resetForm();
  };

  const handleStartEdit = (tpl) => {
    setEditingId(tpl._id);
    setTitle(tpl.label);
    setBody(tpl.body);
    setIsDefault(Boolean(tpl.isDefault));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleInsertPlaceholder = (token) => {
    setBody((prev) => {
      if (!prev) return token;
      const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
      return `${prev}${needsSpace ? ' ' : ''}${token}`;
    });
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();

    if (cleanTitle.length < 2) {
      toast.error('Please enter a Template Name (e.g. Intro Offer, Follow-up Reminder).');
      return;
    }
    if (cleanBody.length < 5) {
      toast.error('Please enter the WhatsApp message body.');
      return;
    }

    const serializedValue = serializeWhatsAppTemplateValue({
      body: cleanBody,
      isDefault
    });

    setSaving(true);
    try {
      if (editingId) {
        await masterOptionService.updateOption(editingId, cleanTitle, serializedValue);
        toast.success(`"${cleanTitle}" template updated.`);
      } else {
        await masterOptionService.createOption(activeTab, cleanTitle, serializedValue);
        toast.success(`"${cleanTitle}" template added to ${activeTabMeta.label}.`);
      }
      resetForm();
      await fetchTemplates();
    } catch (err) {
      toast.error(err.message || 'Unable to save WhatsApp template.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetAsDefault = async (tpl) => {
    if (!canManageTemplates || tpl.isDefault) return;
    try {
      await masterOptionService.updateOption(
        tpl._id,
        tpl.label,
        serializeWhatsAppTemplateValue({ body: tpl.body, isDefault: true })
      );
      toast.success(`"${tpl.label}" set as Pre-Format Default.`);
      await fetchTemplates();
    } catch (err) {
      toast.error(err.message || 'Unable to set default template.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await masterOptionService.deleteOption(deleteTarget._id);
      if (String(editingId) === String(deleteTarget._id)) {
        resetForm();
      }
      toast.success(`Removed "${deleteTarget.label}".`);
      setDeleteTarget(null);
      await fetchTemplates();
    } catch (err) {
      toast.error(err.message || 'Unable to delete template.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="master-page">
      <PageHeader
        title="WhatsApp Master Setup"
        subtitle="Manage pre-formatted WhatsApp messages for Leads, Follow-Ups & Quotations (synced across Web & Mobile APK)"
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt moduleName="WhatsApp Message Templates" />
      ) : (
        <>
          <div className="master-tabs" role="tablist" aria-label="WhatsApp Message Template Modules">
            {WA_TEMPLATE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`master-tab-btn ${activeTab === tab.key ? 'is-active' : ''}`}
                onClick={() => handleSwitchTab(tab.key)}
              >
                <MessageSquareText size={15} />
                <span>{tab.label}</span>
                <span className="master-tab-count">
                  {(groupedTemplates[tab.key] || []).length}
                </span>
              </button>
            ))}
          </div>

          <div className="master-workspace">
            {canManageTemplates && (
              <form ref={formRef} className="master-glass-card" onSubmit={handleSaveTemplate}>
                <div className="master-card-head">
                  <div>
                    <h3 className="master-card-title">
                      {editingId
                        ? `Edit ${activeTabMeta.shortLabel} Message`
                        : `Add ${activeTabMeta.shortLabel} Message`}
                    </h3>
                    <p className="master-card-subtitle">{activeTabMeta.description}</p>
                  </div>
                  {editingId && (
                    <Button type="button" size="sm" variant="ghost" icon={RotateCcw} onClick={resetForm}>
                      Cancel
                    </Button>
                  )}
                </div>

                <FormInput
                  name="waTemplateTitle"
                  label="Template Name (Dropdown Label)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`e.g. ${activeTabMeta.shortLabel} Quick Intro`}
                  required
                />

                <FormTextarea
                  name="waTemplateBody"
                  label="WhatsApp Message Format"
                  rows={7}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your WhatsApp message here. Tap placeholders below to auto-insert customer & document details..."
                  required
                />

                <div className="master-wa-chips">
                  <span className="master-wa-chips-label">Insert Field:</span>
                  {placeholders.map((p) => (
                    <button
                      key={p.token}
                      type="button"
                      className="master-wa-chip"
                      onClick={() => handleInsertPlaceholder(p.token)}
                      title={`Insert ${p.token}`}
                    >
                      + {p.label}
                    </button>
                  ))}
                </div>

                <label className="master-wa-check">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                  />
                  <span>Set as Default Pre-Format (auto-selected in dropdown)</span>
                </label>

                <div className="master-form-actions">
                  <Button type="submit" icon={editingId ? Save : Plus} loading={saving}>
                    {editingId ? 'Save Changes' : 'Add Message Format'}
                  </Button>
                </div>
              </form>
            )}

            <section className="master-glass-card">
              <div className="master-card-head">
                <div>
                  <h3 className="master-card-title">
                    Saved {activeTabMeta.label} ({currentList.length})
                  </h3>
                  <p className="master-card-subtitle">
                    Available immediately in the WhatsApp dropdown on both Web CRM & Mobile App.
                  </p>
                </div>
              </div>

              {loading ? (
                <Loader label="Loading WhatsApp templates..." />
              ) : currentList.length === 0 ? (
                <EmptyState
                  title={`No ${activeTabMeta.label} yet`}
                  description="Add one using the form on the left to populate your WhatsApp dropdown."
                />
              ) : (
                <div className="master-list-stack">
                  {currentList.map((tpl) => (
                    <div key={tpl._id} className="master-item-row">
                      <div className="master-item-meta">
                        <div className="master-item-badges">
                          <span className="master-item-title">{tpl.label}</span>
                          {tpl.isDefault && (
                            <span className="master-pill is-default">Pre-Format Default</span>
                          )}
                        </div>
                        <p className="master-wa-body-preview">{tpl.body}</p>
                      </div>

                      {canManageTemplates && (
                        <div className="master-item-actions">
                          {!tpl.isDefault && (
                            <button
                              type="button"
                              className="master-icon-btn is-save"
                              title="Set as Default Pre-Format"
                              onClick={() => handleSetAsDefault(tpl)}
                            >
                              <Star size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="master-icon-btn"
                            title="Edit Template"
                            onClick={() => handleStartEdit(tpl)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="master-icon-btn is-danger"
                            title="Delete Template"
                            onClick={() => setDeleteTarget(tpl)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <div className="master-workspace master-workspace--single">
        <section className="master-glass-card">
          <div className="master-card-head">
            <div>
              <h3 className="master-card-title">Central Office WhatsApp Session</h3>
              <p className="master-card-subtitle">
                Scan the QR code once as Admin / Super Admin — all team members can then dispatch quotation PDFs with 1 click.
              </p>
            </div>
            <span className="master-pill">
              <MessageCircle size={12} style={{ marginRight: 5 }} />
              Official Baileys Session
            </span>
          </div>

          <WhatsAppConnectPanel active />
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete WhatsApp Template?"
        message={`Remove "${deleteTarget?.label}" from ${activeTabMeta.label}? It will no longer appear in Web or Mobile dropdowns.`}
        confirmLabel="Delete Template"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
