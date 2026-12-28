import { collection, getDocs } from 'firebase/firestore'
import { db } from '../firebase/config'
import { APPLICATION_STATUS, APPLICATION_STATUSES, JOB_STATUS } from '../utils/constants'
import { dateTimeSortValue, toDate } from '../utils/validators'
import { isJobOpen } from './jobService'

const applicantsRef = collection(db, 'applicants')
const jobsRef = collection(db, 'jobs')
const applicationsRef = collection(db, 'applications')
const interviewsRef = collection(db, 'interviews')

// Statuses that show a candidate passed shortlisting and is still in the process.
const SHORTLISTED_STAGE_STATUSES = [
  APPLICATION_STATUS.SHORTLISTED,
  APPLICATION_STATUS.INVITED,
  APPLICATION_STATUS.EMPLOYED,
]

function getReportErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const code = error?.code || ''

  if (code === 'permission-denied') {
    return 'You do not have permission to view these reports. Admin access is required.'
  }

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return 'The server could not be reached. Check your internet connection and try again.'
  }

  if (code === 'not-found') {
    return 'Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.'
  }

  return error?.message || fallback
}

function sortByPostedDateDesc(jobs) {
  return [...jobs].sort((first, second) => {
    const firstTime = toDate(first.postedDate)?.getTime() || 0
    const secondTime = toDate(second.postedDate)?.getTime() || 0
    return secondTime - firstTime
  })
}

// Dashboard cards: counts of applicants, jobs and applications.
export async function getDashboardStats() {
  try {
    const [applicantsSnapshot, jobsSnapshot, applicationsSnapshot] = await Promise.all([
      getDocs(applicantsRef),
      getDocs(jobsRef),
      getDocs(applicationsRef),
    ])

    const jobs = jobsSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
    const applications = applicationsSnapshot.docs.map((item) => item.data())

    return {
      totalApplicants: applicantsSnapshot.size,
      totalJobs: jobs.length,
      // A job counts as open only when it is Open and its deadline has not passed.
      openJobs: jobs.filter((job) => isJobOpen(job)).length,
      totalApplications: applications.length,
      shortlisted: applications.filter(
        (application) => application.status === APPLICATION_STATUS.SHORTLISTED
      ).length,
      employed: applications.filter(
        (application) => application.status === APPLICATION_STATUS.EMPLOYED
      ).length,
    }
  } catch (error) {
    throw new Error(
      getReportErrorMessage(error, 'Unable to load the dashboard right now. Please try again.')
    )
  }
}

// Builds the report from plain lists. There are no Firebase calls in here, which
// keeps the counting rules easy to read and easy to test.
export function buildRecruitmentReport(jobs, applications, interviews) {
  const sortedJobs = sortByPostedDateDesc(jobs || [])
  const applicationList = applications || []
  const interviewList = interviews || []

  // 1. Per job: the number of applications in each status.
  const jobStatusCounts = sortedJobs.map((job) => {
    const counts = {}
    APPLICATION_STATUSES.forEach((status) => {
      counts[status] = 0
    })

    let total = 0
    applicationList.forEach((application) => {
      if (application.jobId !== job.id) return
      total += 1
      if (counts[application.status] !== undefined) {
        counts[application.status] += 1
      }
    })

    return {
      key: job.id,
      id: job.id,
      title: job.title || 'Untitled vacancy',
      department: job.department || 'General',
      jobStatus: job.status === JOB_STATUS.OPEN ? JOB_STATUS.OPEN : JOB_STATUS.CLOSED,
      counts,
      total,
    }
  })

  // 2. Shortlisted candidates: applicants at the shortlisted stage or further.
  const shortlistedCandidates = applicationList
    .filter((application) => SHORTLISTED_STAGE_STATUSES.includes(application.status))
    .sort((first, second) => {
      const jobOrder = String(first.jobTitle || '').localeCompare(String(second.jobTitle || ''))
      if (jobOrder !== 0) return jobOrder
      return String(first.applicantName || '').localeCompare(String(second.applicantName || ''))
    })
    .map((application) => ({
      key: application.id,
      id: application.id,
      applicantName: application.applicantName || 'Applicant',
      jobTitle: application.jobTitle || 'Untitled vacancy',
      qualificationAtApply: application.qualificationAtApply,
      experienceAtApply: application.experienceAtApply,
      status: application.status,
    }))

  // 3. Interview schedule: interviews of applicants who are currently invited.
  const applicationsById = {}
  applicationList.forEach((application) => {
    applicationsById[application.id] = application
  })

  const interviewSchedule = interviewList
    .map((interview) => {
      // An interview document uses the same id as its application (uid_jobId).
      const application = applicationsById[interview.id]
      if (!application || application.status !== APPLICATION_STATUS.INVITED) return null

      return {
        key: interview.id,
        id: interview.id,
        applicantName: application.applicantName || 'Applicant',
        jobTitle: application.jobTitle || 'Untitled vacancy',
        date: interview.date,
        time: interview.time,
        venue: interview.venue || 'Not available',
      }
    })
    .filter(Boolean)
    .sort((first, second) => {
      const difference =
        dateTimeSortValue(first.date, first.time) - dateTimeSortValue(second.date, second.time)
      if (difference !== 0) return difference
      return String(first.applicantName).localeCompare(String(second.applicantName))
    })

  return {
    generatedAt: new Date(),
    jobStatusCounts,
    shortlistedCandidates,
    interviewSchedule,
    totals: {
      jobs: jobStatusCounts.length,
      applications: applicationList.length,
      shortlistedCandidates: shortlistedCandidates.length,
      interviews: interviewSchedule.length,
    },
  }
}

// Everything the Reports page needs (one read per collection).
export async function getRecruitmentReport() {
  try {
    const [jobsSnapshot, applicationsSnapshot, interviewsSnapshot] = await Promise.all([
      getDocs(jobsRef),
      getDocs(applicationsRef),
      getDocs(interviewsRef),
    ])

    const jobs = jobsSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
    const applications = applicationsSnapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    const interviews = interviewsSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))

    return buildRecruitmentReport(jobs, applications, interviews)
  } catch (error) {
    throw new Error(
      getReportErrorMessage(error, 'Unable to load the report right now. Please try again.')
    )
  }
}
