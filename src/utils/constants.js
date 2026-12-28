// Qualification levels used in applicant profiles and job requirements.
export const QUALIFICATION_LEVELS = [
  { value: 1, label: 'SSCE' },
  { value: 2, label: 'OND/NCE' },
  { value: 3, label: 'HND/B.Sc' },
  { value: 4, label: 'Postgraduate' },
]

export const QUALIFICATION_LABELS = {
  1: 'SSCE',
  2: 'OND/NCE',
  3: 'HND/B.Sc',
  4: 'Postgraduate',
}

export function getQualificationLabel(level) {
  return QUALIFICATION_LABELS[Number(level)] || 'Unknown'
}

// Application status names stored in Firestore.
export const APPLICATION_STATUS = {
  PENDING: 'Pending',
  SHORTLISTED: 'Shortlisted',
  INVITED: 'Invited for Interview',
  EMPLOYED: 'Employed',
  NOT_SELECTED: 'Not Selected',
}

// The only status changes the admin interface is allowed to make.
export const STATUS_TRANSITIONS = {
  [APPLICATION_STATUS.PENDING]: [APPLICATION_STATUS.SHORTLISTED, APPLICATION_STATUS.NOT_SELECTED],
  [APPLICATION_STATUS.SHORTLISTED]: [APPLICATION_STATUS.INVITED],
  [APPLICATION_STATUS.INVITED]: [APPLICATION_STATUS.EMPLOYED, APPLICATION_STATUS.NOT_SELECTED],
  [APPLICATION_STATUS.EMPLOYED]: [],
  [APPLICATION_STATUS.NOT_SELECTED]: [],
}

// All statuses in the order they are shown in filters and reports.
export const APPLICATION_STATUSES = [
  APPLICATION_STATUS.PENDING,
  APPLICATION_STATUS.SHORTLISTED,
  APPLICATION_STATUS.INVITED,
  APPLICATION_STATUS.EMPLOYED,
  APPLICATION_STATUS.NOT_SELECTED,
]

// Button text for each manual status change on the admin Applications page.
export const STATUS_ACTION_LABELS = {
  [APPLICATION_STATUS.SHORTLISTED]: 'Shortlist',
  [APPLICATION_STATUS.EMPLOYED]: 'Mark Employed',
  [APPLICATION_STATUS.NOT_SELECTED]: 'Not Selected',
}

// Manual status changes allowed on the Applications page.
// "Invited for Interview" is left out because it is only set by scheduling an interview.
export function getManualStatusOptions(status) {
  return (STATUS_TRANSITIONS[status] || []).filter(
    (nextStatus) => nextStatus !== APPLICATION_STATUS.INVITED
  )
}

// Job status names.
export const JOB_STATUS = {
  OPEN: 'Open',
  CLOSED: 'Closed',
}

// CV upload limits (the size is also checked by firestore.rules).
export const MAX_CV_SIZE_BYTES = 700 * 1024
export const MAX_CV_SIZE_LABEL = '700 KB'
