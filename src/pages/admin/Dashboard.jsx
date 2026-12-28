import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StatCard from '../../components/admin/StatCard'
import Loader from '../../components/common/Loader'
import { getDashboardStats } from '../../services/reportService'

const EMPTY_STATS = {
  totalApplicants: 0,
  totalJobs: 0,
  openJobs: 0,
  totalApplications: 0,
  shortlisted: 0,
  employed: 0,
}

export default function Dashboard() {
  const [stats, setStats] = useState(EMPTY_STATS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadStats = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setStats(await getDashboardStats())
    } catch (err) {
      setError(err?.message || 'Unable to load the dashboard right now. Please try again.')
      setStats(EMPTY_STATS)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  const hasActivity = stats.totalApplicants + stats.totalJobs + stats.totalApplications > 0

  const cards = [
    {
      label: 'Total Applicants',
      value: stats.totalApplicants,
      note: 'Registered applicant accounts',
      tone: 'grey',
    },
    {
      label: 'Total Jobs',
      value: stats.totalJobs,
      note: 'All vacancies posted',
      tone: '',
    },
    {
      label: 'Open Jobs',
      value: stats.openJobs,
      note: 'Open and before the deadline',
      tone: 'green',
    },
    {
      label: 'Total Applications',
      value: stats.totalApplications,
      note: 'Applications received',
      tone: 'blue',
    },
    {
      label: 'Shortlisted',
      value: stats.shortlisted,
      note: 'Waiting for an interview',
      tone: 'amber',
    },
    {
      label: 'Employed',
      value: stats.employed,
      note: 'Candidates hired',
      tone: 'green',
    },
  ]

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Overview of applicants, vacancies and applications in the recruitment system.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadStats} disabled={loading}>
          Refresh
        </button>
      </div>

      {loading && <Loader text="Loading dashboard..." />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadStats}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="stats-grid">
            {cards.map((card) => (
              <StatCard
                key={card.label}
                label={card.label}
                value={card.value}
                note={card.note}
                tone={card.tone}
              />
            ))}
          </div>

          {hasActivity ? (
            <section className="panel">
              <div className="panel-header">
                <h2>Quick Actions</h2>
              </div>
              <div className="actions-row">
                <Link to="/admin/jobs/new" className="btn btn-primary">
                  Post a New Job
                </Link>
                <Link to="/admin/applications" className="btn btn-secondary">
                  Review Applications
                </Link>
                <Link to="/admin/interviews" className="btn btn-secondary">
                  Manage Interviews
                </Link>
                <Link to="/admin/reports" className="btn btn-outline">
                  View Reports
                </Link>
              </div>
            </section>
          ) : (
            <div className="empty-state">
              <h3>No recruitment activity yet</h3>
              <p>
                Start by posting a job. Registered applicants will then be able to apply for it and
                the numbers above will update.
              </p>
              <Link to="/admin/jobs/new" className="btn btn-primary">
                Post a Job
              </Link>
            </div>
          )}
        </>
      )}
    </>
  )
}
