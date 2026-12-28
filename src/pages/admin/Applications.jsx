import { useCallback, useEffect, useMemo, useState } from 'react'
import ApplicationCard from '../../components/applications/ApplicationCard'
import ApplicationTable from '../../components/applications/ApplicationTable'
import FormInput from '../../components/common/FormInput'
import Loader from '../../components/common/Loader'
import Modal from '../../components/common/Modal'
import {
  downloadCv,
  getAllApplications,
  runShortlisting,
  updateApplicationStatus,
} from '../../services/applicationService'
import { getAllJobs } from '../../services/jobService'
import {
  APPLICATION_STATUS,
  APPLICATION_STATUSES,
  getManualStatusOptions,
  getQualificationLabel,
} from '../../utils/constants'
import { isPastDeadline, isQualified } from '../../utils/shortlist'
import { formatDate } from '../../utils/validators'

const STATUS_FILTER_OPTIONS = APPLICATION_STATUSES.map((status) => ({
  value: status,
  label: status,
}))

export default function Applications() {
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Table filters
  const [jobFilter, setJobFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Automatic shortlisting
  const [shortlistJobId, setShortlistJobId] = useState('')
  const [showShortlistModal, setShowShortlistModal] = useState(false)
  const [shortlisting, setShortlisting] = useState(false)
  const [shortlistError, setShortlistError] = useState('')

  // Manual status change: { application, newStatus }
  const [statusTarget, setStatusTarget] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusError, setStatusError] = useState('')

  // Id of the application whose CV is being downloaded
  const [downloadingId, setDownloadingId] = useState('')

  // Messages shown at the top of the page
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [allJobs, allApplications] = await Promise.all([getAllJobs(), getAllApplications()])
      setJobs(allJobs)
      setApplications(allApplications)
    } catch (err) {
      setError(err?.message || 'Unable to load applications right now. Please try again.')
      setJobs([])
      setApplications([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const jobOptions = useMemo(
    () => jobs.map((job) => ({ value: job.id, label: job.title || 'Untitled vacancy' })),
    [jobs]
  )

  const filteredApplications = useMemo(() => {
    return applications.filter((application) => {
      const matchesJob = !jobFilter || application.jobId === jobFilter
      const matchesStatus = !statusFilter || application.status === statusFilter
      return matchesJob && matchesStatus
    })
  }, [applications, jobFilter, statusFilter])

  const hasFilters = Boolean(jobFilter || statusFilter)

  const shortlistJob = useMemo(
    () => jobs.find((job) => job.id === shortlistJobId) || null,
    [jobs, shortlistJobId]
  )

  // Explain whether shortlisting can run for the selected job.
  const shortlistInfo = useMemo(() => {
    if (!shortlistJob) {
      return {
        canRun: false,
        pendingCount: 0,
        message: 'Select a job to check whether it is ready for shortlisting.',
      }
    }

    const pendingCount = applications.filter(
      (application) =>
        application.jobId === shortlistJob.id &&
        application.status === APPLICATION_STATUS.PENDING
    ).length

    if (!isPastDeadline(shortlistJob)) {
      return {
        canRun: false,
        pendingCount,
        message: `Shortlisting can only run after the application deadline (${formatDate(
          shortlistJob.deadline
        )}).`,
      }
    }

    if (pendingCount === 0) {
      return {
        canRun: false,
        pendingCount,
        message: 'The deadline has passed, but there are no Pending applications for this job.',
      }
    }

    return {
      canRun: true,
      pendingCount,
      message: `${pendingCount} Pending ${
        pendingCount === 1 ? 'application is' : 'applications are'
      } ready to be reviewed against this job's requirements.`,
    }
  }, [applications, shortlistJob])

  function clearFilters() {
    setJobFilter('')
    setStatusFilter('')
  }

  async function handleDownloadCv(application) {
    setMessage('')
    setActionError('')
    setDownloadingId(application.id)

    try {
      const fileName = await downloadCv(application.id)
      setMessage(`CV downloaded: ${fileName}`)
    } catch (err) {
      setActionError(err?.message || 'The CV could not be downloaded. Please try again.')
    } finally {
      setDownloadingId('')
    }
  }

  function openStatusModal(application, newStatus) {
    setMessage('')
    setActionError('')
    setStatusError('')
    setStatusTarget({ application, newStatus })
  }

  function closeStatusModal() {
    if (updatingStatus) return
    setStatusTarget(null)
    setStatusError('')
  }

  async function handleConfirmStatusChange() {
    if (!statusTarget) return

    const { application, newStatus } = statusTarget

    // Check the status flow rule again before saving.
    if (!getManualStatusOptions(application.status).includes(newStatus)) {
      setStatusError(`An application that is "${application.status}" cannot be changed to "${newStatus}".`)
      return
    }

    setUpdatingStatus(true)
    setStatusError('')

    try {
      await updateApplicationStatus(application.id, application.status, newStatus)

      setApplications((previous) =>
        previous.map((item) =>
          item.id === application.id ? { ...item, status: newStatus } : item
        )
      )
      setStatusTarget(null)
      setMessage(
        `${application.applicantName || 'Applicant'}: status changed from "${
          application.status
        }" to "${newStatus}".`
      )
    } catch (err) {
      setStatusError(err?.message || 'The status could not be changed. Please try again.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  function openShortlistModal() {
    setMessage('')
    setActionError('')
    setShortlistError('')
    setShowShortlistModal(true)
  }

  function closeShortlistModal() {
    if (shortlisting) return
    setShowShortlistModal(false)
    setShortlistError('')
  }

  async function handleConfirmShortlist() {
    if (!shortlistJob) return

    const job = shortlistJob
    setShortlisting(true)
    setShortlistError('')

    try {
      const result = await runShortlisting(job, applications)

      // Update the rows on screen using the same rule that was saved to Firestore.
      setApplications((previous) =>
        previous.map((application) => {
          if (
            application.jobId !== job.id ||
            application.status !== APPLICATION_STATUS.PENDING
          ) {
            return application
          }

          return {
            ...application,
            status: isQualified(application, job)
              ? APPLICATION_STATUS.SHORTLISTED
              : APPLICATION_STATUS.NOT_SELECTED,
          }
        })
      )

      setShowShortlistModal(false)
      setMessage(
        `Shortlisting complete for "${job.title}": ${result.shortlistedCount} shortlisted and ${result.notSelectedCount} not selected.`
      )
    } catch (err) {
      setShortlistError(err?.message || 'Shortlisting could not be completed. Please try again.')
    } finally {
      setShortlisting(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Applications</h1>
          <p>Review applications, download CVs, change statuses and run automatic shortlisting.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadData} disabled={loading}>
          Refresh
        </button>
      </div>

      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {loading && <Loader text="Loading applications..." />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadData}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* ---------- Automatic shortlisting ---------- */}
          <section className="panel">
            <div className="panel-header">
              <h2>Automatic Shortlisting</h2>
            </div>
            <p className="panel-subtitle">
              After a job&apos;s deadline, shortlisting checks every Pending applicant for that job.
              Applicants who meet both the required qualification and the minimum experience become
              Shortlisted; the rest become Not Selected.
            </p>

            {jobs.length === 0 ? (
              <p className="muted mb-0">
                Post a job first. Shortlisting works on the applications of a job after its
                deadline.
              </p>
            ) : (
              <>
                <div className="shortlist-controls">
                  <FormInput
                    label="Select job"
                    name="shortlistJob"
                    type="select"
                    value={shortlistJobId}
                    onChange={(event) => {
                      setShortlistJobId(event.target.value)
                      setShortlistError('')
                    }}
                    options={jobOptions}
                    placeholder="Select a job"
                    hint="Only Pending applications for this job will change."
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={openShortlistModal}
                    disabled={!shortlistInfo.canRun}
                  >
                    Run Shortlisting
                  </button>
                </div>
                <p className={`shortlist-note${shortlistInfo.canRun ? ' ready' : ''}`}>
                  {shortlistInfo.message}
                </p>
              </>
            )}
          </section>

          {/* ---------- Filters ---------- */}
          {applications.length > 0 && (
            <div className="filters-bar">
              <FormInput
                label="Filter by job"
                name="jobFilter"
                type="select"
                value={jobFilter}
                onChange={(event) => setJobFilter(event.target.value)}
                options={jobOptions}
                placeholder="All jobs"
              />
              <FormInput
                label="Filter by status"
                name="statusFilter"
                type="select"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                options={STATUS_FILTER_OPTIONS}
                placeholder="All statuses"
              />
              {hasFilters && (
                <button type="button" className="btn btn-outline" onClick={clearFilters}>
                  Clear Filters
                </button>
              )}
            </div>
          )}

          {/* ---------- Empty states ---------- */}
          {applications.length === 0 && (
            <div className="empty-state">
              <h3>No applications yet</h3>
              <p>Applications submitted by applicants will appear here.</p>
            </div>
          )}

          {applications.length > 0 && (
            <>
              <p className="search-summary">
                Showing {filteredApplications.length} of {applications.length}{' '}
                {applications.length === 1 ? 'application' : 'applications'}.
              </p>

              {filteredApplications.length === 0 ? (
                <div className="empty-state">
                  <h3>No applications match these filters</h3>
                  <p>Try a different job or status, or clear the filters to see all applications.</p>
                  <button type="button" className="btn btn-outline" onClick={clearFilters}>
                    Clear Filters
                  </button>
                </div>
              ) : (
                <>
                  <ApplicationTable
                    applications={filteredApplications}
                    downloadingId={downloadingId}
                    onDownloadCv={handleDownloadCv}
                    onStatusChange={openStatusModal}
                  />

                  <div className="applications-cards">
                    {filteredApplications.map((application) => (
                      <ApplicationCard
                        key={application.id}
                        application={application}
                        downloading={downloadingId === application.id}
                        onDownloadCv={handleDownloadCv}
                        onStatusChange={openStatusModal}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* ---------- Confirm shortlisting ---------- */}
      <Modal
        isOpen={showShortlistModal}
        onClose={closeShortlistModal}
        title="Run automatic shortlisting?"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              onClick={closeShortlistModal}
              disabled={shortlisting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleConfirmShortlist}
              disabled={shortlisting}
            >
              {shortlisting ? 'Shortlisting...' : 'Yes, Run Shortlisting'}
            </button>
          </>
        }
      >
        {shortlistJob && (
          <>
            <p>
              Shortlist Pending applications for <strong>{shortlistJob.title}</strong>?
            </p>

            <ul className="detail-list">
              <li>
                <span className="label">Required qualification</span>
                <span>{getQualificationLabel(shortlistJob.qualificationRequired)}</span>
              </li>
              <li>
                <span className="label">Minimum experience</span>
                <span>{Number(shortlistJob.minExperience) || 0} year(s)</span>
              </li>
              <li>
                <span className="label">Deadline</span>
                <span>{formatDate(shortlistJob.deadline)} (passed)</span>
              </li>
              <li>
                <span className="label">Pending applications</span>
                <span>{shortlistInfo.pendingCount}</span>
              </li>
            </ul>

            <p className="mt-2">
              Applicants who meet <strong>both</strong> requirements will be set to{' '}
              <strong>Shortlisted</strong>. All other Pending applicants for this job will be set to{' '}
              <strong>Not Selected</strong>. Applications that are already Shortlisted, Invited for
              Interview, Employed or Not Selected will not change.
            </p>

            {shortlistError && (
              <div className="alert alert-error" role="alert">
                {shortlistError}
              </div>
            )}
          </>
        )}
      </Modal>

      {/* ---------- Confirm manual status change ---------- */}
      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={closeStatusModal}
        title="Change application status?"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              onClick={closeStatusModal}
              disabled={updatingStatus}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${
                statusTarget?.newStatus === APPLICATION_STATUS.NOT_SELECTED
                  ? 'btn-danger'
                  : 'btn-primary'
              }`}
              onClick={handleConfirmStatusChange}
              disabled={updatingStatus}
            >
              {updatingStatus ? 'Saving...' : 'Yes, Change Status'}
            </button>
          </>
        }
      >
        {statusTarget && (
          <>
            <p>
              Change the application of{' '}
              <strong>{statusTarget.application.applicantName || 'this applicant'}</strong> for{' '}
              <strong>{statusTarget.application.jobTitle || 'this vacancy'}</strong> from{' '}
              <strong>{statusTarget.application.status}</strong> to{' '}
              <strong>{statusTarget.newStatus}</strong>?
            </p>

            {statusTarget.newStatus === APPLICATION_STATUS.NOT_SELECTED && (
              <p className="muted mb-0">
                Not Selected is a final status. The applicant cannot be moved forward after this.
              </p>
            )}

            {statusError && (
              <div className="alert alert-error mt-2" role="alert">
                {statusError}
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  )
}
