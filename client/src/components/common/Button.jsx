import { Loader2 } from 'lucide-react';
import './Button.css';

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled = false,
  className = '',
  ...rest
}) {
  return (
    <button
      type={type}
      className={`crm-btn crm-btn-${variant} crm-btn-${size} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <Loader2 size={15} className="crm-btn-spinner" />
      ) : (
        Icon && <Icon size={15} />
      )}
      {children && <span>{children}</span>}
    </button>
  );
}

