import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Loader from '../../components/common/Loader'
import JobList from '../../components/jobs/JobList'
import useAuth from '../../hooks/useAuth'
import { getOpenJobs } from '../../services/jobService'

const steps = [
  {
    number: '1',
    title: 'Create an account',
    text: 'Register with your name, email, phone number, qualification and years of experience.',
  },
  {
    number: '2',
    title: 'Apply with your CV',
    text: 'Open a vacancy, confirm you meet the requirements and upload your CV as a PDF file (maximum 700 KB).',
  },
  {
    number: '3',
    title: 'Track your progress',
    text: 'Log in at any time to follow your application status and view any interview invitation.',
  },
]

const LATEST_JOBS_COUNT = 3

export default function Home() {
  const { user, isAdmin } = useAuth()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadJobs = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const openJobs = await getOpenJobs()
      setJobs(openJobs.slice(0, LATEST_JOBS_COUNT))
    } catch (err) {
      setError(err?.message || 'Unable to load vacancies right now. Please try again.')
      setJobs([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  return (
    <div className="container page">
      <section className="section">
        <div className="hero">
          <div className="hero-content">
            <span className="hero-kicker">
              Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd
            </span>
            <h1>Welcome to the NIMCOS Staff Recruitment Portal</h1>
            <p>
              Apply for vacant positions, upload your CV and follow every stage of your
              application in one place.
            </p>
            <div className="hero-actions">
              <Link to="/jobs" className="btn btn-light btn-lg">
                View Open Vacancies
              </Link>
              {!user && (
                <>
                  <Link to="/register" className="btn btn-outline-light btn-lg">
                    Create Account
                  </Link>
                  <Link to="/login" className="btn btn-outline-light btn-lg">
                    Login
                  </Link>
                </>
              )}
              {user && isAdmin && (
                <Link to="/admin" className="btn btn-outline-light btn-lg">
                  Admin Dashboard
                </Link>
              )}
              {user && !isAdmin && (
                <Link to="/my-applications" className="btn btn-outline-light btn-lg">
                  My Applications
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-header">
          <h2>How it works</h2>
        </div>
        <div className="grid grid-3">
          {steps.map((step) => (
            <div className="card" key={step.number}>
              <p className="job-dept">Step {step.number}</p>
              <h3>{step.title}</h3>
              <p className="muted mb-0">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-header">
          <div>
            <h2>Latest Open Vacancies</h2>
            <p className="muted mb-0">
              Recently posted positions that are still accepting applications.
            </p>
          </div>
          <Link to="/jobs" className="btn btn-secondary btn-sm">
            View All Vacancies
          </Link>
        </div>

        {loading && <Loader text="Loading open vacancies..." />}

        {!loading && error && (
          <div className="alert alert-error" role="alert">
            <p>{error}</p>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadJobs}>
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && jobs.length === 0 && (
          <div className="empty-state">
            <h3>No open vacancies at the moment</h3>
            <p>New positions are posted regularly. Please check back soon.</p>
          </div>
        )}

        {!loading && !error && jobs.length > 0 && <JobList jobs={jobs} />}
      </section>
    </div>
  )
}
