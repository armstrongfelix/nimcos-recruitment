import { useRef } from 'react'
import { MAX_CV_SIZE_LABEL } from '../../utils/constants'

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return ''

  if (bytes < 1024) return `${bytes} bytes`

  const kilobytes = bytes / 1024
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(kilobytes >= 100 ? 0 : 1)} KB`
  }

  return `${(kilobytes / 1024).toFixed(1)} MB`
}

// CV picker that accepts PDF files, shows the chosen file name and size and allows removal.
export default function FileUpload({
  id = 'cvFile',
  name = 'cv',
  label = 'Upload CV',
  file = null,
  onChange,
  error = '',
  disabled = false,
}) {
  const inputRef = useRef(null)
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  function handleChange(event) {
    const selected = event.target.files && event.target.files[0] ? event.target.files[0] : null
    onChange(selected)
  }

  function handleRemove() {
    if (inputRef.current) {
      inputRef.current.value = ''
    }
    onChange(null)
  }

  return (
    <div className={`form-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>
        {label}
        <span className="required" aria-hidden="true">
          {' '}*
        </span>
      </label>

      <div className={`file-upload${error ? ' has-error' : ''}`}>
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleChange}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : !file ? hintId : undefined}
        />

        {file ? (
          <>
            <p className="file-upload-name">
              {file.name} ({formatFileSize(file.size)})
            </p>
            <div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleRemove}
                disabled={disabled}
              >
                Remove file
              </button>
            </div>
          </>
        ) : (
          <p className="field-hint" id={hintId}>
            Accepted format: PDF only. Maximum size: {MAX_CV_SIZE_LABEL}.
          </p>
        )}
      </div>

      {error && (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
