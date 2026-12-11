import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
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
import { reportService } from '../../services/reportService.js';
import { whatsappService } from '../../services/whatsappService.js';
import { WhatsAppConnectPanel, emitWhatsAppStatusChange } from '../whatsapp/WhatsAppConnectModal.jsx';
import '../whatsapp/WhatsAppModal.css';

export default function ReportWhatsAppModal({
  open,
  reportType = 'company',
  reportTitle = 'Executive Report',
  dateParams = {},
  extraParams = {},
  customerId = '',
  defaultMobile = '',
  companyName = 'Vishwakarma CRM',
  onClose
}) {
  const { user } = useAuth();
  const canManageConnection = [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(user?.role);
  const toast = useToast();
  const [waStatus, setWaStatus] = useState(null);
  const [checking, setChecking] = useState(true);
  const [mobileNumber, setMobileNumber] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMobileNumber(defaultMobile || '');
    setMessage(
      `Hello,\nPlease find attached *${reportTitle}* from *${companyName}*.`
    );
    setChecking(true);

    whatsappService
      .getStatus()
      .then((data) => {
        setWaStatus(data);
        emitWhatsAppStatusChange(data);
      })
      .catch(() => {
        setWaStatus({ status: 'DISCONNECTED', connected: false });
      })
      .finally(() => setChecking(false));
  }, [open, reportTitle, defaultMobile, companyName]);

  if (!open) return null;

  const handleSend = async () => {
    if (!mobileNumber.trim()) {
      toast.error('Please enter a WhatsApp mobile number.');
      return;
    }
    setSending(true);
    try {
      const res = await reportService.sendReportPdfOnWhatsApp({
        reportType,
        fromDate: dateParams.fromDate || '',
        toDate: dateParams.toDate || '',
        customerId: customerId || '',
        ...extraParams,
        mobileNumber: mobileNumber.trim(),
        message: message.trim()
      });
      toast.success(`Report PDF (${res.fileName}) sent to ${res.recipientPhone} on WhatsApp!`);
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Unable to send report PDF on WhatsApp.');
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
      aria-label="Send Report PDF on WhatsApp"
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
              <h3>Send Report PDF on WhatsApp</h3>
              <p>
                {reportTitle} · {companyName}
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
              <div className="wa-doc-title">vishwakarma-{reportType}-report.pdf</div>
              <div className="wa-doc-sub">
                Branded A4 PDF with KPI summary &amp; tables
              </div>
            </div>
          </div>
        </div>

        {checking ? (
          <div style={{ padding: '24px 0' }}>
            <Loader label="Checking WhatsApp connection..." />
          </div>
        ) : !waStatus?.connected ? (
          <>
            <div className="wa-alert is-info">
              <span>
                {canManageConnection
                  ? `Scan the QR code below with the Central Office WhatsApp number to send ${reportTitle} automatically.`
                  : `Central Office WhatsApp is offline. Ask an Admin to link the office number from the top bar.`}
              </span>
            </div>

            {canManageConnection && (
              <WhatsAppConnectPanel
                active={open && !waStatus?.connected}
                onConnected={(nextStatus) => {
                  setWaStatus(nextStatus);
                  toast.success('Central Office WhatsApp linked! Click "Send PDF Now" to deliver report.');
                }}
              />
            )}

            <div className="wa-modal-footer">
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
                  <span>PDF report will be sent directly from the Central Office WhatsApp account</span>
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
              <label htmlFor="wa-report-phone">Recipient WhatsApp Number *</label>
              <input
                id="wa-report-phone"
                type="text"
                className="wa-input"
                placeholder="Enter 10-digit mobile or +91..."
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                disabled={sending}
              />
            </div>

            <div className="wa-form-group">
              <label htmlFor="wa-report-msg">WhatsApp Message Caption</label>
              <textarea
                id="wa-report-msg"
                className="wa-textarea"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={sending}
              />
            </div>

            <div className="wa-modal-footer">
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
                  onClick={handleSend}
                >
                  Send Report PDF Now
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

