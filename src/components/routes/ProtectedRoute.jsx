import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import Loader from '../common/Loader'

// Only a signed-in applicant can pass. Admin accounts go to their dashboard.
export default function ProtectedRoute() {
  const { user, isAdmin, loading } = useAuth()
  const location = useLocation()

  // Wait for Firebase to restore the session before deciding.
  if (loading) {
    return (
      <div className="container page">
        <Loader text="Checking your session..." />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  return <Outlet />
}
