import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import './styles/global.css'
import './styles/forms.css'
import './styles/admin.css'
import AdminRoute from './components/routes/AdminRoute'
import ProtectedRoute from './components/routes/ProtectedRoute'
import AdminLayout from './layouts/AdminLayout'
import PublicLayout from './layouts/PublicLayout'
import AdminLogin from './pages/admin/AdminLogin'
import ManageJobs from './pages/admin/ManageJobs'
import PostJob from './pages/admin/PostJob'
import Home from './pages/applicant/Home'
import JobDetails from './pages/applicant/JobDetails'
import Login from './pages/applicant/Login'
import MyApplications from './pages/applicant/MyApplications'
import Register from './pages/applicant/Register'
import Vacancies from './pages/applicant/Vacancies'

// Temporary placeholder for screens that are built in later phases.
function PlaceholderPage({ title, description, admin = false }) {
  const content = (
    <>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      <div className="card">
        <p className="muted mb-0">
          This screen is under construction and will be completed in an upcoming phase.
        </p>
      </div>
    </>
  )

  if (admin) {
    return content
  }

  return <div className="container page">{content}</div>
}

function NotFound() {
  return (
    <div className="container page">
      <div className="card">
        <h1>Page Not Found</h1>
        <p className="muted">The page you are looking for does not exist or has been moved.</p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public layout: top navbar, page content and footer */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/jobs" element={<Vacancies />} />
          <Route path="/jobs/:id" element={<JobDetails />} />

          {/* Signed-in applicant only */}
          <Route element={<ProtectedRoute />}>
            <Route path="/my-applications" element={<MyApplications />} />
          </Route>

          {/* Unknown URL */}
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Admin login has no sidebar and no public navbar */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* Admin area: AdminRoute guards it, AdminLayout adds the sidebar */}
        <Route element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route
              path="/admin"
              element={
                <PlaceholderPage admin title="Dashboard" description="Overview of recruitment activity." />
              }
            />
            <Route path="/admin/jobs" element={<ManageJobs />} />
            <Route path="/admin/jobs/new" element={<PostJob />} />
            <Route path="/admin/jobs/:id/edit" element={<PostJob />} />
            <Route
              path="/admin/applications"
              element={
                <PlaceholderPage
                  admin
                  title="Applications"
                  description="Review applications, shortlist candidates and download CVs."
                />
              }
            />
            <Route
              path="/admin/interviews"
              element={
                <PlaceholderPage
                  admin
                  title="Interviews"
                  description="Schedule and manage interview invitations."
                />
              }
            />
            <Route
              path="/admin/reports"
              element={
                <PlaceholderPage
                  admin
                  title="Reports"
                  description="Recruitment reports and printing."
                />
              }
            />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
