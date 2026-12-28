import { Link } from 'react-router-dom'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-inner">
          <div>
            <h3>NIMCOS</h3>
            <p>Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd.</p>
            <p>Automated Online Staff Recruitment System.</p>
          </div>

          <div>
            <h3>Quick Links</h3>
            <ul>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/jobs">Vacancies</Link>
              </li>
              <li>
                <Link to="/register">Register</Link>
              </li>
              <li>
                <Link to="/login">Applicant Login</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3>Staff Access</h3>
            <ul>
              <li>
                <Link to="/admin/login">Admin / HR Login</Link>
              </li>
            </ul>
            <p className="mt-1">
              For help with an application, contact the NIMCOS recruitment office.
            </p>
          </div>
        </div>

        <div className="footer-bottom">&copy; {year} NIMCOS. All rights reserved.</div>
      </div>
    </footer>
  )
}
