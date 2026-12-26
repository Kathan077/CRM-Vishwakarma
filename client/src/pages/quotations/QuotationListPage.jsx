import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import WhatsAppSendModal from '../../components/whatsapp/WhatsAppSendModal.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { QUOTATION_STATUSES, QUOTATION_STATUS_META } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { quotationService } from '../../services/quotationService.js';
import { formatDate, formatINR } from '../../utils/formatters.js';
import './QuotationListPage.css';

export default function QuotationListPage() {
  const navigate = useNavigate();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const canApprove = can(MODULES.QUOTATIONS, 'approve');
  const canDelete = can(MODULES.QUOTATIONS, 'delete');

  const [quotations, setQuotations] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState(null);
  const [waSendTarget, setWaSendTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, activeCompany?._id]);

  const fetchQuotations = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setQuotations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter) params.status = statusFilter;

      const data = await quotationService.listQuotations(params);
      setQuotations(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load quotations.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, page, debouncedSearch, statusFilter, toast]);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  const handleDownloadPdf = async (q) => {
    setBusyId(q._id);
    try {
      await quotationService.downloadQuotationPdf(q._id, q.customRefNo || q.quotationNumber);
      toast.success(`Downloaded PDF for ${q.customRefNo || q.quotationNumber}.`);
    } catch (err) {
      toast.error(err.message || 'Failed to generate PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWhatsAppShare = (q) => {
    setWaSendTarget(q);
  };

  const handleApprove = async (q) => {
    setBusyId(q._id);
    try {
      await quotationService.approveQuotation(q._id);
      toast.success(`Quotation ${q.quotationNumber} approved.`);
      fetchQuotations();
    } catch (err) {
      toast.error(err.message || 'Unable to approve quotation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await quotationService.deleteQuotation(deleteTarget._id);
      toast.success(`Quotation ${deleteTarget.quotationNumber} deleted.`);
      setDeleteTarget(null);
      fetchQuotations();
    } catch (err) {
      toast.error(err.message || 'Unable to delete quotation.');
    } finally {
      setDeleting(false);
    }
  };

  const statusOptions = useMemo(
    () => [
      { value: '', label: 'All Statuses' },
      ...QUOTATION_STATUSES.map((st) => ({
        value: st,
        label: QUOTATION_STATUS_META[st]?.label || st,
        dotColor: QUOTATION_STATUS_META[st]?.dotColor
      }))
    ],
    []
  );

  const hasFilters = Boolean(debouncedSearch.trim() || statusFilter);

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setPage(1);
  };

  return (
    <div className="quotations-page">
      <PageHeader
        title="Quotations & Proforma Invoices"
        subtitle={
          isAllCompaniesMode
            ? 'GST quotations, official 2-page PDFs & WhatsApp sharing'
            : `Create, approve, print & share proforma quotations inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          !isAllCompaniesMode && (
            <PermissionGate module={MODULES.QUOTATIONS} action="add">
              <Button icon={Plus} onClick={() => navigate(ROUTES.QUOTATIONS_NEW)}>
                Create Quotation
              </Button>
            </PermissionGate>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Quotations"
          description="Quotations automatically stamp the active company's GSTIN, logo, bank details, and commercial terms. Select a company below."
        />
      ) : (
        <>
          <section className="quotations-toolbar-card" aria-label="Filter quotations">
            <div className="quotations-toolbar-search">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search quote #, customer name, or mobile..."
              />
            </div>

            <span className="quotations-toolbar-divider" aria-hidden="true" />

            <div className="quotations-toolbar-filters">
              <GlassSelect
                icon={Activity}
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                align="right"
                ariaLabel="Filter by quotation status"
              />

              {hasFilters ? (
                <button type="button" className="quotations-reset-pill" onClick={clearFilters}>
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="quotations-count-badge">
                  {meta.total} {meta.total === 1 ? 'quotation' : 'quotations'}
                </span>
              )}
            </div>
          </section>

          <section className="quotations-table-card">
            {loading ? (
              <div className="quotations-loader-wrap">
                <Loader label="Loading quotations..." />
              </div>
            ) : quotations.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={hasFilters ? 'No matching quotations found' : 'No quotations created yet'}
                description={
                  hasFilters
                    ? 'Clear your search or status filter to view all quotations.'
                    : 'Build your first Quotation Cum Proforma Invoice with live preview and instant PDF download.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : (
                    <PermissionGate module={MODULES.QUOTATIONS} action="add">
                      <Button icon={Plus} onClick={() => navigate(ROUTES.QUOTATIONS_NEW)}>
                        Create First Quotation
                      </Button>
                    </PermissionGate>
                  )
                }
              />
            ) : (
              <>
                <div className="quotations-table-scroll">
                  <table className="quotations-table">
                    <thead>
                      <tr>
                        <th>Ref / Quote No.</th>
                        <th>Consignee (Buyer)</th>
                        <th>Items & Tax</th>
                        <th>Billing Total</th>
                        <th>Status</th>
                        <th className="quotations-col-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quotations.map((q) => {
                        const statusInfo =
                          QUOTATION_STATUS_META[q.status] || QUOTATION_STATUS_META.DRAFT;
                        const isPendingApproval =
                          q.status === 'DRAFT' || q.status === 'PENDING_APPROVAL';

                        return (
                          <tr key={q._id}>
                            <td>
                              <div className="quote-ref-cell">
                                <div className="quote-num-row">
                                  <button
                                    type="button"
                                    className="quote-num-link"
                                    onClick={() => navigate(`/quotations/${q._id}`)}
                                  >
                                    {q.customRefNo || q.quotationNumber}
                                  </button>
                                  {q.revisionType === 'BALANCE_PI' ? (
                                    <span className="quote-rev-badge">/BAL</span>
                                  ) : Number(q.revisionNumber || 0) > 0 ? (
                                    <span className="quote-rev-badge">RE-{q.revisionNumber}</span>
                                  ) : null}
                                </div>
                                <span className="quote-date-sub">
                                  {formatDate(q.quotationDate || q.createdAt)} ·{' '}
                                  {q.createdByUser?.name || 'Team'}
                                </span>
                              </div>
                            </td>

                            <td>
                              <div className="quote-buyer-cell">
                                <div className="quote-buyer-title-row">
                                  <strong>{q.customerSnapshot?.customerName || 'Buyer'}</strong>
                                  <span
                                    className={`quote-recipient-tag ${
                                      !q.customerId && q.leadId ? 'is-lead' : 'is-customer'
                                    }`}
                                  >
                                    {!q.customerId && q.leadId ? 'Lead' : 'Customer'}
                                  </span>
                                </div>
                                <span>
                                  {q.customerSnapshot?.contactPerson} ·{' '}
                                  {q.customerSnapshot?.mobileNumber}
                                </span>
                              </div>
                            </td>

                            <td>
                              <div className="quote-tax-cell">
                                <span>
                                  {q.items?.length || 0}{' '}
                                  {(q.items?.length || 0) === 1 ? 'item' : 'items'}
                                </span>
                                <span className="quote-gst-mode">
                                  {q.isInterState ? 'IGST' : 'CGST + SGST'} ·{' '}
                                  {formatINR(q.totalGst)}
                                </span>
                              </div>
                            </td>

                            <td>
                              <div className="quote-amount-cell">
                                <strong>{formatINR(q.grandTotal)}</strong>
                                {Number(q.packingAmount || 0) > 0 && (
                                  <span>Incl. P&amp;F {formatINR(q.packingAmount)}</span>
                                )}
                              </div>
                            </td>

                            <td>
                              <span className={`quote-status-pill ${statusInfo.cls}`}>
                                <span className="quote-status-dot" />
                                <span>{statusInfo.label}</span>
                              </span>
                            </td>

                            <td className="quotations-col-actions">
                              <div className="quote-row-actions">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={Eye}
                                  onClick={() => navigate(`/quotations/${q._id}`)}
                                  title="Open document preview"
                                  aria-label={`View ${q.quotationNumber}`}
                                />

                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={Download}
                                  loading={busyId === q._id}
                                  onClick={() => handleDownloadPdf(q)}
                                  title="Download A4 PDF"
                                  aria-label={`Download PDF for ${q.quotationNumber}`}
                                />

                                {q.status !== 'REJECTED' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={MessageCircle}
                                    className="quote-wa-btn"
                                    onClick={() => handleWhatsAppShare(q)}
                                    title="Send Quotation PDF on WhatsApp"
                                    aria-label={`Send ${q.quotationNumber} on WhatsApp`}
                                  />
                                )}

                                {canApprove && isPendingApproval && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={CheckCircle2}
                                    onClick={() => handleApprove(q)}
                                    title="Approve quotation"
                                    aria-label={`Approve ${q.quotationNumber}`}
                                  />
                                )}

                                <PermissionGate module={MODULES.QUOTATIONS} action="add">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={RefreshCw}
                                    onClick={() => navigate(`/quotations/new?reviseFrom=${q._id}`)}
                                    title="Create Re-Quotation (RE) revision"
                                    aria-label={`Create RE revision from ${q.quotationNumber}`}
                                  />
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={FileText}
                                    onClick={() => navigate(`/quotations/new?reviseFrom=${q._id}&mode=bal`)}
                                    title="Create Balance Proforma Invoice (/BAL)"
                                    aria-label={`Create BAL invoice from ${q.quotationNumber}`}
                                  />
                                </PermissionGate>

                                <PermissionGate module={MODULES.QUOTATIONS} action="edit">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => navigate(`/quotations/${q._id}/edit`)}
                                    title="Edit quotation"
                                    aria-label={`Edit ${q.quotationNumber}`}
                                  />
                                </PermissionGate>

                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Trash2}
                                    className="quote-delete-btn"
                                    onClick={() => setDeleteTarget(q)}
                                    title="Delete quotation"
                                    aria-label={`Delete ${q.quotationNumber}`}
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

                <div className="quotations-pagination-wrap">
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
        title={`Delete Quotation ${deleteTarget?.customRefNo || deleteTarget?.quotationNumber}?`}
        message="This quotation will be permanently removed."
        confirmLabel="Delete Quotation"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <WhatsAppSendModal
        open={Boolean(waSendTarget)}
        quotation={waSendTarget}
        onClose={() => setWaSendTarget(null)}
        onSent={fetchQuotations}
      />
    </div>
  );
}

