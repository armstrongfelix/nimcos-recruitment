import { useState } from 'react'
import { Link } from 'react-router-dom'
import FormInput from '../common/FormInput'
import { JOB_STATUS, QUALIFICATION_LEVELS } from '../../utils/constants'
import {
  dateToInputValue,
  getTodayInputValue,
  validateDeadline,
  validateDepartment,
  validateJobDescription,
  validateJobTitle,
  validateMinExperience,
  validateQualification,
} from '../../utils/validators'

const STATUS_OPTIONS = [
  { value: JOB_STATUS.OPEN, label: 'Open' },
  { value: JOB_STATUS.CLOSED, label: 'Closed' },
]

function buildInitialForm(initialData) {
  if (!initialData) {
    return {
      title: '',
      department: '',
      description: '',
      qualificationRequired: '',
      minExperience: '',
      deadline: '',
      status: JOB_STATUS.OPEN,
    }
  }

  return {
    title: initialData.title || '',
    department: initialData.department || '',
    description: initialData.description || '',
    qualificationRequired:
      initialData.qualificationRequired !== undefined && initialData.qualificationRequired !== null
        ? String(initialData.qualificationRequired)
        : '',
    minExperience:
      initialData.minExperience !== undefined && initialData.minExperience !== null
        ? String(initialData.minExperience)
        : '',
    deadline: dateToInputValue(initialData.deadline),
    status: initialData.status === JOB_STATUS.CLOSED ? JOB_STATUS.CLOSED : JOB_STATUS.OPEN,
  }
}

function validateField(name, value, isEdit) {
  switch (name) {
    case 'title':
      return validateJobTitle(value)
    case 'department':
      return validateDepartment(value)
    case 'description':
      return validateJobDescription(value)
    case 'qualificationRequired':
      return validateQualification(value, 'Select the required qualification.')
    case 'minExperience':
      return validateMinExperience(value)
    case 'deadline':
      return validateDeadline(value, isEdit)
    case 'status':
      return [JOB_STATUS.OPEN, JOB_STATUS.CLOSED].includes(value)
        ? ''
        : 'Select a valid job status.'
    default:
      return ''
  }
}

// Shared form for posting a new job and editing an existing one.
export default function JobForm({
  initialData = null,
  onSubmit,
  submitLabel = 'Save Job',
  cancelTo = '/admin/jobs',
  isEdit = false,
}) {
  const [formData, setFormData] = useState(() => buildInitialForm(initialData))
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
    setErrors((previous) => ({ ...previous, [name]: validateField(name, value, isEdit) }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const newErrors = {}
    Object.keys(formData).forEach((field) => {
      newErrors[field] = validateField(field, formData[field], isEdit)
    })
    setErrors(newErrors)

    if (Object.values(newErrors).some(Boolean)) {
      return
    }

    setSubmitting(true)

    try {
      await onSubmit({
        title: formData.title,
        department: formData.department,
        description: formData.description,
        qualificationRequired: Number(formData.qualificationRequired),
        minExperience: Number(formData.minExperience),
        deadline: formData.deadline,
        status: formData.status,
      })
    } catch (error) {
      setFormError(error?.message || 'The job could not be saved. Please try again.')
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

      <FormInput
        label="Job Title"
        name="title"
        value={formData.title}
        onChange={handleChange}
        onBlur={handleBlur}
        error={errors.title}
        placeholder="e.g. Account Officer"
        required
      />

      <div className="form-grid-2">
        <FormInput
          label="Department"
          name="department"
          value={formData.department}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.department}
          placeholder="e.g. Finance"
          required
        />
        <FormInput
          label="Job Status"
          name="status"
          type="select"
          value={formData.status}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.status}
          options={STATUS_OPTIONS}
          placeholder="Select status"
          hint="Closed jobs no longer appear as open vacancies."
          required
        />
      </div>

      <FormInput
        label="Job Description"
        name="description"
        type="textarea"
        rows={8}
        value={formData.description}
        onChange={handleChange}
        onBlur={handleBlur}
        error={errors.description}
        placeholder="Describe the duties, responsibilities and other details of the position..."
        hint="Write each duty on a new line for a clear list."
        required
      />

      <div className="form-grid-2">
        <FormInput
          label="Required Qualification"
          name="qualificationRequired"
          type="select"
          value={formData.qualificationRequired}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.qualificationRequired}
          options={QUALIFICATION_LEVELS}
          placeholder="Select qualification"
          hint="Applicants must have at least this qualification."
          required
        />
        <FormInput
          label="Minimum Years of Experience"
          name="minExperience"
          type="number"
          value={formData.minExperience}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.minExperience}
          hint="Enter 0 if no experience is required."
          placeholder="e.g. 2"
          min="0"
          max="50"
          step="1"
          inputMode="numeric"
          required
        />
      </div>

      <FormInput
        label="Application Deadline"
        name="deadline"
        type="date"
        value={formData.deadline}
        onChange={handleChange}
        onBlur={handleBlur}
        error={errors.deadline}
        min={isEdit ? undefined : getTodayInputValue()}
        hint="Applications close at 11:59 PM on this date."
        required
      />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </button>
        <Link to={cancelTo} className="btn btn-outline">
          Cancel
        </Link>
      </div>
    </form>
  )
}
