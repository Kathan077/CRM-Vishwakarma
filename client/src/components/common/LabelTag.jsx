import { X } from 'lucide-react';
import './LabelTag.css';

function hexToRgba(hex, alpha) {
  const clean = String(hex || '#2563EB').replace('#', '');
  if (clean.length !== 6) return `rgba(37, 99, 235, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(37, 99, 235, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function LabelTag({
  name,
  color = '#2563EB',
  size = 'md',
  inactive = false,
  onRemove,
  className = ''
}) {
  const safeColor = /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#2563EB';
  const style = {
    backgroundColor: hexToRgba(safeColor, 0.12),
    borderColor: hexToRgba(safeColor, 0.28),
    color: safeColor
  };

  return (
    <span
      className={`crm-label-tag size-${size} ${inactive ? 'is-inactive' : ''} ${className}`}
      style={style}
    >
      <span
        className="crm-label-tag-dot"
        style={{
          backgroundColor: safeColor,
          boxShadow: `0 0 0 2.5px ${hexToRgba(safeColor, 0.2)}`
        }}
        aria-hidden="true"
      />
      <span className="crm-label-tag-text">{name}</span>
      {onRemove && (
        <button
          type="button"
          className="crm-label-tag-remove"
          onClick={onRemove}
          aria-label={`Remove label ${name}`}
        >
          <X size={11} />
        </button>
      )}
    </span>
  );
}

