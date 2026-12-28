import { Link } from 'react-router-dom'
import StatusBadge from '../common/StatusBadge'
import {
  APPLICATION_STATUS,
  STATUS_ACTION_LABELS,
  getManualStatusOptions,
  getQualificationLabel,
} from '../../utils/constants'
import { formatDate } from '../../utils/validators'

// Phone-friendly version of one application row, shown instead of the table on small screens.
export default function ApplicationCard({
  application,
  downloading = false,
  onDownloadCv,
  onStatusChange,
}) {
  const nextStatuses = getManualStatusOptions(application.status)

  return (
    <article className="card application-card">
      <div className="application-card-header">
        <div>
          <p className="job-dept">{application.jobTitle || 'Untitled vacancy'}</p>
          <h3>{application.applicantName || 'Applicant'}</h3>
        </div>
        <StatusBadge status={application.status} />
      </div>

      <div className="application-meta">
        <span>
          <strong>Qualification:</strong>{' '}
          {getQualificationLabel(application.qualificationAtApply)}
        </span>
        <span>
          <strong>Experience:</strong> {Number(application.experienceAtApply) || 0} year(s)
        </span>
        <span>
          <strong>Applied:</strong> {formatDate(application.dateApplied)}
        </span>
      </div>

      <div className="actions-row">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => onDownloadCv(application)}
          disabled={downloading}
        >
          {downloading ? 'Downloading...' : 'Download CV'}
        </button>

        {/* Shortlisted applicants are invited by scheduling an interview. */}
        {application.status === APPLICATION_STATUS.SHORTLISTED && (
          <Link
            to={`/admin/interviews?application=${encodeURIComponent(application.id)}`}
            className="btn btn-secondary btn-sm"
          >
            Schedule Interview
          </Link>
        )}

        {nextStatuses.map((nextStatus) => (
          <button
            key={nextStatus}
            type="button"
            className={`btn btn-sm ${
              nextStatus === APPLICATION_STATUS.NOT_SELECTED ? 'btn-danger' : 'btn-secondary'
            }`}
            onClick={() => onStatusChange(application, nextStatus)}
          >
            {STATUS_ACTION_LABELS[nextStatus] || nextStatus}
          </button>
        ))}
      </div>
    </article>
  )
}
