import { STATUS_TONES } from '../../config/leadStatuses.js';
import './StatusBadge.css';

export default function StatusBadge({ status }) {
  const tone = STATUS_TONES[status] || 'neutral';
  const label = String(status || '').replace(/_/g, ' ');
  return <span className={`status-badge status-${tone}`}>{label}</span>;
}

