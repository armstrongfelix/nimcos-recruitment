import { useCallback, useEffect, useState } from 'react'
import ReportTable from '../../components/admin/ReportTable'
import Loader from '../../components/common/Loader'
import StatusBadge from '../../components/common/StatusBadge'
import { getRecruitmentReport } from '../../services/reportService'
import { APPLICATION_STATUSES, getQualificationLabel } from '../../utils/constants'
import { formatDate, formatDateTime, formatTime } from '../../utils/validators'

// Table 1: one row per job with a column for every application status.
const JOB_COLUMNS = [
  { key: 'title', label: 'Job', className: 'cell-name' },
  { key: 'department', label: 'Department' },
  { key: 'jobStatus', label: 'Job Status', className: 'cell-nowrap' },
  ...APPLICATION_STATUSES.map((status) => ({
    key: status,
    label: status,
    className: 'cell-nowrap',
    render: (row) => row.counts[status] ?? 0,
  })),
  { key: 'total', label: 'Total', className: 'cell-nowrap', render: (row) => row.total },
]

// Table 2: candidates who passed shortlisting and are still in the process.
const CANDIDATE_COLUMNS = [
  { key: 'applicantName', label: 'Applicant', className: 'cell-name' },
  { key: 'jobTitle', label: 'Job' },
  {
    key: 'qualificationAtApply',
    label: 'Qualification',
    render: (row) => getQualificationLabel(row.qualificationAtApply),
  },
  {
    key: 'experienceAtApply',
    label: 'Experience',
    className: 'cell-nowrap',
    render: (row) => `${Number(row.experienceAtApply) || 0} year(s)`,
  },
  {
    key: 'status',
    label: 'Status',
    render: (row) => <StatusBadge status={row.status} />,
  },
]

// Table 3: interview schedule for applicants who are currently invited.
const INTERVIEW_COLUMNS = [
  { key: 'applicantName', label: 'Applicant', className: 'cell-name' },
  { key: 'jobTitle', label: 'Job' },
  {
    key: 'date',
    label: 'Date',
    className: 'cell-nowrap',
    render: (row) => formatDate(row.date),
  },
  {
    key: 'time',
    label: 'Time',
    className: 'cell-nowrap',
    render: (row) => formatTime(row.time),
  },
  { key: 'venue', label: 'Venue' },
]

const EMPTY_TOTALS = { jobs: 0, applications: 0, shortlistedCandidates: 0, interviews: 0 }

export default function Reports() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReport = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setReport(await getRecruitmentReport())
    } catch (err) {
      setError(err?.message || 'Unable to load the report right now. Please try again.')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const jobStatusCounts = report?.jobStatusCounts || []
  const shortlistedCandidates = report?.shortlistedCandidates || []
  const interviewSchedule = report?.interviewSchedule || []
  const totals = report?.totals || EMPTY_TOTALS

  return (
    <>
      <div className="page-header no-print">
        <div>
          <h1>Recruitment Reports</h1>
          <p>
            Applications per job and status, shortlisted candidates and the interview schedule.
          </p>
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-outline" onClick={loadReport} disabled={loading}>
            Refresh
          </button>
          {!loading && !error && report && (
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              Print Report
            </button>
          )}
        </div>
      </div>

      {loading && <Loader text="Loading report..." />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadReport}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && report && (
        <div className="report-document">
          {/* Only shown when printed (or saved as PDF). */}
          <header className="print-only report-print-header">
            <h1>NIMCOS Staff Recruitment Report</h1>
            <p>Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd</p>
          </header>

          <div className="report-meta">
            <span>
              <strong>Generated:</strong> {formatDateTime(report.generatedAt)}
            </span>
            <span>
              <strong>Jobs:</strong> {totals.jobs}
            </span>
            <span>
              <strong>Total applications:</strong> {totals.applications}
            </span>
            <span>
              <strong>Shortlisted candidates:</strong> {totals.shortlistedCandidates}
            </span>
            <span>
              <strong>Interviews scheduled:</strong> {totals.interviews}
            </span>
          </div>

          <section className="report-section">
            <div className="report-heading">
              <div>
                <h2>1. Applications by Job and Status</h2>
                <p>The number of applications received for each job in each status.</p>
              </div>
            </div>
            <ReportTable
              columns={JOB_COLUMNS}
              rows={jobStatusCounts}
              emptyText="No jobs have been posted yet."
            />
          </section>

          <section className="report-section">
            <div className="report-heading">
              <div>
                <h2>2. Shortlisted Candidates</h2>
                <p>
                  Applicants who passed shortlisting and are still in the process (Shortlisted,
                  Invited for Interview or Employed).
                </p>
              </div>
            </div>
            <ReportTable
              columns={CANDIDATE_COLUMNS}
              rows={shortlistedCandidates}
              emptyText="No candidates have been shortlisted yet."
            />
          </section>

          <section className="report-section">
            <div className="report-heading">
              <div>
                <h2>3. Interview Schedule</h2>
                <p>Interviews for applicants who are currently Invited for Interview.</p>
              </div>
            </div>
            <ReportTable
              columns={INTERVIEW_COLUMNS}
              rows={interviewSchedule}
              emptyText="No interviews are currently scheduled."
            />
          </section>
        </div>
      )}
    </>
  )
}
