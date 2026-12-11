import { RefreshCw } from 'lucide-react';
import './DashboardCommand.css';

const RANGES = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: '6m', label: '6M' }
];

/**
 * Clean executive filter strip (Period range + optional Company filter chips + Refresh).
 * Module actions live inside each Individual Module Section rather than a top button bar.
 */
export default function DashboardCommandBar({
  label = 'Analytics Window',
  leftContent = null,
  range = '30d',
  onRangeChange,
  onRefresh,
  refreshing = false
}) {
  return (
    <div className="dash-analytics-strip">
      <div className="dash-strip-left">
        <span className="dash-strip-title">{label}</span>
        {leftContent}
      </div>

      <div className="dash-command-right">
        <div className="dash-range-pills" role="group" aria-label="Analytics time range">
          {RANGES.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`dash-range-pill ${range === item.key ? 'is-active' : ''}`}
              onClick={() => onRangeChange?.(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {onRefresh && (
          <button
            type="button"
            className="dash-refresh-btn"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'crm-btn-spinner' : ''} />
            <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
