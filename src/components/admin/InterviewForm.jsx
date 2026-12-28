import { useState } from 'react'
import FormInput from '../common/FormInput'
import {
  dateToInputValue,
  getTodayInputValue,
  validateInterviewDate,
  validateInterviewTime,
  validateInterviewVenue,
} from '../../utils/validators'

const FIELD_VALIDATORS = {
  date: validateInterviewDate,
  time: validateInterviewTime,
  venue: validateInterviewVenue,
}

function buildInitialForm(initialInterview) {
  return {
    date: dateToInputValue(initialInterview?.date),
    time: String(initialInterview?.time || ''),
    venue: String(initialInterview?.venue || ''),
  }
}

// Form used inside a modal on the admin Interviews page to schedule or reschedule
// an interview. It calls onSubmit with { date, time, venue } and lets the page save.
export default function InterviewForm({
  application,
  initialInterview = null,
  onSubmit,
  onCancel,
}) {
  const isReschedule = Boolean(initialInterview)
  const [formData, setFormData] = useState(() => buildInitialForm(initialInterview))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => (previous[name] ? { ...previous, [name]: '' } : previous))
  }

  function handleBlur(event) {
    const { name, value } = event.target
    setErrors((previous) => ({ ...previous, [name]: FIELD_VALIDATORS[name](value) }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const newErrors = {
      date: validateInterviewDate(formData.date),
      time: validateInterviewTime(formData.time),
      venue: validateInterviewVenue(formData.venue),
    }
    setErrors(newErrors)

    if (Object.values(newErrors).some(Boolean)) {
      return
    }

    setSubmitting(true)

    try {
      await onSubmit({
        date: formData.date,
        time: formData.time,
        venue: formData.venue.trim(),
      })
    } catch (error) {
      setFormError(error?.message || 'The interview could not be saved. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="interview-target">
        <h3>{application.applicantName || 'Applicant'}</h3>
        <p>{application.jobTitle || 'Untitled vacancy'}</p>
      </div>

      {formError && (
        <div className="alert alert-error" role="alert">
          {formError}
        </div>
      )}

      <FormInput
        label="Interview Date"
        name="date"
        type="date"
        value={formData.date}
        onChange={handleChange}
        onBlur={handleBlur}
        error={errors.date}
        min={getTodayInputValue()}
        hint="The interview date cannot be in the past."
        required
      />

      <FormInput
        label="Interview Time"
        name="time"
        type="time"
        value={formData.time}
        onChange={handleChange}
        onBlur={handleBlur}
        error={errors.time}
        hint="Enter the time the applicant should arrive."
        required
      />

      <FormInput
        label="Venue"
        name="venue"
        value={formData.venue}
        onChange={handleChange}
        onBlur={handleBlur}
        error={errors.venue}
        placeholder="e.g. NIMCOS Conference Room, Abuja"
        hint="The applicant will see this venue on My Applications."
        required
      />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting
            ? 'Saving...'
            : isReschedule
              ? 'Save New Interview Details'
              : 'Schedule Interview'}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
      </div>
    </form>
  )
}
