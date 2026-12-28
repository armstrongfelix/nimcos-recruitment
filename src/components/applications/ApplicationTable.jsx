import { Link } from 'react-router-dom'
import StatusBadge from '../common/StatusBadge'
import {
  APPLICATION_STATUS,
  STATUS_ACTION_LABELS,
  getManualStatusOptions,
  getQualificationLabel,
} from '../../utils/constants'
import { formatDate } from '../../utils/validators'

// Admin table of applications. Each row shows the applicant, job, status and the
// actions the admin is allowed to perform at that stage of the status flow.
export default function ApplicationTable({
  applications = [],
  downloadingId = '',
  onDownloadCv,
  onStatusChange,
}) {
  return (
    <div className="table-wrap applications-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Applicant</th>
            <th>Job</th>
            <th>Qualification</th>
            <th>Experience</th>
            <th>Date Applied</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((application) => {
            const downloading = downloadingId === application.id
            const nextStatuses = getManualStatusOptions(application.status)

            return (
              <tr key={application.id}>
                <td className="cell-name">{application.applicantName || 'Applicant'}</td>
                <td>{application.jobTitle || 'Untitled vacancy'}</td>
                <td>{getQualificationLabel(application.qualificationAtApply)}</td>
                <td className="cell-nowrap">
                  {Number(application.experienceAtApply) || 0} year(s)
                </td>
                <td className="cell-nowrap">{formatDate(application.dateApplied)}</td>
                <td>
                  <StatusBadge status={application.status} />
                </td>
                <td>
                  <div className="table-actions">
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
                          nextStatus === APPLICATION_STATUS.NOT_SELECTED
                            ? 'btn-danger'
                            : 'btn-secondary'
                        }`}
                        onClick={() => onStatusChange(application, nextStatus)}
                      >
                        {STATUS_ACTION_LABELS[nextStatus] || nextStatus}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
