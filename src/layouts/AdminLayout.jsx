import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

const adminLinks = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/jobs', label: 'Manage Jobs' },
  { to: '/admin/applications', label: 'Applications' },
  { to: '/admin/interviews', label: 'Interviews' },
  { to: '/admin/reports', label: 'Reports' },
]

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

  async function handleLogout() {
    try {
      await logout()
    } catch (error) {
      console.error('Logout failed:', error)
    }
    navigate('/admin/login', { replace: true })
  }

  const adminName = profile?.name || user?.email || 'Administrator'

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Admin navigation">
        <Link to="/admin" className="admin-brand">
          <img src="/logo.png" alt="NIMCOS logo" />
          <span className="admin-brand-text">
            <span className="admin-brand-title">NIMCOS</span>
            <span className="admin-brand-subtitle">Admin Panel</span>
          </span>
        </Link>

        <nav className="admin-nav" aria-label="Admin menu">
          {adminLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <strong>{adminName}</strong>
          Signed in as Admin / HR
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="admin-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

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
