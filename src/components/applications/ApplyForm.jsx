import { useState } from 'react'
import FileUpload from './FileUpload'
import { applyForJob } from '../../services/applicationService'
import { getQualificationLabel } from '../../utils/constants'
import { validateCvFile } from '../../utils/validators'

// Application form with CV upload, used in the Application panel on the Job Details page.
export default function ApplyForm({ uid, profile, job, onApplied }) {
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleFileChange(selectedFile) {
    setFile(selectedFile)
    setFormError('')

    if (selectedFile) {
      setFileError(validateCvFile(selectedFile))
    } else {
      setFileError('')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const validationError = validateCvFile(file)
    setFileError(validationError)
    if (validationError) {
      return
    }

    setSubmitting(true)

    try {
      await applyForJob({ uid, profile, job, file })
      if (onApplied) onApplied()
    } catch (error) {
      setFormError(error?.message || 'Your application could not be submitted. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="alert alert-error" role="alert">
          {formError}
        </div>
      )}

      <FileUpload
        id="cvFile"
        name="cv"
        label="Upload CV (PDF)"
        file={file}
        onChange={handleFileChange}
        error={fileError}
        disabled={submitting}
      />

      <div className="form-field">
        <p className="field-hint">
          Your application will use the details in your profile:{' '}
          {getQualificationLabel(profile?.qualification)} qualification,{' '}
          {Number(profile?.experience) || 0} year(s) of experience.
        </p>
      </div>

      <div className="button-stack">
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Submitting Application...' : 'Submit Application'}
        </button>
      </div>
    </form>
  )
}
