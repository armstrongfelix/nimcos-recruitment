import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Loader from '../../components/common/Loader'
import Modal from '../../components/common/Modal'
import JobList from '../../components/jobs/JobList'
import { closeJob, getAllJobs } from '../../services/jobService'
import { JOB_STATUS } from '../../utils/constants'

export default function ManageJobs() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [jobToClose, setJobToClose] = useState(null)
  const [closing, setClosing] = useState(false)
  const [closeError, setCloseError] = useState('')

  const loadJobs = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setJobs(await getAllJobs())
    } catch (err) {
      setError(err?.message || 'Unable to load jobs right now. Please try again.')
      setJobs([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  function openCloseModal(job) {
    setMessage('')
    setCloseError('')
    setJobToClose(job)
  }

  function closeModal() {
    if (closing) return
    setJobToClose(null)
    setCloseError('')
  }

  async function handleConfirmClose() {
    if (!jobToClose) return

    setClosing(true)
    setCloseError('')

    try {
      await closeJob(jobToClose.id)
      setJobs((previous) =>
        previous.map((job) =>
          job.id === jobToClose.id ? { ...job, status: JOB_STATUS.CLOSED } : job
        )
      )
      setMessage(`"${jobToClose.title}" has been closed and no longer accepts applications.`)
      setJobToClose(null)
    } catch (err) {
      setCloseError(err?.message || 'The job could not be closed. Please try again.')
    } finally {
      setClosing(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Manage Jobs</h1>
          <p>Post new vacancies, update job details and close jobs that are no longer open.</p>
        </div>
        <Link to="/admin/jobs/new" className="btn btn-primary">
          Post New Job
        </Link>
      </div>

      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}

      {loading && <Loader text="Loading jobs..." />}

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
          <h3>No jobs posted yet</h3>
          <p>Create your first vacancy so applicants can start applying.</p>
          <Link to="/admin/jobs/new" className="btn btn-primary">
            Post a Job
          </Link>
        </div>
      )}

      {!loading && !error && jobs.length > 0 && (
        <JobList
          jobs={jobs}
          renderActions={(job) => (
            <>
              <Link to={`/admin/jobs/${job.id}/edit`} className="btn btn-secondary btn-sm">
                Edit
              </Link>
              {job.status === JOB_STATUS.OPEN && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => openCloseModal(job)}
                >
                  Close
                </button>
              )}
            </>
          )}
        />
      )}

      <Modal
        isOpen={Boolean(jobToClose)}
        onClose={closeModal}
        title="Close this job?"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              onClick={closeModal}
              disabled={closing}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleConfirmClose}
              disabled={closing}
            >
              {closing ? 'Closing...' : 'Yes, Close Job'}
            </button>
          </>
        }
      >
        {jobToClose && (
          <>
            <p>
              Close <strong>{jobToClose.title}</strong>? Applicants will no longer be able to apply
              for this vacancy.
            </p>
            <p className="muted mb-0">
              You can reopen it later by editing the job and setting its status back to Open.
            </p>
            {closeError && (
              <div className="alert alert-error mt-2" role="alert">
                {closeError}
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  )
}
