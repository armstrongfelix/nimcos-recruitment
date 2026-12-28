import { APPLICATION_STATUS } from './constants'
import { toDate } from './validators'

// An applicant is qualified only when they meet BOTH requirements of the job.
export function isQualified(application, job) {
  if (!application || !job) return false

  const qualification = Number(application.qualificationAtApply)
  const experience = Number(application.experienceAtApply)
  const requiredQualification = Number(job.qualificationRequired)
  const requiredExperience = Number(job.minExperience)

  // Missing or invalid values never count as qualified.
  if (
    !Number.isFinite(qualification) ||
    !Number.isFinite(experience) ||
    !Number.isFinite(requiredQualification) ||
    !Number.isFinite(requiredExperience)
  ) {
    return false
  }

  return qualification >= requiredQualification && experience >= requiredExperience
}

// Shortlisting is only allowed after the job's deadline has passed.
export function isPastDeadline(job, now = Date.now()) {
  const deadline = toDate(job?.deadline)
  return Boolean(deadline) && now >= deadline.getTime()
}

// Only Pending applications for this job are reviewed. Every other application stays unchanged.
export function getShortlistResult(applications, job) {
  const pendingApplications = (applications || []).filter(
    (application) =>
      application.status === APPLICATION_STATUS.PENDING && application.jobId === job?.id
  )

  const shortlisted = []
  const notSelected = []

  pendingApplications.forEach((application) => {
    if (isQualified(application, job)) {
      shortlisted.push(application)
    } else {
      notSelected.push(application)
    }
  })

  return { shortlisted, notSelected }
}

// Split a long list into smaller lists (a Firestore write batch allows at most 500 writes).
export function splitIntoGroups(items, groupSize = 500) {
  const size = Math.max(1, Math.floor(Number(groupSize)) || 500)
  const groups = []

  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size))
  }

  return groups
}
