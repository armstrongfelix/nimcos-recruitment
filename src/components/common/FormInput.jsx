// Reusable form field with a label, input/select/textarea, hint and error message.
export default function FormInput({
  label,
  name,
  type = 'text',
  value = '',
  onChange,
  onBlur,
  placeholder = '',
  error = '',
  hint = '',
  required = false,
  disabled = false,
  autoComplete,
  options = [],
  rows = 4,
  min,
  max,
  step,
  inputMode,
  id,
}) {
  const inputId = id || `field-${name}`
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = error ? errorId : hint ? hintId : undefined

  const commonProps = {
    id: inputId,
    name,
    value: value ?? '',
    onChange,
    onBlur,
    disabled,
    required,
    className: 'input',
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': describedBy,
  }

  return (
    <div className={`form-field${error ? ' has-error' : ''}`}>
      {label && (
        <label htmlFor={inputId}>
          {label}
          {required && (
            <span className="required" aria-hidden="true">
              {' '}*
            </span>
          )}
        </label>
      )}

      {type === 'select' ? (
        <select {...commonProps}>
          <option value="">{placeholder || 'Select an option'}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea {...commonProps} rows={rows} placeholder={placeholder} />
      ) : (
        <input
          {...commonProps}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          min={min}
          max={max}
          step={step}
          inputMode={inputMode}
        />
      )}

      {error ? (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={hintId}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}
