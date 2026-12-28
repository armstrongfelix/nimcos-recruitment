import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import Loader from '../common/Loader'

// Only a signed-in admin can pass. Everyone else is sent to the admin login page.
export default function AdminRoute() {
  const { user, isAdmin, loading } = useAuth()
  const location = useLocation()

  // Wait for the profile lookup to finish before deciding.
  if (loading) {
    return (
      <div className="container page">
        <Loader text="Checking admin access..." />
      </div>
    )
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
