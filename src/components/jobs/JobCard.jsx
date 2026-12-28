import { Link } from 'react-router-dom'
import { getQualificationLabel, JOB_STATUS } from '../../utils/constants'
import { formatDate, toDate } from '../../utils/validators'

const SUMMARY_LENGTH = 130

function summarize(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (clean.length <= SUMMARY_LENGTH) return clean
  return `${clean.slice(0, SUMMARY_LENGTH).trimEnd()}...`
}

// Summary card for one vacancy, used on the Home, Vacancies and Manage Jobs pages.
export default function JobCard({ job, actions = null }) {
  const isOpen = job.status === JOB_STATUS.OPEN
  const deadline = toDate(job.deadline)
  const deadlinePassed = !deadline || deadline.getTime() <= Date.now()
  const summary = summarize(job.description)

  return (
    <article className="card job-card">
      <div className="job-card-top">
        <div>
          <p className="job-dept">{job.department || 'General'}</p>
          <h3>
            <Link to={`/jobs/${job.id}`}>{job.title || 'Untitled vacancy'}</Link>
          </h3>
        </div>
        <span className={`badge ${isOpen ? 'badge-open' : 'badge-closed'}`}>
          {isOpen ? 'Open' : 'Closed'}
        </span>
      </div>

      {summary && <p className="job-summary">{summary}</p>}

      <div className="job-meta">
        <span>
          <strong>Qualification:</strong> {getQualificationLabel(job.qualificationRequired)}
        </span>
        <span>
          <strong>Experience:</strong> {Number(job.minExperience) || 0} year(s) minimum
        </span>
      </div>

      <div className="job-card-footer">
        <span>{deadlinePassed ? 'Deadline passed' : `Apply before ${formatDate(deadline)}`}</span>
        <div className="job-card-actions">
          {actions}
          <Link to={`/jobs/${job.id}`} className="btn btn-outline btn-sm">
            View Details
          </Link>
        </div>
      </div>
    </article>
  )
}
