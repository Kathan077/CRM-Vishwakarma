import { LEAD_STATUS_COLORS } from '../../config/constants.js';
import './LeadStatusBadge.css';

function hexToRgba(hex, alpha) {
  const clean = String(hex || '#2563EB').replace('#', '');
  if (clean.length !== 6) return `rgba(37, 99, 235, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function LeadStatusBadge({ status, size = 'md' }) {
  const color = LEAD_STATUS_COLORS[status] || '#2563EB';
  return (
    <span
      className={`lead-status-badge size-${size}`}
      style={{
        backgroundColor: hexToRgba(color, 0.12),
        borderColor: hexToRgba(color, 0.28),
        color
      }}
    >
      <span
        className="lead-status-badge-dot"
        style={{
          backgroundColor: color,
          boxShadow: `0 0 0 2.5px ${hexToRgba(color, 0.2)}`
        }}
        aria-hidden="true"
      />
      <span>{status}</span>
    </span>
  );
}

