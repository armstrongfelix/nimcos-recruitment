import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import FormInput from '../../components/common/FormInput'
import useAuth from '../../hooks/useAuth'
import { validateEmail, validatePassword } from '../../utils/validators'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [formData, setFormData] = useState({ email: '', password: '' })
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
    setErrors((previous) => ({
      ...previous,
      [name]: name === 'email' ? validateEmail(value) : validatePassword(value),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const newErrors = {
      email: validateEmail(formData.email),
      password: validatePassword(formData.password),
    }
    setErrors(newErrors)

    if (newErrors.email || newErrors.password) {
      return
    }

    setSubmitting(true)

    try {
      const result = await login(formData.email, formData.password)

      // ProtectedRoute stores the page the visitor wanted in location.state.from.
      const requestedPath = location.state?.from?.pathname || '/jobs'
      const destination = result?.isAdmin ? '/admin' : requestedPath

      navigate(destination, {
        replace: true,
        state: {
          flash: result?.isAdmin ? 'Admin login successful.' : 'Logged in successfully.',
        },
      })
    } catch (error) {
      setFormError(error?.message || 'Login failed. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <div className="container page">
      <div className="form-card">
        <div className="form-header">
          <h1>Applicant Login</h1>
          <p>Sign in to apply for vacancies and check your application status.</p>
        </div>

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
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
            label="Password"
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.password}
            autoComplete="current-password"
            required
          />

          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting ? 'Logging in...' : 'Login'}
            </button>
          </div>
        </form>

        <div className="form-footer">
          <p>
            New applicant?{' '}
            <Link to="/register" state={location.state}>
              Create an account
            </Link>
          </p>
          <p>
            Admin / HR staff? <Link to="/admin/login">Admin login</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
