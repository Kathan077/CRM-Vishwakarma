import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  QrCode,
  RefreshCw,
  Smartphone,
  X
} from 'lucide-react';
import Button from '../common/Button.jsx';
import Loader from '../common/Loader.jsx';
import { useToast } from '../../hooks/useToast.js';
import { contactService } from '../../services/contactService.js';
import './PhoneSyncModal.css';

export default function PhoneSyncModal({
  open,
  initialMode = 'unsynced',
  contactIds = [],
  singleContactName = '',
  syncedCount = null,
  unsyncedCount = null,
  totalActiveCount = null,
  onClose,
  onSynced
}) {
  const toast = useToast();
  const [mode, setMode] = useState(initialMode);
  const [syncData, setSyncData] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  const loadSyncLink = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setErrorMsg('');
    setSyncData(null);
    setQrDataUrl('');

    try {
      const payload =
        mode === 'selected'
          ? { mode: 'selected', contactIds }
          : { mode };
      const data = await contactService.createPhoneSyncLink(payload);
      setSyncData(data);

      const fullUrl = `${window.location.origin}${data.downloadPath}`;
      const qr = await QRCode.toDataURL(fullUrl, {
        width: 228,
        margin: 1,
        color: {
          dark: '#0f172a',
          light: '#ffffff'
        }
      });
      setQrDataUrl(qr);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Unable to prepare phone sync.');
    } finally {
      setLoading(false);
    }
  }, [open, mode, contactIds]);

  useEffect(() => {
    loadSyncLink();
  }, [loadSyncLink]);

  if (!open) return null;

  const isLocalhost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const handleDirectDownload = async () => {
    setDownloading(true);
    try {
      const payload =
        mode === 'selected'
          ? { mode: 'selected', contactIds }
          : { mode };
      const filename = await contactService.downloadPhoneSyncVcfDirect(payload);
      toast.success(`Downloaded ${filename} — tap it on your phone to save all contacts.`);
      onSynced?.();
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Unable to download vCard file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDoneAfterScan = () => {
    onSynced?.();
    onClose?.();
  };

  return (
    <div
      className="psync-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sync Contacts to Phone"
      onClick={() => !downloading && onClose?.()}
    >
      <div className="psync-card" onClick={(e) => e.stopPropagation()}>
        <div className="psync-head">
          <div className="psync-head-title">
            <span className="psync-icon-box">
              <Smartphone size={18} />
            </span>
            <div>
              <h3>Save Contacts to Phone (.vcf / QR)</h3>
              <p>
                {singleContactName
                  ? `Saving ${singleContactName} (Name + Mobile)`
                  : 'Bundle multiple contacts into one Phone Contacts import — zero duplicates.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="psync-close"
            onClick={() => !downloading && onClose?.()}
            aria-label="Close phone sync modal"
          >
            <X size={17} />
          </button>
        </div>

        {!singleContactName && (
          <div className="psync-mode-tabs" role="tablist">
            {contactIds.length > 0 && (
              <button
                type="button"
                className={`psync-mode-btn ${mode === 'selected' ? 'is-active' : ''}`}
                onClick={() => setMode('selected')}
              >
                Selected ({contactIds.length})
              </button>
            )}
            <button
              type="button"
              className={`psync-mode-btn ${mode === 'unsynced' ? 'is-active' : ''}`}
              onClick={() => setMode('unsynced')}
            >
              Only New / Pending
              {unsyncedCount !== null ? ` (${unsyncedCount})` : ''}
            </button>
            <button
              type="button"
              className={`psync-mode-btn ${mode === 'all' ? 'is-active' : ''}`}
              onClick={() => setMode('all')}
            >
              All Active
              {totalActiveCount !== null ? ` (${totalActiveCount})` : ''}
            </button>
          </div>
        )}

        {loading ? (
          <div className="psync-state-box">
            <Loader label="Preparing multi-contact vCard & QR..." />
          </div>
        ) : errorMsg ? (
          /already synced/i.test(errorMsg) ? (
            <div className="psync-empty-box">
              <CheckCircle2 size={24} />
              <strong>
                {errorMsg}
                {syncedCount !== null && totalActiveCount !== null
                  ? ` (${syncedCount}/${totalActiveCount} Imported)`
                  : ''}
              </strong>
              <p>
                Switch to &quot;All Active Contacts&quot; if you want to re-download
                previously synced contacts.
              </p>
              {mode === 'unsynced' && !singleContactName && (
                <Button
                  size="sm"
                  variant="secondary"
                  style={{ marginTop: 6 }}
                  onClick={() => setMode('all')}
                >
                  Show All Active Contacts
                </Button>
              )}
            </div>
          ) : (
            <div className="psync-alert-box">
              <AlertCircle size={24} />
              <strong>{errorMsg}</strong>
              <p>
                Add at least one active contact first, or switch mode above to try again.
              </p>
            </div>
          )
        ) : (
          syncData && (
            <div className="psync-body">
              <div className="psync-qr-col">
                {qrDataUrl && (
                  <div className="psync-qr-frame">
                    <img src={qrDataUrl} alt="Scan QR to save contacts to phone" />
                  </div>
                )}
                <span className="psync-qr-caption">
                  <QrCode size={13} />
                  Scan with Phone Camera &rarr; Import All {syncData.count}{' '}
                  {syncData.count === 1 ? 'Contact' : 'Contacts'}
                </span>
              </div>

              <div className="psync-info-col">
                <div className="psync-count-badge">
                  <strong>
                    {syncData.count} {syncData.count === 1 ? 'Contact' : 'Contacts'} Ready
                  </strong>
                  <span>Saves Name, Company &amp; Mobile Number</span>
                </div>

                <div className="psync-preview-list">
                  {(syncData.previewContacts || []).map((c) => (
                    <div key={c._id} className="psync-preview-row">
                      <strong>
                        {c.contactPerson} ({c.companyName})
                      </strong>
                      <span>{c.mobileNumber}</span>
                    </div>
                  ))}
                  {syncData.count > (syncData.previewContacts || []).length && (
                    <div className="psync-preview-more">
                      +{syncData.count - syncData.previewContacts.length} more contacts bundled
                    </div>
                  )}
                </div>

                {isLocalhost && (
                  <div className="psync-localhost-note">
                    Running on <code>localhost</code>: tap <strong>Download .vcf</strong> directly
                    if opening on your phone, or open CRM via your Wi-Fi IP / live domain to scan
                    this QR from a phone camera.
                  </div>
                )}
              </div>
            </div>
          )
        )}

        <div className="psync-footer">
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={handleDoneAfterScan}
          >
            Done / Refresh Status
          </Button>
          {!errorMsg && syncData && (
            <Button
              icon={Download}
              loading={downloading}
              onClick={handleDirectDownload}
            >
              Download .vcf ({syncData.count})
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

