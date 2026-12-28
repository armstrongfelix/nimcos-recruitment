import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Loader from '../../components/common/Loader'
import StatusBadge from '../../components/common/StatusBadge'
import useAuth from '../../hooks/useAuth'
import {
  getApplicantApplications,
  getApplicantInterviews,
} from '../../services/applicationService'
import { APPLICATION_STATUS, getQualificationLabel } from '../../utils/constants'
import { formatDate, formatTime } from '../../utils/validators'

export default function MyApplications() {
  const { user } = useAuth()
  const uid = user?.uid

  const [applications, setApplications] = useState([])
  const [interviews, setInterviews] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadApplications = useCallback(async () => {
    if (!uid) return

    setLoading(true)
    setError('')

    try {
      const [myApplications, myInterviews] = await Promise.all([
        getApplicantApplications(uid),
        // Interview details are a bonus; a failure there should not hide the applications.
        getApplicantInterviews(uid).catch((interviewError) => {
          console.error('Could not load interview details:', interviewError)
          return {}
        }),
      ])

      setApplications(myApplications)
      setInterviews(myInterviews)
    } catch (err) {
      setError(err?.message || 'Unable to load your applications right now. Please try again.')
      setApplications([])
      setInterviews({})
    } finally {
      setLoading(false)
    }
  }, [uid])

  useEffect(() => {
    loadApplications()
  }, [loadApplications])

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <h1>My Applications</h1>
          <p>Track your job applications, their status and any interview invitations.</p>
        </div>
        <Link to="/jobs" className="btn btn-secondary">
          Browse Vacancies
        </Link>
      </div>

      {loading && <Loader text="Loading your applications..." />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadApplications}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && applications.length === 0 && (
        <div className="empty-state">
          <h3>You have not applied for any vacancy yet</h3>
          <p>Browse the current vacancies and submit your first application with your CV.</p>
          <Link to="/jobs" className="btn btn-primary">
            View Open Vacancies
          </Link>
        </div>
      )}

      {!loading && !error && applications.length > 0 && (
        <>
          <p className="muted">
            You have {applications.length}{' '}
            {applications.length === 1 ? 'application' : 'applications'}.
          </p>

          <div className="grid">
            {applications.map((application) => {
              const interview = interviews[application.id]
              const showInterview =
                application.status === APPLICATION_STATUS.INVITED && Boolean(interview)

              return (
                <article className="card application-card" key={application.id}>
                  <div className="application-card-header">
                    <h3>{application.jobTitle || 'Untitled vacancy'}</h3>
                    <StatusBadge status={application.status} />
                  </div>

                  <div className="application-meta">
                    <span>
                      <strong>Applied:</strong> {formatDate(application.dateApplied)}
                    </span>
                    <span>
                      <strong>Qualification:</strong>{' '}
                      {getQualificationLabel(application.qualificationAtApply)}
                    </span>
                    <span>
                      <strong>Experience:</strong> {Number(application.experienceAtApply) || 0}{' '}
                      year(s)
                    </span>
                  </div>

                  {showInterview && (
                    <div className="interview-box">
                      <h4>Interview Invitation</h4>
                      <p>
                        <strong>Date:</strong> {formatDate(interview.date)}
                      </p>
                      <p>
                        <strong>Time:</strong> {formatTime(interview.time)}
                      </p>
                      <p>
                        <strong>Venue:</strong> {interview.venue || 'Not available'}
                      </p>
                    </div>
                  )}

                  <div className="actions-row">
                    <Link to={`/jobs/${application.jobId}`} className="btn btn-outline btn-sm">
                      View Job Details
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
