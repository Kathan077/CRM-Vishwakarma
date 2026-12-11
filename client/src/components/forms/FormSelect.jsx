import GlassSelect from '../common/GlassSelect.jsx';
import FormField from './FormField.jsx';
import './FormSelect.css';

export default function FormSelect({
  id,
  name,
  label,
  icon,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  searchable = true,
  searchPlaceholder = 'Search or type...',
  allowCustom = false,
  required = false,
  disabled = false,
  helperText,
  error
}) {
  const inputId = id || name;

  const handleSelectChange = (nextValue) => {
    if (!onChange) return;
    onChange({
      target: {
        name,
        id: inputId,
        value: nextValue,
        type: 'select-one'
      }
    });
  };

  const computedOptions = required
    ? options
    : [{ value: '', label: placeholder }, ...options];

  return (
    <FormField
      label={label}
      htmlFor={inputId}
      required={required}
      helperText={helperText}
      error={error}
    >
      <GlassSelect
        id={inputId}
        icon={icon}
        value={value ?? ''}
        onChange={handleSelectChange}
        options={computedOptions}
        placeholder={placeholder}
        ariaLabel={label || name}
        fullWidth
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        allowCustom={allowCustom}
        disabled={disabled}
        error={Boolean(error)}
        highlightActive={false}
      />
    </FormField>
  );
}
