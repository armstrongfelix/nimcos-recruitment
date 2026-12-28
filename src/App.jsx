import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import './styles/global.css'
import './styles/forms.css'
import './styles/admin.css'
import AdminRoute from './components/routes/AdminRoute'
import ProtectedRoute from './components/routes/ProtectedRoute'
import AdminLayout from './layouts/AdminLayout'
import PublicLayout from './layouts/PublicLayout'
import AdminLogin from './pages/admin/AdminLogin'
import Applications from './pages/admin/Applications'
import Dashboard from './pages/admin/Dashboard'
import Interviews from './pages/admin/Interviews'
import ManageJobs from './pages/admin/ManageJobs'
import PostJob from './pages/admin/PostJob'
import Reports from './pages/admin/Reports'
import Home from './pages/applicant/Home'
import JobDetails from './pages/applicant/JobDetails'
import Login from './pages/applicant/Login'
import MyApplications from './pages/applicant/MyApplications'
import Register from './pages/applicant/Register'
import Vacancies from './pages/applicant/Vacancies'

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
            <Route path="/admin" element={<Dashboard />} />
            <Route path="/admin/jobs" element={<ManageJobs />} />
            <Route path="/admin/jobs/new" element={<PostJob />} />
            <Route path="/admin/jobs/:id/edit" element={<PostJob />} />
            <Route path="/admin/applications" element={<Applications />} />
            <Route path="/admin/interviews" element={<Interviews />} />
            <Route path="/admin/reports" element={<Reports />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
