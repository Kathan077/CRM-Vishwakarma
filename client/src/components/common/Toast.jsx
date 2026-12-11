import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import './Toast.css';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info
};

export default function ToastContainer({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="crm-toast-stack" role="region" aria-live="polite" aria-label="Notifications">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type] || Info;
        return (
          <div key={toast.id} className={`crm-toast crm-toast-${toast.type}`}>
            <Icon size={18} className="crm-toast-icon" />
            <div className="crm-toast-body">
              {toast.title && <p className="crm-toast-title">{toast.title}</p>}
              {toast.message && <p className="crm-toast-msg">{toast.message}</p>}
            </div>
            <button
              type="button"
              className="crm-toast-close"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

