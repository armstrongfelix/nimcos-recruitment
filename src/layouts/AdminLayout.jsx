import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import AdminSidebar from '../components/admin/AdminSidebar'
import useAuth from '../hooks/useAuth'

// Shared layout for admin pages: left sidebar, top bar and content area.
export default function AdminLayout() {
  const { user, profile, logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const flash = location.state?.flash

  // Close the phone sidebar and scroll to the top when the page changes.
  useEffect(() => {
    setSidebarOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  // Stop the page behind the phone sidebar from scrolling while it is open.
  useEffect(() => {
    if (!sidebarOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [sidebarOpen])

  async function handleLogout() {
    try {
      await logout()
    } catch (error) {
      console.error('Logout failed:', error)
    }
    navigate('/admin/login', { replace: true })
  }

  const adminName = profile?.fullname || profile?.name || user?.email || 'Administrator'

  return (
    <div className="admin-shell">
      <AdminSidebar
        adminName={adminName}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-menu-btn"
            aria-label="Toggle admin menu"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <span className="admin-topbar-title">Administration</span>
          <div className="admin-user">
            <span className="admin-user-name">{adminName}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>

        <main className="admin-content">
          {flash && (
            <div className="alert alert-success" role="status">
              {flash}
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
