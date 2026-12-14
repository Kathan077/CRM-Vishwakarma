export default function WhatsAppTemplateSelect({
  id = 'wa-template-select',
  label = 'Select Message Format',
  templates = [],
  selectedId = '',
  loading = false,
  disabled = false,
  onSelect
}) {
  return (
    <div className="wa-form-group">
      <div className="wa-label-row">
        <label htmlFor={id}>{label}</label>
        {loading && <span className="wa-tpl-hint">Loading formats...</span>}
      </div>
      <select
        id={id}
        className="wa-select"
        value={selectedId}
        disabled={disabled || loading || templates.length === 0}
        onChange={(e) => {
          const picked = templates.find((t) => String(t._id) === String(e.target.value));
          if (picked) onSelect?.(picked);
        }}
      >
        {templates.length === 0 ? (
          <option value="">Default CRM Format</option>
        ) : (
          templates.map((tpl) => (
            <option key={tpl._id} value={tpl._id}>
              {tpl.label}
              {tpl.isDefault ? ' (Default)' : ''}
            </option>
          ))
        )}
      </select>
    </div>
  );
}

