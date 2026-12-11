import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import Button from './Button.jsx';
import './ConfirmDialog.css';

export default function ConfirmDialog({
  open,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="crm-confirm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crm-confirm-title"
      onClick={() => !loading && onCancel?.()}
    >
      <div className="crm-confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="crm-confirm-close"
          onClick={onCancel}
          disabled={loading}
          aria-label="Close dialog"
        >
          <X size={16} />
        </button>

        <div className={`crm-confirm-icon-wrap is-${variant}`}>
          <AlertTriangle size={22} />
        </div>

        <h3 id="crm-confirm-title" className="crm-confirm-title">
          {title}
        </h3>
        <p className="crm-confirm-message">{message}</p>

        <div className="crm-confirm-actions">
          <Button variant="secondary" disabled={loading} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={variant} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

