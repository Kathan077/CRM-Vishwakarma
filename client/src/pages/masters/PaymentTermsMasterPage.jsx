import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CreditCard,
  FileCheck2,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import {
  DEFAULT_COMMERCIAL_TERMS,
  DEFAULT_DELIVERY_TIME,
  ROLES
} from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { companyService } from '../../services/companyService.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import './MastersShared.css';

export default function PaymentTermsMasterPage() {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { user, refreshProfile } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canManageTerms =
    [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER].includes(user?.role) ||
    can(MODULES.QUOTATIONS, 'edit');
  const canEditCompanyDefaults =
    user?.role === ROLES.SUPER_ADMIN || can(MODULES.COMPANIES, 'edit');

  const [activeTab, setActiveTab] = useState('COMMERCIAL_TERM');
  const [paymentTerms, setPaymentTerms] = useState([]);
  const [commercialTemplates, setCommercialTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Payment Term Add / Edit
  const [newTerm, setNewTerm] = useState('');
  const [addingTerm, setAddingTerm] = useState(false);
  const [editingTermId, setEditingTermId] = useState('');
  const [editingTermLabel, setEditingTermLabel] = useState('');
  const [savingTermEdit, setSavingTermEdit] = useState(false);

  // Commercial T&C Multiple Template Add / Edit
  const [editingCommId, setEditingCommId] = useState('');
  const [commTitle, setCommTitle] = useState('');
  const [commBody, setCommBody] = useState('');
  const [savingComm, setSavingComm] = useState(false);

  // Delete confirm shared across both
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Company defaults
  const [defaultDeliveryTime, setDefaultDeliveryTime] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');
  const [savingDefaults, setSavingDefaults] = useState(false);

  const fetchAll = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await masterOptionService.listOptions();
      setPaymentTerms(data?.grouped?.PAYMENT_TERM || []);
      setCommercialTemplates(data?.grouped?.COMMERCIAL_TERM || []);
      setDefaultDeliveryTime(activeCompany.defaultDeliveryTime || DEFAULT_DELIVERY_TIME);
      setTermsAndConditions(activeCompany.termsAndConditions || DEFAULT_COMMERCIAL_TERMS);
    } catch (err) {
      toast.error(err.message || 'Unable to load master terms.');
    } finally {
      setLoading(false);
    }
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    activeCompany?.defaultDeliveryTime,
    activeCompany?.termsAndConditions,
    toast
  ]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleAddTerm = async (e) => {
    e.preventDefault();
    const clean = newTerm.trim();
    if (clean.length < 3) {
      toast.error('Enter at least 3 characters for Payment Term.');
      return;
    }
    setAddingTerm(true);
    try {
      const created = await masterOptionService.createOption('PAYMENT_TERM', clean);
      setPaymentTerms((prev) => [...prev, created]);
      setNewTerm('');
      toast.success('Payment term added to Quotation dropdown.');
    } catch (err) {
      toast.error(err.message || 'Unable to add payment term.');
    } finally {
      setAddingTerm(false);
    }
  };

  const handleSaveTermEdit = async () => {
    const clean = editingTermLabel.trim();
    if (!editingTermId || clean.length < 3) return;
    setSavingTermEdit(true);
    try {
      const updated = await masterOptionService.updateOption(editingTermId, clean);
      setPaymentTerms((prev) =>
        prev.map((item) => (String(item._id) === String(editingTermId) ? updated : item))
      );
      setEditingTermId('');
      setEditingTermLabel('');
      toast.success('Payment term updated.');
    } catch (err) {
      toast.error(err.message || 'Unable to update payment term.');
    } finally {
      setSavingTermEdit(false);
    }
  };

  const resetCommForm = () => {
    setEditingCommId('');
    setCommTitle('');
    setCommBody('');
  };

  const handleStartEditComm = (tpl) => {
    setEditingCommId(tpl._id);
    setCommTitle(tpl.label || '');
    setCommBody(tpl.value || '');
  };

  const handleSaveCommTemplate = async (e) => {
    e.preventDefault();
    const cleanTitle = commTitle.trim();
    const cleanBody = commBody.trim();
    if (cleanTitle.length < 2) {
      toast.error('Please enter a Template Name (min 2 characters).');
      return;
    }
    if (cleanBody.length < 10) {
      toast.error('Please enter the Commercial Terms & Conditions text.');
      return;
    }

    setSavingComm(true);
    try {
      if (editingCommId) {
        const updated = await masterOptionService.updateOption(
          editingCommId,
          cleanTitle,
          cleanBody
        );
        setCommercialTemplates((prev) =>
          prev
            .map((t) => (String(t._id) === String(editingCommId) ? updated : t))
            .sort((a, b) => a.label.localeCompare(b.label))
        );
        toast.success(`Template "${updated.label}" updated.`);
      } else {
        const created = await masterOptionService.createOption(
          'COMMERCIAL_TERM',
          cleanTitle,
          cleanBody
        );
        setCommercialTemplates((prev) =>
          [...prev, created].sort((a, b) => a.label.localeCompare(b.label))
        );
        toast.success(`Template "${created.label}" added to Commercial T&C Master!`);
      }
      resetCommForm();
    } catch (err) {
      toast.error(err.message || 'Unable to save T&C template.');
    } finally {
      setSavingComm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await masterOptionService.deleteOption(deleteTarget._id);
      if (deleteTarget.category === 'COMMERCIAL_TERM') {
        setCommercialTemplates((prev) =>
          prev.filter((item) => String(item._id) !== String(deleteTarget._id))
        );
        if (String(editingCommId) === String(deleteTarget._id)) resetCommForm();
      } else {
        setPaymentTerms((prev) =>
          prev.filter((item) => String(item._id) !== String(deleteTarget._id))
        );
      }
      toast.success('Removed successfully.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Unable to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveCompanyDefaults = async (e) => {
    e.preventDefault();
    if (!activeCompany?._id) return;
    setSavingDefaults(true);
    try {
      await companyService.updateCompany(activeCompany._id, {
        defaultDeliveryTime: defaultDeliveryTime.trim(),
        termsAndConditions: termsAndConditions.trim()
      });
      await refreshProfile?.();
      toast.success(`Default Delivery & Commercial T&C saved for ${activeCompany.name}.`);
    } catch (err) {
      toast.error(err.message || 'Unable to save default quotation terms.');
    } finally {
      setSavingDefaults(false);
    }
  };

  if (isAllCompaniesMode) {
    return (
      <div className="master-page">
        <PageHeader
          title="Payment & Terms Master"
          subtitle="Select a company first to configure Quotation payment & multiple commercial T&C templates"
        />
        <CompanyScopePrompt moduleName="Payment & Terms Master" />
      </div>
    );
  }

  return (
    <div className="master-page">
      <PageHeader
        title="Payment & Commercial Terms Master"
        subtitle={`Create multiple Commercial T&C templates & Payment Terms selectable in Quotations inside ${activeCompany?.name || 'Company'}`}
      />

      <div className="master-tabs" role="tablist" aria-label="Terms master sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'COMMERCIAL_TERM'}
          className={`master-tab-btn ${activeTab === 'COMMERCIAL_TERM' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('COMMERCIAL_TERM')}
        >
          <FileText size={15} />
          <span>Commercial T&amp;C Templates</span>
          <span className="master-tab-count">{commercialTemplates.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'PAYMENT_TERM'}
          className={`master-tab-btn ${activeTab === 'PAYMENT_TERM' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('PAYMENT_TERM')}
        >
          <CreditCard size={15} />
          <span>Payment Terms</span>
          <span className="master-tab-count">{paymentTerms.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'COMPANY_DEFAULTS'}
          className={`master-tab-btn ${activeTab === 'COMPANY_DEFAULTS' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('COMPANY_DEFAULTS')}
        >
          <Building2 size={15} />
          <span>Company Defaults</span>
        </button>
      </div>

      {activeTab === 'COMMERCIAL_TERM' && (
        <div className="master-workspace">
          {canManageTerms && (
            <form className="master-glass-card" onSubmit={handleSaveCommTemplate}>
              <div className="master-card-head">
                <div>
                  <h3 className="master-card-title">
                    {editingCommId ? 'Edit Commercial T&C Template' : 'New Commercial T&C Template'}
                  </h3>
                  <p className="master-card-subtitle">
                    Add unlimited templates (e.g. Domestic Machine, Spare Parts, Export L/C) to pick in Quotations.
                  </p>
                </div>
                {editingCommId ? (
                  <Button type="button" size="sm" variant="ghost" icon={RotateCcw} onClick={resetCommForm}>
                    Reset
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    icon={RotateCcw}
                    onClick={() => setCommBody(DEFAULT_COMMERCIAL_TERMS)}
                  >
                    Sample Text
                  </Button>
                )}
              </div>

              <FormInput
                name="commTitle"
                label="Template Title"
                value={commTitle}
                onChange={(e) => setCommTitle(e.target.value)}
                placeholder="e.g. Standard Domestic Machinery (Ex-Works)"
                required
              />

              <FormTextarea
                name="commBody"
                label="Terms & Conditions Body (Printed on Page 2)"
                value={commBody}
                onChange={(e) => setCommBody(e.target.value)}
                placeholder="Price: ...&#10;Packing Charge: ...&#10;Tax: ...&#10;Freight: ...&#10;Warranty: ..."
                rows={10}
                required
              />

              <div className="master-form-actions">
                <Button type="submit" icon={editingCommId ? Save : Plus} loading={savingComm}>
                  {editingCommId ? 'Update Template' : 'Add T&C Template'}
                </Button>
              </div>
            </form>
          )}

          <section className="master-glass-card">
            <div className="master-card-head">
              <div>
                <h3 className="master-card-title">
                  Saved Commercial T&amp;C Templates ({commercialTemplates.length})
                </h3>
                <p className="master-card-subtitle">
                  Appears in the Commercial Terms &amp; Conditions selection bar inside Quotation Builder.
                </p>
              </div>
            </div>

            {loading ? (
              <Loader label="Loading T&C templates..." />
            ) : commercialTemplates.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No Commercial T&C templates yet"
                description="Add multiple T&C templates using the form on the left so sales staff can switch between them in Quotations."
              />
            ) : (
              <div className="master-items-list">
                {commercialTemplates.map((tpl, idx) => {
                  const previewLine = String(tpl.value || '')
                    .split('\n')
                    .slice(0, 2)
                    .join(' · ');
                  const lineCount = String(tpl.value || '')
                    .split('\n')
                    .filter((l) => l.trim()).length;
                  return (
                    <div
                      key={tpl._id}
                      className={`master-item-row ${
                        String(editingCommId) === String(tpl._id) ? 'is-editing' : ''
                      }`}
                    >
                      <div className="master-item-main">
                        <span className="master-item-index">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="master-item-meta">
                          <span className="master-item-label">{tpl.label}</span>
                          <div className="master-item-badges">
                            <span className="master-pill">{lineCount} lines</span>
                            <span className="master-pill is-muted" style={{ maxWidth: '100%' }}>
                              {previewLine.length > 90 ? `${previewLine.slice(0, 90)}...` : previewLine}
                            </span>
                          </div>
                        </div>
                      </div>

                      {canManageTerms && (
                        <div className="master-item-actions">
                          <button
                            type="button"
                            className="master-icon-btn"
                            onClick={() => handleStartEditComm(tpl)}
                            title="Edit T&C template"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="master-icon-btn is-danger"
                            onClick={() => setDeleteTarget(tpl)}
                            title="Delete T&C template"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'PAYMENT_TERM' && (
        <div className="master-workspace master-workspace--single">
          <section className="master-glass-card">
            <div className="master-card-head">
              <div>
                <h3 className="master-card-title">Payment Terms Dropdown ({paymentTerms.length})</h3>
                <p className="master-card-subtitle">
                  Shown as preset options inside every new Quotation &amp; Proforma.
                </p>
              </div>
            </div>

            {canManageTerms && (
              <form className="master-add-row" onSubmit={handleAddTerm}>
                <input
                  type="text"
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  placeholder="e.g. 50% Advance & 50% against PI before dispatch"
                  className="master-input"
                />
                <Button type="submit" icon={Plus} loading={addingTerm} disabled={!newTerm.trim()}>
                  Add Term
                </Button>
              </form>
            )}

            {loading ? (
              <Loader label="Loading payment terms..." />
            ) : paymentTerms.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title="No payment terms yet"
                description="Add reusable payment terms above to use them in Quotations."
              />
            ) : (
              <div className="master-items-list">
                {paymentTerms.map((term, idx) => {
                  const isEditing = String(editingTermId) === String(term._id);
                  return (
                    <div
                      key={term._id}
                      className={`master-item-row ${isEditing ? 'is-editing' : ''}`}
                    >
                      <div className="master-item-main">
                        <span className="master-item-index">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editingTermLabel}
                            onChange={(e) => setEditingTermLabel(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveTermEdit();
                              } else if (e.key === 'Escape') {
                                setEditingTermId('');
                              }
                            }}
                            className="master-input"
                            autoFocus
                          />
                        ) : (
                          <span className="master-item-label">{term.label}</span>
                        )}
                      </div>

                      {canManageTerms && (
                        <div className="master-item-actions">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                className="master-icon-btn is-save"
                                onClick={handleSaveTermEdit}
                                disabled={savingTermEdit}
                                title="Save"
                              >
                                <Check size={15} />
                              </button>
                              <button
                                type="button"
                                className="master-icon-btn"
                                onClick={() => {
                                  setEditingTermId('');
                                  setEditingTermLabel('');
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
                                  setEditingTermId(term._id);
                                  setEditingTermLabel(term.label);
                                }}
                                title="Edit payment term"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="master-icon-btn is-danger"
                                onClick={() => setDeleteTarget(term)}
                                title="Delete payment term"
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
      )}

      {activeTab === 'COMPANY_DEFAULTS' && (
        <div className="master-workspace master-workspace--single">
          <form className="master-glass-card" onSubmit={handleSaveCompanyDefaults}>
            <div className="master-card-head">
              <div>
                <h3 className="master-card-title">Company Default Delivery &amp; Fallback T&amp;C</h3>
                <p className="master-card-subtitle">
                  Initial default values pre-filled when opening a new Quotation for {activeCompany?.name}.
                </p>
              </div>
              {canEditCompanyDefaults && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  icon={RotateCcw}
                  onClick={() => {
                    setDefaultDeliveryTime(DEFAULT_DELIVERY_TIME);
                    setTermsAndConditions(DEFAULT_COMMERCIAL_TERMS);
                  }}
                >
                  Load Standard Defaults
                </Button>
              )}
            </div>

            <FormInput
              name="defaultDeliveryTime"
              label="Default Delivery Time"
              value={defaultDeliveryTime}
              onChange={(e) => setDefaultDeliveryTime(e.target.value)}
              placeholder={DEFAULT_DELIVERY_TIME}
              disabled={!canEditCompanyDefaults}
            />

            <FormTextarea
              name="termsAndConditions"
              label="Default Commercial Terms & Conditions"
              value={termsAndConditions}
              onChange={(e) => setTermsAndConditions(e.target.value)}
              rows={10}
              disabled={!canEditCompanyDefaults}
            />

            {canEditCompanyDefaults && (
              <div className="master-form-actions">
                <Button type="submit" icon={Save} loading={savingDefaults}>
                  Save Company Defaults
                </Button>
              </div>
            )}
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.category === 'COMMERCIAL_TERM'
            ? 'Delete Commercial T&C Template'
            : 'Delete Payment Term'
        }
        message={`Remove "${deleteTarget?.label}" from Master? Existing Quotations keep their saved terms.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
