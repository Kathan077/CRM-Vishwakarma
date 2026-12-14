import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  LogOut,
  MessageCircle,
  Send,
  X
} from 'lucide-react';
import Button from '../common/Button.jsx';
import Loader from '../common/Loader.jsx';
import { ROLES } from '../../config/constants.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { quotationService } from '../../services/quotationService.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import { whatsappService } from '../../services/whatsappService.js';
import { formatDate, formatINR } from '../../utils/formatters.js';
import {
  WA_TEMPLATE_CATEGORIES,
  buildTemplateVariableMap,
  pickDefaultWhatsAppTemplate,
  renderWhatsAppTemplate,
  sortWhatsAppTemplates
} from '../../utils/whatsappTemplates.js';
import { WhatsAppConnectPanel, emitWhatsAppStatusChange } from './WhatsAppConnectModal.jsx';
import WhatsAppTemplateSelect from './WhatsAppTemplateSelect.jsx';
import './WhatsAppModal.css';

function buildDefaultMessage(quotation) {
  if (!quotation) return '';
  const companyName = quotation.companySnapshot?.name || 'Our Company';
  const customerName =
    quotation.customerSnapshot?.contactPerson ||
    quotation.customerSnapshot?.customerName ||
    'Sir/Madam';
  const docNo = quotation.customRefNo || quotation.quotationNumber;
  const gstSuffix = quotation.companySnapshot?.gstNumber
    ? ` (GSTIN: ${quotation.companySnapshot.gstNumber})`
    : '';

  return [
    `Hello ${customerName},`,
    `Greetings from *${companyName}*${gstSuffix}.`,
    `Please find attached your official Quotation PDF:`,
    `- *Quotation No:* ${docNo}`,
    `- *Date:* ${formatDate(quotation.quotationDate || quotation.createdAt)}`,
    `- *Total Amount (incl. GST):* INR ${Number(quotation.grandTotal || 0).toFixed(2)}`,
    quotation.validUntil ? `- *Valid Until:* ${formatDate(quotation.validUntil)}` : null,
    ``,
    `Kindly review the attached PDF and let us know for any queries.`
  ]
    .filter((line) => line !== null)
    .join('\n');
}

export default function WhatsAppSendModal({ open, quotation, onClose, onSent }) {
  const { user } = useAuth();
  const canManageConnection = [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(user?.role);
  const toast = useToast();
  const [waStatus, setWaStatus] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [mobileNumber, setMobileNumber] = useState('');
  const [message, setMessage] = useState('');
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [sending, setSending] = useState(false);
  const [openingFallback, setOpeningFallback] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const docRef = useMemo(() => {
    if (!quotation) return '';
    return quotation.customRefNo || quotation.quotationNumber || 'Quotation';
  }, [quotation]);

  const pdfFileName = useMemo(
    () => `${String(docRef).replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`,
    [docRef]
  );

  useEffect(() => {
    if (!open || !quotation) return;
    let cancelled = false;
    setMobileNumber(quotation.customerSnapshot?.mobileNumber || '');
    setMessage(buildDefaultMessage(quotation));
    setCheckingStatus(true);
    setLoadingTemplates(true);

    masterOptionService
      .listOptions(WA_TEMPLATE_CATEGORIES.QUOTATION)
      .then((res) => {
        if (cancelled) return;
        const parsed = sortWhatsAppTemplates(
          res?.grouped?.[WA_TEMPLATE_CATEGORIES.QUOTATION] || res?.items || []
        );
        setTemplates(parsed);
        const def = pickDefaultWhatsAppTemplate(parsed);
        setSelectedTemplateId(def?._id || '');
        if (def) {
          const vars = buildTemplateVariableMap(WA_TEMPLATE_CATEGORIES.QUOTATION, quotation);
          const rendered = renderWhatsAppTemplate(def.body, vars);
          if (rendered) setMessage(rendered);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTemplates([]);
          setSelectedTemplateId('');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTemplates(false);
      });

    whatsappService
      .getStatus()
      .then((data) => {
        if (cancelled) return;
        setWaStatus(data);
        emitWhatsAppStatusChange(data);
      })
      .catch(() => {
        if (!cancelled) setWaStatus({ status: 'DISCONNECTED', connected: false });
      })
      .finally(() => {
        if (!cancelled) setCheckingStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, quotation]);

  if (!open || !quotation) return null;

  const handleTemplateSelect = (tpl) => {
    setSelectedTemplateId(tpl._id);
    const vars = buildTemplateVariableMap(WA_TEMPLATE_CATEGORIES.QUOTATION, quotation);
    const rendered = renderWhatsAppTemplate(tpl.body, vars);
    if (rendered) setMessage(rendered);
  };

  const handleSendPdf = async () => {
    if (!mobileNumber.trim()) {
      toast.error('Please enter customer WhatsApp mobile number.');
      return;
    }
    setSending(true);
    try {
      const res = await quotationService.sendQuotationPdfOnWhatsApp(quotation._id, {
        mobileNumber: mobileNumber.trim(),
        message: message.trim()
      });
      toast.success(`Quotation PDF (${res.fileName}) sent to ${res.recipientPhone} on WhatsApp!`);
      onSent?.(res);
      onClose?.();
    } catch (err) {
      const msg = err.message || 'Failed to send Quotation PDF on WhatsApp.';
      toast.error(msg);
      if (err.statusCode === 409) {
        const refreshed = await whatsappService.getStatus().catch(() => null);
        if (refreshed) {
          setWaStatus(refreshed);
          emitWhatsAppStatusChange(refreshed);
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleFallbackShare = async () => {
    setOpeningFallback(true);
    try {
      const data = await quotationService.shareQuotationOnWhatsApp(quotation._id, {
        message: message.trim(),
        mobileNumber: mobileNumber.trim()
      });
      if (data.whatsappUrl) {
        window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
      toast.success('Opened WhatsApp link in a new tab.');
      onSent?.(data);
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Unable to generate WhatsApp link.');
    } finally {
      setOpeningFallback(false);
    }
  };

  const handleSwitchNumber = async () => {
    setDisconnecting(true);
    try {
      const data = await whatsappService.disconnect();
      setWaStatus(data);
      emitWhatsAppStatusChange(data);
    } catch (err) {
      toast.error(err.message || 'Unable to disconnect WhatsApp.');
    } finally {
      setDisconnecting(false);
    }
  };

  return createPortal(
    <div
      className="wa-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Send Quotation PDF on WhatsApp"
      onClick={(e) => {
        if (e.target === e.currentTarget && !sending) onClose?.();
      }}
    >
      <div className="wa-modal-card">
        <div className="wa-modal-head">
          <div className="wa-modal-head-left">
            <span className="wa-modal-icon">
              <MessageCircle size={20} />
            </span>
            <div>
              <h3>Send Quotation PDF on WhatsApp</h3>
              <p>
                {docRef} · {quotation.customerSnapshot?.customerName || 'Customer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="wa-modal-close"
            onClick={() => !sending && onClose?.()}
            aria-label="Close modal"
          >
            <X size={17} />
          </button>
        </div>

        <div className="wa-doc-preview">
          <div className="wa-doc-left">
            <span className="wa-doc-badge">
              <FileText size={18} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="wa-doc-title">{pdfFileName}</div>
              <div className="wa-doc-sub">
                Official 2-page A4 PDF will be attached automatically
              </div>
            </div>
          </div>
          <span className="wa-doc-amount">{formatINR(quotation.grandTotal)}</span>
        </div>

        {checkingStatus ? (
          <div style={{ padding: '26px 0' }}>
            <Loader label="Checking WhatsApp link status..." />
          </div>
        ) : !waStatus?.connected ? (
          <>
            <div className="wa-alert is-info">
              <span>
                {canManageConnection
                  ? `Scan the QR code below with the Central Office WhatsApp number. Once linked, the entire team can immediately auto-send ${pdfFileName}.`
                  : `Central Office WhatsApp is currently offline. Ask an Admin to link the office WhatsApp number from the top bar, or click Manual WhatsApp Link below to send ${pdfFileName}.`}
              </span>
            </div>

            {canManageConnection && (
              <WhatsAppConnectPanel
                active={open && !waStatus?.connected}
                onConnected={(nextStatus) => {
                  setWaStatus(nextStatus);
                  toast.success('Central Office WhatsApp linked! Click "Send PDF Now" to deliver.');
                }}
              />
            )}

            <WhatsAppTemplateSelect
              id="wa-quotation-template-offline"
              templates={templates}
              selectedId={selectedTemplateId}
              loading={loadingTemplates}
              onSelect={handleTemplateSelect}
            />

            <div className="wa-modal-footer">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={ExternalLink}
                loading={openingFallback}
                onClick={handleFallbackShare}
              >
                Use Manual WhatsApp Link Instead
              </Button>
              <div className="wa-footer-actions">
                <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                  Cancel
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="wa-connected-card">
              <div className="wa-connected-meta">
                <span className="wa-connected-check">
                  <CheckCircle2 size={18} />
                </span>
                <div>
                  <strong>
                    Office WhatsApp: {waStatus.displayName || 'Linked'}
                    {waStatus.phoneNumber ? ` (+${waStatus.phoneNumber})` : ''}
                  </strong>
                  <span>PDF will be sent automatically from the Central Office WhatsApp account</span>
                </div>
              </div>
              {canManageConnection && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={LogOut}
                  loading={disconnecting}
                  onClick={handleSwitchNumber}
                >
                  Switch
                </Button>
              )}
            </div>

            <div className="wa-form-group">
              <label htmlFor="wa-recipient-phone">Customer WhatsApp Number *</label>
              <input
                id="wa-recipient-phone"
                type="text"
                className="wa-input"
                placeholder="e.g. 9876543210 or +91 9876543210"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                disabled={sending}
              />
            </div>

            <WhatsAppTemplateSelect
              id="wa-quotation-template"
              templates={templates}
              selectedId={selectedTemplateId}
              loading={loadingTemplates}
              disabled={sending}
              onSelect={handleTemplateSelect}
            />

            <div className="wa-form-group">
              <label htmlFor="wa-pdf-caption">WhatsApp Message Caption</label>
              <textarea
                id="wa-pdf-caption"
                className="wa-textarea"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={sending}
              />
            </div>

            <div className="wa-modal-footer">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={ExternalLink}
                loading={openingFallback}
                disabled={sending}
                onClick={handleFallbackShare}
              >
                Manual Link
              </Button>
              <div className="wa-footer-actions">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={sending}
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  icon={Send}
                  loading={sending}
                  onClick={handleSendPdf}
                >
                  Send PDF Now
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

