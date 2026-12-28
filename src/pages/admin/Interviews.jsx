import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import InterviewForm from '../../components/admin/InterviewForm'
import Loader from '../../components/common/Loader'
import Modal from '../../components/common/Modal'
import { getAllApplications } from '../../services/applicationService'
import { getAllInterviews, scheduleInterview } from '../../services/interviewService'
import { APPLICATION_STATUS, getQualificationLabel } from '../../utils/constants'
import { dateTimeSortValue, formatDate, formatTime } from '../../utils/validators'

export default function Interviews() {
  const [applications, setApplications] = useState([])
  const [interviews, setInterviews] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // The applicant being scheduled or rescheduled: { application, interview }
  const [formTarget, setFormTarget] = useState(null)

  // The Applications page can send the admin here with ?application=<id>.
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedApplicationId = searchParams.get('application')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [allApplications, allInterviews] = await Promise.all([
        getAllApplications(),
        getAllInterviews(),
      ])
      setApplications(allApplications)
      setInterviews(allInterviews)
    } catch (err) {
      setError(err?.message || 'Unable to load interviews right now. Please try again.')
      setApplications([])
      setInterviews({})
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Open the correct form when the page is opened from the "Schedule Interview" link.
  useEffect(() => {
    if (loading || error || !requestedApplicationId) return

    const application = applications.find((item) => item.id === requestedApplicationId)
    const interview = application ? interviews[application.id] || null : null

    if (application && application.status === APPLICATION_STATUS.SHORTLISTED) {
      setFormTarget({ application, interview: null })
    } else if (
      application &&
      application.status === APPLICATION_STATUS.INVITED &&
      interview
    ) {
      setFormTarget({ application, interview })
    }

    // Remove the parameter so the form does not open again after it is closed.
    setSearchParams({}, { replace: true })
  }, [loading, error, requestedApplicationId, applications, interviews, setSearchParams])

  // Shortlisted applicants who have not been given an interview date yet.
  const awaitingInterview = useMemo(
    () =>
      applications.filter(
        (application) => application.status === APPLICATION_STATUS.SHORTLISTED
      ),
    [applications]
  )

  // Invited applicants with their saved interview details, earliest interview first.
  const scheduledInterviews = useMemo(() => {
    return applications
      .filter(
        (application) =>
          application.status === APPLICATION_STATUS.INVITED && Boolean(interviews[application.id])
      )
      .map((application) => ({ application, interview: interviews[application.id] }))
      .sort((first, second) => {
        const difference =
          dateTimeSortValue(first.interview.date, first.interview.time) -
          dateTimeSortValue(second.interview.date, second.interview.time)
        if (difference !== 0) return difference
        return String(first.application.applicantName || '').localeCompare(
          String(second.application.applicantName || '')
        )
      })
  }, [applications, interviews])

  function openScheduleModal(application) {
    setMessage('')
    setFormTarget({ application, interview: null })
  }

  function openRescheduleModal(application, interview) {
    setMessage('')
    setFormTarget({ application, interview })
  }

  function closeFormModal() {
    setFormTarget(null)
  }

  // InterviewForm calls this. If it throws, the form shows the error inside the modal.
  async function handleSaveInterview(interviewData) {
    if (!formTarget) return

    const { application, interview } = formTarget
    const savedInterview = await scheduleInterview(application, interviewData)

    setInterviews((previous) => ({ ...previous, [application.id]: savedInterview }))
    setApplications((previous) =>
      previous.map((item) =>
        item.id === application.id ? { ...item, status: APPLICATION_STATUS.INVITED } : item
      )
    )
    setFormTarget(null)
    setMessage(
      `${interview ? 'Interview rescheduled' : 'Interview scheduled'} for ${
        application.applicantName || 'the applicant'
      }: ${formatDate(savedInterview.date)} at ${formatTime(savedInterview.time)}, ${
        savedInterview.venue
      }.`
    )
  }

  const isReschedule = Boolean(formTarget?.interview)

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Interviews</h1>
          <p>Schedule interviews for shortlisted applicants and update their details when needed.</p>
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

      {loading && <Loader text="Loading interviews..." />}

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
          {/* ---------- Shortlisted applicants waiting for an interview ---------- */}
          <section className="panel">
            <div className="panel-header">
              <h2>Shortlisted Applicants Awaiting Interview</h2>
              <span className="badge badge-closed">{awaitingInterview.length} waiting</span>
            </div>
            <p className="panel-subtitle">
              Only Shortlisted applicants can be scheduled. Saving an interview sets the application
              to &ldquo;Invited for Interview&rdquo;.
            </p>

            {awaitingInterview.length === 0 ? (
              <p className="muted mb-0">
                No shortlisted applicants are waiting for an interview. Run automatic shortlisting or
                shortlist applicants from the Applications page first.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Applicant</th>
                      <th>Job</th>
                      <th>Qualification</th>
                      <th>Experience</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {awaitingInterview.map((application) => (
                      <tr key={application.id}>
                        <td className="cell-name">{application.applicantName || 'Applicant'}</td>
                        <td>{application.jobTitle || 'Untitled vacancy'}</td>
                        <td>{getQualificationLabel(application.qualificationAtApply)}</td>
                        <td className="cell-nowrap">
                          {Number(application.experienceAtApply) || 0} year(s)
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => openScheduleModal(application)}
                          >
                            Schedule Interview
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ---------- Scheduled interviews ---------- */}
          <section className="panel">
            <div className="panel-header">
              <h2>Scheduled Interviews</h2>
              <span className="badge badge-open">{scheduledInterviews.length} scheduled</span>
            </div>
            <p className="panel-subtitle">
              Applicants can see these details on their My Applications page. Use Reschedule to
              change the date, time or venue.
            </p>

            {scheduledInterviews.length === 0 ? (
              <p className="muted mb-0">No interviews have been scheduled yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Applicant</th>
                      <th>Job</th>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Venue</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scheduledInterviews.map(({ application, interview }) => (
                      <tr key={application.id}>
                        <td className="cell-name">{application.applicantName || 'Applicant'}</td>
                        <td>{application.jobTitle || 'Untitled vacancy'}</td>
                        <td className="cell-nowrap">{formatDate(interview.date)}</td>
                        <td className="cell-nowrap">{formatTime(interview.time)}</td>
                        <td>{interview.venue || 'Not available'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openRescheduleModal(application, interview)}
                          >
                            Reschedule
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* ---------- Schedule / reschedule form ---------- */}
      <Modal
        isOpen={Boolean(formTarget)}
        onClose={closeFormModal}
        title={isReschedule ? 'Reschedule Interview' : 'Schedule Interview'}
        wide
      >
        {formTarget && (
          <InterviewForm
            key={`${formTarget.application.id}-${isReschedule ? 'reschedule' : 'schedule'}`}
            application={formTarget.application}
            initialInterview={formTarget.interview}
            onSubmit={handleSaveInterview}
            onCancel={closeFormModal}
          />
        )}
      </Modal>
    </>
  )
}
