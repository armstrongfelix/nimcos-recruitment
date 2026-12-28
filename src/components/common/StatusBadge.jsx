import { APPLICATION_STATUS } from '../../utils/constants'

// Each application status gets its own colour class from global.css.
const STATUS_CLASSES = {
  [APPLICATION_STATUS.PENDING]: 'status-pending',
  [APPLICATION_STATUS.SHORTLISTED]: 'status-shortlisted',
  [APPLICATION_STATUS.INVITED]: 'status-invited',
  [APPLICATION_STATUS.EMPLOYED]: 'status-employed',
  [APPLICATION_STATUS.NOT_SELECTED]: 'status-not-selected',
}

export default function StatusBadge({ status }) {
  const label = status || 'Unknown'
  const statusClass = STATUS_CLASSES[label] || 'status-pending'

  return <span className={`status-badge ${statusClass}`}>{label}</span>
}
