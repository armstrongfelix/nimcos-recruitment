import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { JOB_STATUS } from '../utils/constants'
import { inputValueToDeadline, toDate } from '../utils/validators'

const jobsRef = collection(db, 'jobs')

function getJobErrorMessage(error, fallback = 'Something went wrong while saving the job. Please try again.') {
  const code = error?.code || ''

  if (code === 'permission-denied') {
    return 'You do not have permission to perform this action. Admin access is required.'
  }

  if (code === 'not-found') {
    return 'Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.'
  }

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return 'The server could not be reached. Check your internet connection and try again.'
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

// A job accepts applications only while its status is Open and the deadline has not passed.
export function isJobOpen(job) {
  if (!job || job.status !== JOB_STATUS.OPEN) return false
  const deadline = toDate(job.deadline)
  return Boolean(deadline) && deadline.getTime() > Date.now()
}

// Open jobs for the public site. Sorting is done here because the query has no orderBy.
export async function getOpenJobs() {
  try {
    const snapshot = await getDocs(query(jobsRef, where('status', '==', JOB_STATUS.OPEN)))
    const jobs = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter(isJobOpen)
    return sortByPostedDateDesc(jobs)
  } catch (error) {
    throw new Error(getJobErrorMessage(error, 'Unable to load vacancies right now. Please try again.'))
  }
}

// Every job for the admin Manage Jobs page, newest first.
export async function getAllJobs() {
  try {
    const snapshot = await getDocs(jobsRef)
    return sortByPostedDateDesc(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  } catch (error) {
    throw new Error(getJobErrorMessage(error, 'Unable to load jobs right now. Please try again.'))
  }
}

export async function getJobById(id) {
  try {
    const snapshot = await getDoc(doc(db, 'jobs', id))
    if (!snapshot.exists()) return null
    return { id: snapshot.id, ...snapshot.data() }
  } catch (error) {
    throw new Error(getJobErrorMessage(error, 'Unable to load this vacancy right now. Please try again.'))
  }
}

function buildJobPayload(jobData) {
  const deadlineDate =
    jobData.deadline instanceof Date ? jobData.deadline : inputValueToDeadline(jobData.deadline)

  if (!deadlineDate || Number.isNaN(deadlineDate.getTime())) {
    throw new Error('Enter a valid deadline date.')
  }

  return {
    title: String(jobData.title ?? '').trim(),
    department: String(jobData.department ?? '').trim(),
    description: String(jobData.description ?? '').trim(),
    qualificationRequired: Number(jobData.qualificationRequired),
    minExperience: Number(jobData.minExperience),
    deadline: Timestamp.fromDate(deadlineDate),
    status: jobData.status === JOB_STATUS.CLOSED ? JOB_STATUS.CLOSED : JOB_STATUS.OPEN,
  }
}

export async function createJob(jobData) {
  const payload = buildJobPayload(jobData)

  try {
    const docRef = await addDoc(jobsRef, {
      ...payload,
      postedDate: serverTimestamp(),
    })
    return docRef.id
  } catch (error) {
    throw new Error(getJobErrorMessage(error, 'The job could not be posted. Please try again.'))
  }
}

export async function updateJob(id, jobData) {
  const payload = buildJobPayload(jobData)

  try {
    await updateDoc(doc(db, 'jobs', id), payload)
  } catch (error) {
    throw new Error(getJobErrorMessage(error, 'The job could not be updated. Please try again.'))
  }
}

export async function closeJob(id) {
  try {
    await updateDoc(doc(db, 'jobs', id), { status: JOB_STATUS.CLOSED })
  } catch (error) {
    throw new Error(getJobErrorMessage(error, 'The job could not be closed. Please try again.'))
  }
}
