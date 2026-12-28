import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'

const navLinkClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`

export default function Navbar() {
  const { user, profile, isAdmin, loading, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  // Close the phone menu whenever the page changes.
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  async function handleLogout() {
    try {
      await logout()
    } catch (error) {
      console.error('Logout failed:', error)
    }
    navigate('/')
  }

  const displayName = profile?.fullname || profile?.name || user?.email || ''

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <img src="/logo.png" alt="NIMCOS logo" />
          <span className="brand-text">
            <span className="brand-title">NIMCOS</span>
            <span className="brand-subtitle">Staff Recruitment Portal</span>
          </span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          aria-controls="main-nav-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <div id="main-nav-menu" className={`nav-menu${menuOpen ? ' open' : ''}`}>
          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/jobs" className={navLinkClass}>
              Vacancies
            </NavLink>
            {user && !isAdmin && (
              <NavLink to="/my-applications" className={navLinkClass}>
                My Applications
              </NavLink>
            )}
            {user && isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin Panel
              </NavLink>
            )}
          </nav>

          <div className="nav-actions">
            {loading ? null : user ? (
              <>
                <span className="nav-user" title={displayName}>
                  {displayName}
                </span>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline btn-sm">
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
