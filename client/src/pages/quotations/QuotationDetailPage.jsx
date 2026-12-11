import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  MessageCircle,
  PackageCheck,
  Pencil,
  Printer,
  RefreshCw,
  Upload,
  XCircle,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import Loader from '../../components/common/Loader.jsx';
import QuotationDocumentPreview from '../../components/quotations/QuotationDocumentPreview.jsx';
import WhatsAppSendModal from '../../components/whatsapp/WhatsAppSendModal.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { QUOTATION_STATUS_META } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { companyService } from '../../services/companyService.js';
import { quotationService } from '../../services/quotationService.js';
import { formatDateTime, formatINR } from '../../utils/formatters.js';
import './QuotationDetailPage.css';

export default function QuotationDetailPage() {
  const { params, navigate, notifySaved, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const { can } = usePermission();
  const toast = useToast();

  const canApprove = can(MODULES.QUOTATIONS, 'approve');
  const canEdit = can(MODULES.QUOTATIONS, 'edit');
  const canEditCompany = can(MODULES.COMPANIES, 'edit');

  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [zoom, setZoom] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 768
      ? Math.max(0.42, Number(((window.innerWidth - 52) / 794).toFixed(2)))
      : 0.88
  );
  const [waSendOpen, setWaSendOpen] = useState(false);

  const fetchQuotation = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await quotationService.getQuotation(id);
      setQuotation(data);
    } catch (err) {
      toast.error(err.message || 'Unable to load quotation details.');
      navigate(ROUTES.QUOTATIONS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, id, navigate, toast]);

  useEffect(() => {
    fetchQuotation();
  }, [fetchQuotation]);

  const handleDownloadPdf = async () => {
    if (!quotation) return;
    setBusyAction('pdf');
    try {
      await quotationService.downloadQuotationPdf(
        id,
        quotation.customRefNo || quotation.quotationNumber
      );
      toast.success('Official 2-page PDF downloaded.');
    } catch (err) {
      toast.error(err.message || 'Failed to generate PDF.');
    } finally {
      setBusyAction('');
    }
  };

  const handleWhatsAppShare = () => {
    if (!quotation) return;
    setWaSendOpen(true);
  };

  const handleApprove = async () => {
    setBusyAction('approve');
    try {
      await quotationService.approveQuotation(id);
      toast.success('Quotation approved.');
      notifySaved();
      fetchQuotation();
    } catch (err) {
      toast.error(err.message || 'Approval failed.');
    } finally {
      setBusyAction('');
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setBusyAction(nextStatus);
    try {
      await quotationService.updateQuotation(id, { status: nextStatus });
      toast.success(`Quotation marked as ${QUOTATION_STATUS_META[nextStatus]?.label || nextStatus}.`);
      notifySaved();
      fetchQuotation();
    } catch (err) {
      toast.error(err.message || 'Failed to update status.');
    } finally {
      setBusyAction('');
    }
  };

  const handleLogoDisplayChange = async (mode) => {
    setBusyAction('logo');
    try {
      const updated = await quotationService.updateQuotation(id, { logoDisplay: mode });
      setQuotation(updated);
      notifySaved();
      toast.success('Header logo display updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update logo option.');
    } finally {
      setBusyAction('');
    }
  };

  const handleUploadLogoHere = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeCompany?._id) return;
    setBusyAction('logoUpload');
    try {
      const updatedComp = await companyService.uploadLogo(activeCompany._id, file);
      const updatedQuote = await quotationService.updateQuotation(id, {
        logoPath: updatedComp.logoPath || '',
        logoDisplay: quotation?.companySnapshot?.logoDisplay === 'text' ? 'logo' : quotation?.companySnapshot?.logoDisplay || 'logo'
      });
      setQuotation(updatedQuote);
      notifySaved();
      toast.success('Company logo uploaded and updated on quotation.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to upload logo.');
    } finally {
      setBusyAction('');
    }
  };

  if (isAllCompaniesMode) {
    return (
      <div className="qdetail-page">
        <PageHeader title="Quotation Details" subtitle="Select a company to view quotation" />
        <CompanyScopePrompt moduleName="Quotations" />
      </div>
    );
  }

  if (loading || !quotation) {
    return <Loader label="Loading Quotation Cum Proforma Invoice..." />;
  }

  const statusMeta = QUOTATION_STATUS_META[quotation.status] || QUOTATION_STATUS_META.DRAFT;
  const displayNo = quotation.customRefNo || quotation.quotationNumber;

  return (
    <div className="qdetail-page">
      <div className="qdetail-no-print">
        <PageHeader
          title={`${displayNo} — ${quotation.customerSnapshot?.customerName || 'Quotation'}`}
          subtitle={`Created by ${quotation.createdByUser?.name || 'Team'} · Billing Total: ${formatINR(
            quotation.grandTotal
          )}`}
          actions={
            <div className="qdetail-header-actions">
              <Button
                size="sm"
                icon={Download}
                loading={busyAction === 'pdf'}
                onClick={handleDownloadPdf}
              >
                Download PDF
              </Button>

              {quotation.status !== 'REJECTED' && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={MessageCircle}
                  onClick={handleWhatsAppShare}
                >
                  WhatsApp PDF
                </Button>
              )}

              <Button
                size="sm"
                variant="secondary"
                icon={Printer}
                onClick={() => window.print()}
              >
                Print
              </Button>

              <PermissionGate module={MODULES.QUOTATIONS} action="add">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={RefreshCw}
                  onClick={() => navigate(`/quotations/new?reviseFrom=${id}`)}
                >
                  Re-Quote (RE)
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={PackageCheck}
                  onClick={() => navigate(`/quotations/new?reviseFrom=${id}&mode=bal`)}
                >
                  Balance PI (/BAL)
                </Button>
              </PermissionGate>

              <PermissionGate module={MODULES.QUOTATIONS} action="edit">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Pencil}
                  onClick={() => navigate(`/quotations/${id}/edit`)}
                >
                  Edit
                </Button>
              </PermissionGate>

              {quotation.status !== 'REJECTED' && can(MODULES.ORDERS, 'add') && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={PackageCheck}
                  onClick={() => navigate(`/orders/new?quotationId=${id}`)}
                >
                  Convert to Order
                </Button>
              )}

              <Button size="sm" variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.QUOTATIONS)}>
                Back
              </Button>
            </div>
          }
        />

        {/* Workflow & Status Strip */}
        <section className="qdetail-status-strip">
          <div className="qdetail-status-left">
            <span className={`qdetail-status-pill ${statusMeta.cls}`}>
              <span className="qdetail-status-dot" />
              <span>{statusMeta.label}</span>
            </span>

            <span className="qdetail-meta-chip">
              Recipient:{' '}
              <strong>
                {!quotation.customerId && quotation.leadId ? 'Lead' : 'Customer'}
              </strong>
            </span>

            {quotation.revisionType === 'BALANCE_PI' ? (
              <span className="qdetail-rev-badge">Balance PI (/BAL)</span>
            ) : Number(quotation.revisionNumber || 0) > 0 ? (
              <span className="qdetail-rev-badge">
                Revision RE-{quotation.revisionNumber}
              </span>
            ) : null}

            {quotation.approvedByUser && (
              <span className="qdetail-meta-chip">
                Approved by <strong>{quotation.approvedByUser.name}</strong> (
                {formatDateTime(quotation.approvedAt)})
              </span>
            )}

            {quotation.lastSharedWhatsAppAt && (
              <span className="qdetail-meta-chip">
                Last WhatsApp share: {formatDateTime(quotation.lastSharedWhatsAppAt)}
              </span>
            )}

            {Array.isArray(quotation.revisions) && quotation.revisions.length > 1 && (
              <div className="qdetail-revisions-strip">
                <span>Versions:</span>
                {quotation.revisions.map((rev) => (
                  <button
                    key={rev._id}
                    type="button"
                    className={`qdetail-rev-chip ${
                      String(rev._id) === String(quotation._id) ? 'is-current' : ''
                    }`}
                    onClick={() =>
                      String(rev._id) !== String(quotation._id) &&
                      navigate(`/quotations/${rev._id}`)
                    }
                  >
                    {rev.revisionType === 'BALANCE_PI'
                      ? '/BAL'
                      : rev.revisionNumber > 0
                        ? `RE-${rev.revisionNumber}`
                        : 'Original'}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="qdetail-workflow-actions">
            {canApprove && ['DRAFT', 'PENDING_APPROVAL'].includes(quotation.status) && (
              <Button
                size="sm"
                icon={CheckCircle2}
                loading={busyAction === 'approve'}
                onClick={handleApprove}
              >
                Approve Quotation
              </Button>
            )}

            {canEdit && ['APPROVED', 'SENT'].includes(quotation.status) && (
              <Button
                size="sm"
                variant="secondary"
                icon={CheckCircle2}
                loading={busyAction === 'ACCEPTED'}
                onClick={() => handleStatusChange('ACCEPTED')}
              >
                Mark Accepted
              </Button>
            )}

            {canApprove && quotation.status !== 'REJECTED' && quotation.status !== 'ACCEPTED' && (
              <Button
                size="sm"
                variant="ghost"
                icon={XCircle}
                className="qdetail-reject-btn"
                loading={busyAction === 'REJECTED'}
                onClick={() => handleStatusChange('REJECTED')}
              >
                Reject
              </Button>
            )}

            <div className="qdetail-logo-switch" title="Header Logo Display">
              {[
                { key: 'logo', label: 'Logo' },
                { key: 'both', label: 'Logo + Name' },
                { key: 'text', label: 'Name' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={!canEdit || busyAction === 'logo'}
                  className={`qdetail-logo-btn ${
                    (quotation.companySnapshot?.logoDisplay || 'logo') === opt.key ? 'is-active' : ''
                  }`}
                  onClick={() => handleLogoDisplayChange(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
              {canEditCompany && (
                <label className="qdetail-logo-upload">
                  <Upload size={12} />
                  <span>{busyAction === 'logoUpload' ? '...' : 'Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    hidden
                    disabled={busyAction === 'logoUpload'}
                    onChange={handleUploadLogoHere}
                  />
                </label>
              )}
            </div>

            <div className="qdetail-zoom-controls">
              <button
                type="button"
                className="qdetail-zoom-btn"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                aria-label="Zoom out"
              >
                <ZoomOut size={14} />
              </button>
              <span className="qdetail-zoom-val">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className="qdetail-zoom-btn"
                onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))}
                aria-label="Zoom in"
              >
                <ZoomIn size={14} />
              </button>
            </div>
          </div>
        </section>

        {quotation.notes && (
          <div className="qdetail-notes-banner">
            <strong>Internal Note:</strong> {quotation.notes}
          </div>
        )}
      </div>

      {/* Document Viewport */}
      <div className="qdetail-doc-viewport">
        <QuotationDocumentPreview quotation={quotation} zoom={zoom} showPageBreak />
      </div>

      <WhatsAppSendModal
        open={waSendOpen}
        quotation={quotation}
        onClose={() => setWaSendOpen(false)}
        onSent={fetchQuotation}
      />
    </div>
  );
}

