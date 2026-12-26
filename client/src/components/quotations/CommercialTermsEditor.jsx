import { useMemo, useState } from 'react';
import { FileText, ListChecks, Plus, Trash2 } from 'lucide-react';
import './CommercialTermsEditor.css';

function parseTermsText(raw = '') {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const match = line.match(/^([^:]{2,48}):\s*(.*)$/);
    if (match) {
      return { title: match[1].trim(), body: match[2].trim() };
    }
    return { title: '', body: line };
  });
}

function serializeTermsRows(rows = []) {
  return rows
    .map((r) => {
      const t = String(r.title || '').trim();
      const b = String(r.body || '').trim();
      if (!t && !b) return '';
      return t ? `${t}: ${b}` : b;
    })
    .filter(Boolean)
    .join('\n');
}

export default function CommercialTermsEditor({ value = '', onChange }) {
  const [rawMode, setRawMode] = useState(false);

  const rows = useMemo(() => parseTermsText(value), [value]);

  const updateRow = (idx, field, nextVal) => {
    const next = rows.map((row, i) => (i === idx ? { ...row, [field]: nextVal } : row));
    onChange(serializeTermsRows(next));
  };

  const removeRow = (idx) => {
    const next = rows.filter((_, i) => i !== idx);
    onChange(serializeTermsRows(next));
  };

  const addRow = () => {
    const next = [...rows, { title: 'Note', body: '' }];
    onChange(serializeTermsRows(next));
  };

  return (
    <div className="cte-root">
      <div className="cte-toolbar">
        <div className="cte-toolbar-left">
          <ListChecks size={15} />
          <span>Commercial Terms &amp; Conditions ({rows.length} clauses)</span>
        </div>
        <button
          type="button"
          className={`cte-mode-btn ${rawMode ? 'is-active' : ''}`}
          onClick={() => setRawMode((v) => !v)}
        >
          <FileText size={13} />
          <span>{rawMode ? 'Card View (Easy Edit)' : 'Raw Text View'}</span>
        </button>
      </div>

      {rawMode ? (
        <textarea
          className="cte-raw-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={10}
          placeholder="Enter each term on a new line, e.g. Price: Ex-Works Ahmedabad"
        />
      ) : (
        <div className="cte-list">
          {rows.length === 0 ? (
            <div className="cte-empty">
              No commercial terms added yet. Click <strong>+ Add Clause</strong> below or select a
              template above.
            </div>
          ) : (
            rows.map((row, idx) => {
              const estRows = Math.max(1, Math.min(4, Math.ceil((row.body || '').length / 72)));
              return (
                <div key={idx} className="cte-row">
                  <span className="cte-num">{String(idx + 1).padStart(2, '0')}</span>
                  <div className="cte-fields">
                    <input
                      type="text"
                      className="cte-title-input"
                      value={row.title}
                      onChange={(e) => updateRow(idx, 'title', e.target.value)}
                      placeholder="Heading (e.g. Price, Tax, Warranty)"
                      aria-label={`Term ${idx + 1} heading`}
                    />
                    <textarea
                      className="cte-body-input"
                      value={row.body}
                      rows={estRows}
                      onChange={(e) => updateRow(idx, 'body', e.target.value)}
                      placeholder="Enter term details..."
                      aria-label={`Term ${idx + 1} description`}
                    />
                  </div>
                  <button
                    type="button"
                    className="cte-del-btn"
                    onClick={() => removeRow(idx)}
                    title="Remove this term"
                    aria-label={`Remove term ${idx + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}

          <button type="button" className="cte-add-btn" onClick={addRow}>
            <Plus size={14} />
            <span>Add New Term / Clause</span>
          </button>
        </div>
      )}
    </div>
  );
}
