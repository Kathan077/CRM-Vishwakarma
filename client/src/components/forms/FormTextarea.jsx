import FormField from './FormField.jsx';
import './FormTextarea.css';

export default function FormTextarea({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  required = false,
  disabled = false,
  helperText,
  error
}) {
  const inputId = id || name;

  return (
    <FormField
      label={label}
      htmlFor={inputId}
      required={required}
      helperText={helperText}
      error={error}
    >
      <textarea
        id={inputId}
        name={name}
        rows={rows}
        value={value ?? ''}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        className={`crm-textarea ${error ? 'is-error' : ''}`}
      />
    </FormField>
  );
}

