import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  QrCode,
  RefreshCw,
  Smartphone,
  X
} from 'lucide-react';
import Button from '../common/Button.jsx';
import Loader from '../common/Loader.jsx';
import { ROLES } from '../../config/constants.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { whatsappService } from '../../services/whatsappService.js';
import './WhatsAppModal.css';

export function emitWhatsAppStatusChange(statusPayload) {
  window.dispatchEvent(
    new CustomEvent('crm-whatsapp-status-changed', { detail: statusPayload })
  );
}

export function WhatsAppConnectPanel({ active, onConnected, onDisconnected }) {
  const { user } = useAuth();
  const canManage = [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN].includes(user?.role);
  const toast = useToast();
  const [statusData, setStatusData] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const notifiedConnectedRef = useRef(false);

  const renderQrFromStatus = useCallback(async (data) => {
    if (!data?.qr) {
      setQrDataUrl('');
      return;
    }
    try {
      const url = await QRCode.toDataURL(data.qr, {
        width: 248,
        margin: 1,
        color: {
          dark: '#0f172a',
          light: '#ffffff'
        }
      });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl('');
    }
  }, []);

  const syncStatus = useCallback(
    async (initiateIfIdle = false) => {
      try {
        let data = await whatsappService.getStatus();
        if (initiateIfIdle && canManage && !data.connected && data.status === 'DISCONNECTED') {
          data = await whatsappService.connect();
        }
        setStatusData(data);
        await renderQrFromStatus(data);
        emitWhatsAppStatusChange(data);

        if (data.connected && !notifiedConnectedRef.current) {
          notifiedConnectedRef.current = true;
          onConnected?.(data);
        }
        if (!data.connected) {
          notifiedConnectedRef.current = false;
        }
      } catch (err) {
        setStatusData((prev) => ({
          ...(prev || {}),
          status: 'DISCONNECTED',
          connected: false,
          lastError: err.message || 'Unable to reach WhatsApp service.'
        }));
      }
    },
    [renderQrFromStatus, onConnected]
  );

  useEffect(() => {
    if (!active) return undefined;
    notifiedConnectedRef.current = false;
    setBusy(true);
    syncStatus(true).finally(() => setBusy(false));

    const timer = window.setInterval(() => {
      syncStatus(false);
    }, 2000);

    return () => window.clearInterval(timer);
  }, [active, syncStatus]);

  const handleConnectRetry = async () => {
    setBusy(true);
    try {
      const data = await whatsappService.connect();
      setStatusData(data);
      await renderQrFromStatus(data);
      emitWhatsAppStatusChange(data);
    } catch (err) {
      toast.error(err.message || 'Failed to generate WhatsApp QR.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const data = await whatsappService.disconnect();
      notifiedConnectedRef.current = false;
      setStatusData(data);
      setQrDataUrl('');
      emitWhatsAppStatusChange(data);
      toast.success('WhatsApp disconnected.');
      onDisconnected?.(data);
    } catch (err) {
      toast.error(err.message || 'Unable to disconnect WhatsApp.');
    } finally {
      setDisconnecting(false);
    }
  };

  if (statusData?.connected) {
    return (
      <div className="wa-connected-card">
        <div className="wa-connected-meta">
          <span className="wa-connected-check">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <strong>
              {statusData.displayName || 'WhatsApp Linked'}
              {statusData.phoneNumber ? ` (+${statusData.phoneNumber})` : ''}
            </strong>
            <span>Ready for 1-click automatic Quotation PDF delivery</span>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          icon={LogOut}
          loading={disconnecting}
          onClick={handleDisconnect}
          hidden={!canManage}
        >
          Disconnect
        </Button>
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="wa-connected-card">
        <div className="wa-connected-meta">
          <div>
            <strong>Central Office WhatsApp Offline</strong>
            <span>Ask your Admin or Super Admin to scan the QR once to link the office number.</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {statusData?.lastError && (
        <div className="wa-alert is-error">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{statusData.lastError}</span>
        </div>
      )}

      <div className="wa-connect-grid">
        <div className="wa-qr-panel">
          {qrDataUrl ? (
            <>
              <img src={qrDataUrl} alt="WhatsApp Link QR Code" className="wa-qr-img" />
              <span className="wa-qr-badge">
                <span className="wa-pulse-dot" />
                Waiting for mobile scan...
              </span>
            </>
          ) : (
            <Loader
              label={
                busy || statusData?.status === 'CONNECTING'
                  ? 'Preparing WhatsApp QR...'
                  : 'Waiting for QR code...'
              }
            />
          )}
        </div>

        <div className="wa-steps-card">
          <h4>How to link your WhatsApp number</h4>
          <ol className="wa-steps-list">
            <li>
              Open <strong>WhatsApp</strong> on your phone.
            </li>
            <li>
              Tap <strong>Menu (⋮)</strong> on Android or <strong>Settings</strong> on iPhone.
            </li>
            <li>
              Select <strong>Linked Devices</strong> → <strong>Link a Device</strong>.
            </li>
            <li>Point your phone camera at this QR code to connect automatically.</li>
          </ol>

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={busy}
              onClick={handleConnectRetry}
            >
              Refresh QR
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

export default function WhatsAppConnectModal({ open, onClose, onConnected }) {
  const { user } = useAuth();
  const canManage = [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(user?.role);
  if (!open) return null;

  return createPortal(
    <div
      className="wa-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Central Office WhatsApp"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="wa-modal-card">
        <div className="wa-modal-head">
          <div className="wa-modal-head-left">
            <span className="wa-modal-icon">
              <QrCode size={20} />
            </span>
            <div>
              <h3>Central Office WhatsApp</h3>
              <p>Single company WhatsApp session shared across all desktop &amp; mobile users</p>
            </div>
          </div>
          <button
            type="button"
            className="wa-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={17} />
          </button>
        </div>

        <div className="wa-alert is-info">
          <Smartphone size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            {canManage
              ? 'Scan QR once with the central office WhatsApp number. Every sales executive (desktop or mobile) can then send Quotation PDFs in 1 click from this single number.'
              : 'All team members send Quotation PDFs through the central office WhatsApp number linked by Admin — no personal phone QR needed.'}
          </span>
        </div>

        {canManage ? (
          <WhatsAppConnectPanel active={open} onConnected={onConnected} />
        ) : (
          <WhatsAppConnectPanel active={open} />
        )}

        <div className="wa-modal-footer">
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Central shared company WhatsApp session
          </span>
          <div className="wa-footer-actions">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

