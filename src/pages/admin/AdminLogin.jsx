import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import FormInput from '../../components/common/FormInput'
import useAuth from '../../hooks/useAuth'
import { validateEmail, validatePassword } from '../../utils/validators'

export default function AdminLogin() {
  const { loginAdmin } = useAuth()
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
      // loginAdmin signs out and throws "Access denied" if admins/{uid} is missing.
      const result = await loginAdmin(formData.email, formData.password)

      if (!result) {
        setFormError('We could not load your admin profile. Check your connection and try again.')
        setSubmitting(false)
        return
      }

      if (!result.isAdmin) {
        setFormError('Access denied. This account is not an administrator.')
        setSubmitting(false)
        return
      }

      const requestedPath = location.state?.from?.pathname
      const destination =
        requestedPath && requestedPath.startsWith('/admin') && requestedPath !== '/admin/login'
          ? requestedPath
          : '/admin'

      navigate(destination, {
        replace: true,
        state: { flash: 'Admin login successful.' },
      })
    } catch (error) {
      setFormError(error?.message || 'Admin login failed. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <div className="container page">
      <div className="form-card">
        <div className="auth-brand">
          <img src="/logo.png" alt="NIMCOS logo" />
          <span className="brand-text">
            <span className="brand-title">NIMCOS</span>
            <span className="brand-subtitle">Admin / HR Portal</span>
          </span>
        </div>

        <div className="form-header">
          <h1>Admin Login</h1>
          <p>Sign in with an administrator account created in the Firebase console.</p>
        </div>

        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <FormInput
            label="Admin Email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.email}
            placeholder="admin@example.com"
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
            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign in as Admin'}
            </button>
          </div>
        </form>

        <div className="form-footer">
          <p>
            <Link to="/">Back to recruitment home</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
