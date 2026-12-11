import FormField from './FormField.jsx';
import './FormInput.css';

export default function FormInput({
  id,
  name,
  label,
  icon: Icon,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  helperText,
  error,
  maxLength,
  ...rest
}) {
  const inputId = id || name;
  const isFilled = String(value ?? '').length > 0;

  return (
    <FormField
      label={label}
      htmlFor={inputId}
      required={required}
      helperText={helperText}
      error={error}
    >
      <div
        className={`crm-input-shell ${error ? 'is-error' : ''} ${
          isFilled ? 'is-filled' : ''
        } ${disabled ? 'is-disabled' : ''}`}
      >
        {Icon && (
          <span className="crm-input-shell-icon" aria-hidden="true">
            <Icon size={15} />
          </span>
        )}
        <input
          id={inputId}
          name={name}
          type={type}
          value={value ?? ''}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          className="crm-input"
          {...rest}
        />
      </div>
    </FormField>
  );
}
