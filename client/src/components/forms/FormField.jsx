import './FormField.css';

export default function FormField({
  label,
  htmlFor,
  required = false,
  helperText,
  error,
  children
}) {
  return (
    <div className="vertical-form-field crm-field">
      {label && (
        <label htmlFor={htmlFor} className="vertical-form-label crm-field-label">
          <span>{label}</span>
          {required && <span className="crm-field-req" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {helperText && !error && <p className="crm-field-helper">{helperText}</p>}
      {error && (
        <p className="crm-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

