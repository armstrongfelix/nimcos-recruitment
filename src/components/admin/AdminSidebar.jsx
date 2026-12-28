import { Link, NavLink } from 'react-router-dom'

const adminLinks = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/jobs', label: 'Manage Jobs' },
  { to: '/admin/applications', label: 'Applications' },
  { to: '/admin/interviews', label: 'Interviews' },
  { to: '/admin/reports', label: 'Reports' },
]

// Left sidebar for the admin area. On phones it slides in over the page.
export default function AdminSidebar({ adminName = 'Administrator', open = false, onClose }) {
  return (
    <>
      <aside className={`admin-sidebar${open ? ' open' : ''}`} aria-label="Admin navigation">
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

      {open && <div className="admin-overlay" onClick={onClose} aria-hidden="true" />}
    </>
  )
}
