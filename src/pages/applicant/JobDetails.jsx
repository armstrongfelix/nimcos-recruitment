import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import ApplyForm from '../../components/applications/ApplyForm'
import Loader from '../../components/common/Loader'
import StatusBadge from '../../components/common/StatusBadge'
import useAuth from '../../hooks/useAuth'
import { getApplicantApplicationForJob } from '../../services/applicationService'
import { getJobById, isJobOpen } from '../../services/jobService'
import { APPLICATION_STATUS, getQualificationLabel, JOB_STATUS } from '../../utils/constants'
import { formatDate, toDate } from '../../utils/validators'

export default function JobDetails() {
  const { id } = useParams()
  const location = useLocation()
  const { user, profile, isAdmin, loading: authLoading } = useAuth()

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [applicationCheck, setApplicationCheck] = useState({
    jobId: null,
    status: 'idle',
    application: null,
    error: '',
  })
  const [checkAttempt, setCheckAttempt] = useState(0)

  const loadJob = useCallback(async () => {
    setLoading(true)
    setError('')
    setJob(null)

    try {
      setJob(await getJobById(id))
    } catch (err) {
      setError(err?.message || 'Unable to load this vacancy right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadJob()
  }, [loadJob])

  // Signed-in applicants: find out whether they already applied for this job.
  const applicantUid = user && !isAdmin ? user.uid : null

  useEffect(() => {
    if (!applicantUid || !id) return undefined

    let cancelled = false
    setApplicationCheck({ jobId: id, status: 'loading', application: null, error: '' })

    getApplicantApplicationForJob(applicantUid, id)
      .then((existing) => {
        if (!cancelled) {
          setApplicationCheck({ jobId: id, status: 'done', application: existing, error: '' })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setApplicationCheck({
            jobId: id,
            status: 'error',
            application: null,
            error:
              err?.message || 'Unable to check your application status right now. Please try again.',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [applicantUid, id, checkAttempt])

  if (loading) {
    return (
      <div className="container page">
        <Loader text="Loading vacancy details..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="container page">
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <div className="actions-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={loadJob}>
              Try Again
            </button>
            <Link to="/jobs" className="btn btn-outline btn-sm">
              Back to Vacancies
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!job) {
    return (
      <div className="container page">
        <div className="empty-state">
          <h3>Vacancy not found</h3>
          <p>The vacancy you are looking for does not exist or may have been removed.</p>
          <Link to="/jobs" className="btn btn-primary">
            Back to Vacancies
          </Link>
        </div>
      </div>
    )
  }

  const deadline = toDate(job.deadline)
  const deadlinePassed = !deadline || deadline.getTime() <= Date.now()
  const acceptingApplications = isJobOpen(job)
  const postedDate = toDate(job.postedDate)

  const applicationReady = applicationCheck.jobId === id && applicationCheck.status === 'done'
  const applicationFailed = applicationCheck.jobId === id && applicationCheck.status === 'error'
  const applicationLoading = !applicationReady && !applicationFailed

  return (
    <div className="container page">
      <Link to="/jobs" className="back-link">
        Back to Vacancies
      </Link>

      <div className="page-header">
        <div>
          <p className="job-dept">{job.department || 'General'}</p>
          <h1>{job.title || 'Untitled vacancy'}</h1>
          <p>{postedDate ? `Posted ${formatDate(postedDate)}` : 'Recently posted'}</p>
        </div>
        <span className={`badge ${acceptingApplications ? 'badge-open' : 'badge-closed'}`}>
          {acceptingApplications ? 'Open' : 'Closed'}
        </span>
      </div>

      <div className="job-detail-grid">
        <section className="card">
          <h2>Job Description</h2>
          <p className="description-text">{job.description}</p>
          <hr />
          <h3>Requirements</h3>
          <ul className="detail-list">
            <li>
              <span className="label">Minimum Qualification</span>
              <span>{getQualificationLabel(job.qualificationRequired)}</span>
            </li>
            <li>
              <span className="label">Minimum Experience</span>
              <span>{Number(job.minExperience) || 0} year(s)</span>
            </li>
            <li>
              <span className="label">Application Deadline</span>
              <span>{formatDate(job.deadline)}</span>
            </li>
          </ul>
        </section>

        <aside className="card sticky-card">
          <h3>Application</h3>

          {job.status !== JOB_STATUS.OPEN && (
            <div className="alert alert-warning">
              This vacancy is closed and no longer accepts applications.
            </div>
          )}

          {job.status === JOB_STATUS.OPEN && deadlinePassed && (
            <div className="alert alert-warning">
              The application deadline ({formatDate(job.deadline)}) has passed. This vacancy no
              longer accepts applications.
            </div>
          )}

          {acceptingApplications && authLoading && <Loader text="Checking your account..." />}

          {acceptingApplications && !authLoading && !user && (
            <>
              <p className="muted">
                Login or create an applicant account to apply for this position.
              </p>
              <div className="button-stack">
                <Link to="/login" state={{ from: location }} className="btn btn-primary btn-block">
                  Login to Apply
                </Link>
                <Link
                  to="/register"
                  state={{ from: location }}
                  className="btn btn-secondary btn-block"
                >
                  Create Applicant Account
                </Link>
              </div>
            </>
          )}

          {acceptingApplications && !authLoading && user && isAdmin && (
            <div className="alert alert-info">
              Only applicant accounts can apply for vacancies. Use the admin panel to manage this
              job.
            </div>
          )}

          {acceptingApplications && !authLoading && user && !isAdmin && (
            <>
              {!profile && (
                <div className="alert alert-warning">
                  We could not load your applicant profile. Please log out and sign in again.
                </div>
              )}

              {profile && applicationLoading && <Loader text="Checking your application..." />}

              {profile && applicationFailed && (
                <div className="alert alert-error" role="alert">
                  <p>{applicationCheck.error}</p>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setCheckAttempt((attempt) => attempt + 1)}
                  >
                    Try Again
                  </button>
                </div>
              )}

              {profile && applicationReady && applicationCheck.application && (
                <div className="alert alert-info" role="status">
                  <p>
                    You have already applied for this vacancy
                    {applicationCheck.application.dateApplied
                      ? ` on ${formatDate(applicationCheck.application.dateApplied)}`
                      : ''}
                    .
                  </p>
                  <p>
                    Current status:{' '}
                    <StatusBadge status={applicationCheck.application.status} />
                  </p>
                  <Link to="/my-applications" className="btn btn-secondary btn-block">
                    View My Applications
                  </Link>
                </div>
              )}

              {profile && applicationReady && !applicationCheck.application && (
                <>
                  <p className="muted">
                    Upload your CV as a PDF file and submit your application below.
                  </p>
                  <ApplyForm
                    uid={user.uid}
                    profile={profile}
                    job={job}
                    onApplied={() =>
                      setApplicationCheck({
                        jobId: job.id,
                        status: 'done',
                        application: {
                          id: `${user.uid}_${job.id}`,
                          applicantId: user.uid,
                          jobId: job.id,
                          jobTitle: job.title,
                          status: APPLICATION_STATUS.PENDING,
                          dateApplied: null,
                        },
                        error: '',
                      })
                    }
                  />
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
