import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import FormInput from '../../components/common/FormInput'
import useAuth from '../../hooks/useAuth'
import { QUALIFICATION_LEVELS } from '../../utils/constants'
import {
  validateConfirmPassword,
  validateEmail,
  validateExperience,
  validateFullName,
  validatePassword,
  validatePhone,
  validateQualification,
} from '../../utils/validators'

const initialForm = {
  fullname: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  qualification: '',
  experience: '',
}

// Run the right validator for a field name.
function validateField(name, value, password) {
  switch (name) {
    case 'fullname':
      return validateFullName(value)
    case 'email':
      return validateEmail(value)
    case 'phone':
      return validatePhone(value)
    case 'password':
      return validatePassword(value)
    case 'confirmPassword':
      return validateConfirmPassword(password, value)
    case 'qualification':
      return validateQualification(value)
    case 'experience':
      return validateExperience(value)
    default:
      return ''
  }
}

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [formData, setFormData] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    const updated = { ...formData, [name]: value }
    setFormData(updated)

    setErrors((previous) => {
      const next = { ...previous }

      // Clear the error for the field the user is typing in.
      if (next[name]) {
        next[name] = ''
      }

      // Keep the confirm-password message in step with the password field.
      if (name === 'password' && updated.confirmPassword) {
        next.confirmPassword = validateConfirmPassword(value, updated.confirmPassword)
      }

      return next
    })
  }

  function handleBlur(event) {
    const { name, value } = event.target
    setErrors((previous) => ({
      ...previous,
      [name]: validateField(name, value, formData.password),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const newErrors = {}
    Object.keys(initialForm).forEach((field) => {
      newErrors[field] = validateField(field, formData[field], formData.password)
    })
    setErrors(newErrors)

    if (Object.values(newErrors).some(Boolean)) {
      return
    }

    setSubmitting(true)

    try {
      await register({
        fullname: formData.fullname,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        qualification: Number(formData.qualification),
        experience: Number(formData.experience),
      })

      // Return applicants to the vacancy they were viewing, but never into the admin area.
      const requestedPath = location.state?.from?.pathname
      const destination =
        requestedPath && !requestedPath.startsWith('/admin') ? requestedPath : '/jobs'

      navigate(destination, {
        replace: true,
        state: { flash: 'Account created successfully. Welcome to NIMCOS!' },
      })
    } catch (error) {
      setFormError(error?.message || 'Registration failed. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <div className="container page">
      <div className="form-card">
        <div className="form-header">
          <h1>Create Applicant Account</h1>
          <p>Register to apply for NIMCOS vacancies and track your applications.</p>
        </div>

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <FormInput
            label="Full Name"
            name="fullname"
            value={formData.fullname}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.fullname}
            placeholder="e.g. Amina Bello"
            autoComplete="name"
            required
          />

          <div className="form-grid-2">
            <FormInput
              label="Email Address"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.email}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
            <FormInput
              label="Phone Number"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.phone}
              placeholder="e.g. 08031234567"
              autoComplete="tel"
              inputMode="tel"
              required
            />
          </div>

          <div className="form-grid-2">
            <FormInput
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.password}
              hint="At least 6 characters."
              autoComplete="new-password"
              required
            />
            <FormInput
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.confirmPassword}
              autoComplete="new-password"
              required
            />
          </div>

          <div className="form-grid-2">
            <FormInput
              label="Highest Qualification"
              name="qualification"
              type="select"
              value={formData.qualification}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.qualification}
              options={QUALIFICATION_LEVELS}
              placeholder="Select qualification"
              required
            />
            <FormInput
              label="Years of Experience"
              name="experience"
              type="number"
              value={formData.experience}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.experience}
              hint="Enter 0 if you have no work experience."
              placeholder="e.g. 2"
              min="0"
              max="50"
              step="1"
              inputMode="numeric"
              required
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </div>
        </form>

        <div className="form-footer">
          <p>
            Already have an account?{' '}
            <Link to="/login" state={location.state}>
              Login here
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
