import { Check, Plus, Tags } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import FormField from './FormField.jsx';
import './LabelPicker.css';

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

export default function LabelPicker({
  label = 'Custom Labels',
  labels = [],
  selectedIds = [],
  onChange,
  disabled = false,
  helperText
}) {
  const selectedSet = new Set(selectedIds.map(String));

  const toggleId = (id) => {
    if (disabled || !onChange) return;
    const key = String(id);
    if (selectedSet.has(key)) {
      onChange(selectedIds.filter((item) => String(item) !== key));
    } else {
      onChange([...selectedIds, key]);
    }
  };

  return (
    <FormField label={label} helperText={helperText}>
      <div className="label-picker-surface">
        {labels.length === 0 ? (
          <div className="label-picker-empty">
            <Tags size={15} />
            <span>No active labels in this company yet.</span>
            <Link to={ROUTES.LABELS} className="label-picker-create-link">
              <Plus size={13} />
              <span>Create Labels</span>
            </Link>
          </div>
        ) : (
          <div className="label-picker-chips" role="group" aria-label={label}>
            {labels.map((item) => {
              const id = String(item._id);
              const selected = selectedSet.has(id);
              const safeColor = /^#[0-9A-Fa-f]{6}$/.test(item.color) ? item.color : '#2563EB';
              const style = selected
                ? {
                    backgroundColor: hexToRgba(safeColor, 0.16),
                    borderColor: safeColor,
                    color: safeColor,
                    boxShadow: `0 6px 16px -8px ${hexToRgba(safeColor, 0.65)}`
                  }
                : {
                    backgroundColor: 'rgba(255, 255, 255, 0.78)',
                    borderColor: 'rgba(15, 53, 84, 0.14)',
                    color: '#334155'
                  };

              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  className={`label-picker-chip ${selected ? 'is-selected' : ''}`}
                  style={style}
                  onClick={() => toggleId(id)}
                >
                  <span
                    className="label-picker-dot"
                    style={{ backgroundColor: safeColor }}
                    aria-hidden="true"
                  />
                  <span className="label-picker-name">{item.name}</span>
                  {selected && (
                    <span
                      className="label-picker-check"
                      style={{ backgroundColor: safeColor }}
                      aria-hidden="true"
                    >
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </FormField>
  );
}

