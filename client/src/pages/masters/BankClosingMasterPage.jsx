import { useCallback, useEffect, useState } from 'react';
import {
  Landmark,
  MessageSquareQuote,
  Pencil,
  Plus,
  RotateCcw,
  Save,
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
import { ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import './MastersShared.css';

const EMPTY_BANK_FORM = {
  label: '',
  accountName: '',
  accountType: 'Current Account',
  bankName: '',
  branch: '',
  accountNumber: '',
  ifscCode: '',
  swiftCode: '',
  branchAddress: ''
};

function parseBankJson(raw) {
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export default function BankClosingMasterPage() {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { user } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canManage =
    [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.MANAGER].includes(user?.role) ||
    can(MODULES.QUOTATIONS, 'edit');

  const [activeTab, setActiveTab] = useState('BANK_DETAIL');
  const [bankOptions, setBankOptions] = useState([]);
  const [closingOptions, setClosingOptions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingBankId, setEditingBankId] = useState('');
  const [bankForm, setBankForm] = useState(EMPTY_BANK_FORM);
  const [savingBank, setSavingBank] = useState(false);

  const [editingCloseId, setEditingCloseId] = useState('');
  const [closeTitle, setCloseTitle] = useState('');
  const [closeBody, setCloseBody] = useState('');
  const [savingClose, setSavingClose] = useState(false);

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
      setBankOptions(data?.grouped?.BANK_DETAIL || []);
      setClosingOptions(data?.grouped?.CLOSING_NOTE || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load Bank & Closing presets.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, toast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const resetBankForm = () => {
    setEditingBankId('');
    setBankForm({
      ...EMPTY_BANK_FORM,
      accountName: activeCompany?.name || ''
    });
  };

  const handleLoadCompanyBank = () => {
    const b = activeCompany?.bankDetails || {};
    setBankForm({
      label: b.bankName ? `${b.bankName}${b.branch ? ` - ${b.branch}` : ''}` : 'Primary Bank',
      accountName: b.accountName || activeCompany?.name || '',
      accountType: b.accountType || 'Current Account',
      bankName: b.bankName || '',
      branch: b.branch || '',
      accountNumber: b.accountNumber || '',
      ifscCode: b.ifscCode || '',
      swiftCode: b.swiftCode || '',
      branchAddress: b.branchAddress || ''
    });
  };

  const handleEditBank = (item) => {
    const parsed = parseBankJson(item.value);
    setEditingBankId(item._id);
    setBankForm({
      label: item.label || '',
      accountName: parsed.accountName || '',
      accountType: parsed.accountType || 'Current Account',
      bankName: parsed.bankName || '',
      branch: parsed.branch || '',
      accountNumber: parsed.accountNumber || '',
      ifscCode: parsed.ifscCode || '',
      swiftCode: parsed.swiftCode || '',
      branchAddress: parsed.branchAddress || ''
    });
  };

  const handleSaveBank = async (e) => {
    e.preventDefault();
    const displayLabel =
      bankForm.label.trim() ||
      (bankForm.bankName.trim()
        ? `${bankForm.bankName.trim()}${bankForm.branch.trim() ? ` - ${bankForm.branch.trim()}` : ''}`
        : '');
    if (displayLabel.length < 2) {
      toast.error('Please enter a Display Label or Bank Name.');
      return;
    }
    if (!bankForm.bankName.trim() || !bankForm.accountNumber.trim()) {
      toast.error('Bank Name and Account No. are required.');
      return;
    }

    const payloadJson = JSON.stringify({
      accountName: bankForm.accountName.trim(),
      accountType: bankForm.accountType.trim() || 'Current Account',
      bankName: bankForm.bankName.trim(),
      branch: bankForm.branch.trim(),
      accountNumber: bankForm.accountNumber.trim(),
      ifscCode: bankForm.ifscCode.trim().toUpperCase(),
      swiftCode: bankForm.swiftCode.trim().toUpperCase(),
      branchAddress: bankForm.branchAddress.trim()
    });

    setSavingBank(true);
    try {
      if (editingBankId) {
        const updated = await masterOptionService.updateOption(
          editingBankId,
          displayLabel,
          payloadJson
        );
        setBankOptions((prev) =>
          prev
            .map((b) => (String(b._id) === String(editingBankId) ? updated : b))
            .sort((a, b) => a.label.localeCompare(b.label))
        );
        toast.success(`Bank "${updated.label}" updated.`);
      } else {
        const created = await masterOptionService.createOption(
          'BANK_DETAIL',
          displayLabel,
          payloadJson
        );
        setBankOptions((prev) =>
          [...prev, created].sort((a, b) => a.label.localeCompare(b.label))
        );
        toast.success(`Bank "${created.label}" added to Master!`);
      }
      resetBankForm();
    } catch (err) {
      toast.error(err.message || 'Unable to save bank details.');
    } finally {
      setSavingBank(false);
    }
  };

  const resetCloseForm = () => {
    setEditingCloseId('');
    setCloseTitle('');
    setCloseBody('');
  };

  const handleSaveClose = async (e) => {
    e.preventDefault();
    if (closeTitle.trim().length < 2 || closeBody.trim().length < 5) {
      toast.error('Enter both Closing Title and Closing Message text.');
      return;
    }
    setSavingClose(true);
    try {
      if (editingCloseId) {
        const updated = await masterOptionService.updateOption(
          editingCloseId,
          closeTitle.trim(),
          closeBody.trim()
        );
        setClosingOptions((prev) =>
          prev
            .map((c) => (String(c._id) === String(editingCloseId) ? updated : c))
            .sort((a, b) => a.label.localeCompare(b.label))
        );
        toast.success(`Closing preset "${updated.label}" updated.`);
      } else {
        const created = await masterOptionService.createOption(
          'CLOSING_NOTE',
          closeTitle.trim(),
          closeBody.trim()
        );
        setClosingOptions((prev) =>
          [...prev, created].sort((a, b) => a.label.localeCompare(b.label))
        );
        toast.success(`Closing preset "${created.label}" added to Master!`);
      }
      resetCloseForm();
    } catch (err) {
      toast.error(err.message || 'Unable to save closing message.');
    } finally {
      setSavingClose(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await masterOptionService.deleteOption(deleteTarget._id);
      if (deleteTarget.category === 'BANK_DETAIL') {
        setBankOptions((prev) => prev.filter((b) => String(b._id) !== String(deleteTarget._id)));
        if (String(editingBankId) === String(deleteTarget._id)) resetBankForm();
      } else {
        setClosingOptions((prev) => prev.filter((c) => String(c._id) !== String(deleteTarget._id)));
        if (String(editingCloseId) === String(deleteTarget._id)) resetCloseForm();
      }
      toast.success(`Removed "${deleteTarget.label}".`);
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
          title="Bank & Closing Master"
          subtitle="Select a company first to configure multiple Bank Details & Closing Notes for Quotations"
        />
        <CompanyScopePrompt moduleName="Bank & Closing Master" />
      </div>
    );
  }

  return (
    <div className="master-page">
      <PageHeader
        title="Bank & Closing Master"
        subtitle={`Configure multiple Bank Accounts & Closing Messages selectable via dropdown inside Quotations for ${activeCompany?.name || 'Company'}`}
      />

      <div className="master-tabs" role="tablist" aria-label="Bank and Closing Master tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'BANK_DETAIL'}
          className={`master-tab-btn ${activeTab === 'BANK_DETAIL' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('BANK_DETAIL')}
        >
          <Landmark size={15} />
          <span>Bank Details (Page 2)</span>
          <span className="master-tab-count">{bankOptions.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'CLOSING_NOTE'}
          className={`master-tab-btn ${activeTab === 'CLOSING_NOTE' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('CLOSING_NOTE')}
        >
          <MessageSquareQuote size={15} />
          <span>Closing Messages (Page 2)</span>
          <span className="master-tab-count">{closingOptions.length}</span>
        </button>
      </div>

      {activeTab === 'BANK_DETAIL' && (
        <div className="master-workspace">
          {canManage && (
            <form className="master-glass-card" onSubmit={handleSaveBank}>
              <div className="master-card-head">
                <div>
                  <h3 className="master-card-title">
                    {editingBankId ? 'Edit Bank Account' : 'Add Bank Account'}
                  </h3>
                  <p className="master-card-subtitle">
                    Appears in the Bank Details dropdown inside Quotation Builder.
                  </p>
                </div>
                {editingBankId ? (
                  <Button type="button" size="sm" variant="ghost" icon={RotateCcw} onClick={resetBankForm}>
                    Reset
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    icon={RotateCcw}
                    onClick={handleLoadCompanyBank}
                  >
                    Copy Company Bank
                  </Button>
                )}
              </div>

              <FormInput
                name="bankDisplayLabel"
                label="Dropdown Label"
                value={bankForm.label}
                onChange={(e) => setBankForm((p) => ({ ...p, label: e.target.value }))}
                placeholder="e.g. HDFC Bank - Vastral (5020...8921)"
                required
              />

              <div className="master-grid-2">
                <FormInput
                  name="bankBeneficiary"
                  label="Name of Beneficiary"
                  value={bankForm.accountName}
                  onChange={(e) => setBankForm((p) => ({ ...p, accountName: e.target.value }))}
                />
                <FormInput
                  name="bankAccType"
                  label="Types of Account"
                  value={bankForm.accountType}
                  onChange={(e) => setBankForm((p) => ({ ...p, accountType: e.target.value }))}
                />
                <FormInput
                  name="bankName"
                  label="Name of Bank"
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm((p) => ({ ...p, bankName: e.target.value }))}
                  required
                />
                <FormInput
                  name="bankBranch"
                  label="Branch"
                  value={bankForm.branch}
                  onChange={(e) => setBankForm((p) => ({ ...p, branch: e.target.value }))}
                />
                <FormInput
                  name="bankAccountNo"
                  label="Account No."
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm((p) => ({ ...p, accountNumber: e.target.value }))}
                  required
                />
                <FormInput
                  name="bankIfsc"
                  label="IFSC Code"
                  value={bankForm.ifscCode}
                  onChange={(e) =>
                    setBankForm((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))
                  }
                />
              </div>

              <FormInput
                name="bankSwift"
                label="SWIFT Code (Optional)"
                value={bankForm.swiftCode}
                onChange={(e) =>
                  setBankForm((p) => ({ ...p, swiftCode: e.target.value.toUpperCase() }))
                }
              />

              <FormTextarea
                name="bankBranchAddress"
                label="Branch Address"
                value={bankForm.branchAddress}
                onChange={(e) => setBankForm((p) => ({ ...p, branchAddress: e.target.value }))}
                rows={2}
              />

              <div className="master-form-actions">
                <Button type="submit" icon={editingBankId ? Save : Plus} loading={savingBank}>
                  {editingBankId ? 'Update Bank Account' : 'Add Bank Account'}
                </Button>
              </div>
            </form>
          )}

          <section className="master-glass-card">
            <div className="master-card-head">
              <div>
                <h3 className="master-card-title">Saved Bank Accounts ({bankOptions.length})</h3>
                <p className="master-card-subtitle">
                  Pick any saved Bank cleanly from a dropdown while generating Quotations &amp; PDFs.
                </p>
              </div>
            </div>

            {loading ? (
              <Loader label="Loading saved banks..." />
            ) : bankOptions.length === 0 ? (
              <EmptyState
                icon={Landmark}
                title="No Bank Accounts configured"
                description="Use the form on the left to add Bank accounts for Quotations."
              />
            ) : (
              <div className="master-items-list">
                {bankOptions.map((item, idx) => {
                  const bank = parseBankJson(item.value);
                  return (
                    <div
                      key={item._id}
                      className={`master-item-row ${
                        String(editingBankId) === String(item._id) ? 'is-editing' : ''
                      }`}
                    >
                      <div className="master-item-main">
                        <span className="master-item-index">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="master-item-meta">
                          <span className="master-item-label">{item.label}</span>
                          <div className="master-item-badges">
                            {bank.bankName && <span className="master-pill">{bank.bankName}</span>}
                            {bank.accountNumber && (
                              <span className="master-pill is-muted">A/C: {bank.accountNumber}</span>
                            )}
                            {bank.ifscCode && (
                              <span className="master-pill is-muted">IFSC: {bank.ifscCode}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {canManage && (
                        <div className="master-item-actions">
                          <button
                            type="button"
                            className="master-icon-btn"
                            onClick={() => handleEditBank(item)}
                            title="Edit bank"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="master-icon-btn is-danger"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete bank"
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

      {activeTab === 'CLOSING_NOTE' && (
        <div className="master-workspace">
          {canManage && (
            <form className="master-glass-card" onSubmit={handleSaveClose}>
              <div className="master-card-head">
                <div>
                  <h3 className="master-card-title">
                    {editingCloseId ? 'Edit Closing Message' : 'Add Closing Message'}
                  </h3>
                  <p className="master-card-subtitle">
                    Printed just above the signature block on Page 2 of Quotations.
                  </p>
                </div>
                {editingCloseId && (
                  <Button type="button" size="sm" variant="ghost" icon={RotateCcw} onClick={resetCloseForm}>
                    Reset
                  </Button>
                )}
              </div>

              <FormInput
                name="closeTitle"
                label="Template Title"
                value={closeTitle}
                onChange={(e) => setCloseTitle(e.target.value)}
                placeholder="e.g. Standard Valued Order Closing"
                required
              />

              <FormTextarea
                name="closeBody"
                label="Closing Message Text"
                value={closeBody}
                onChange={(e) => setCloseBody(e.target.value)}
                placeholder="We hope and trust that our offer is in line with your requirement..."
                rows={5}
                required
              />

              <div className="master-form-actions">
                <Button type="submit" icon={editingCloseId ? Save : Plus} loading={savingClose}>
                  {editingCloseId ? 'Update Closing Preset' : 'Add Closing Preset'}
                </Button>
              </div>
            </form>
          )}

          <section className="master-glass-card">
            <div className="master-card-head">
              <div>
                <h3 className="master-card-title">
                  Saved Closing Messages ({closingOptions.length})
                </h3>
                <p className="master-card-subtitle">
                  Selected directly from the Closing Message dropdown in Quotation Builder.
                </p>
              </div>
            </div>

            {loading ? (
              <Loader label="Loading closing presets..." />
            ) : closingOptions.length === 0 ? (
              <EmptyState
                icon={MessageSquareQuote}
                title="No Closing Messages yet"
                description="Add a closing note preset on the left."
              />
            ) : (
              <div className="master-items-list">
                {closingOptions.map((item, idx) => (
                  <div
                    key={item._id}
                    className={`master-item-row ${
                      String(editingCloseId) === String(item._id) ? 'is-editing' : ''
                    }`}
                  >
                    <div className="master-item-main">
                      <span className="master-item-index">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="master-item-meta">
                        <span className="master-item-label">{item.label}</span>
                        <span className="master-pill is-muted" style={{ maxWidth: '100%' }}>
                          {String(item.value || '').length > 100
                            ? `${String(item.value).slice(0, 100)}...`
                            : item.value}
                        </span>
                      </div>
                    </div>

                    {canManage && (
                      <div className="master-item-actions">
                        <button
                          type="button"
                          className="master-icon-btn"
                          onClick={() => {
                            setEditingCloseId(item._id);
                            setCloseTitle(item.label || '');
                            setCloseBody(item.value || '');
                          }}
                          title="Edit closing preset"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="master-icon-btn is-danger"
                          onClick={() => setDeleteTarget(item)}
                          title="Delete closing preset"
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
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Master Preset"
        message={`Remove "${deleteTarget?.label}" from Master? Existing Quotations will keep their saved details.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

