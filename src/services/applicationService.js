import {
  Bytes,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { APPLICATION_STATUS, MAX_CV_SIZE_BYTES, MAX_CV_SIZE_LABEL } from '../utils/constants'
import { toDate, validateCvFile } from '../utils/validators'
import { isJobOpen } from './jobService'

const applicationsRef = collection(db, 'applications')
const interviewsRef = collection(db, 'interviews')

function getApplicationErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const code = error?.code || ''

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return 'The server could not be reached. Check your internet connection and try again.'
  }

  if (code === 'permission-denied') {
    return 'You do not have permission to access these records.'
  }

  if (code === 'not-found') {
    return 'Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.'
  }

  return error?.message || fallback
}

function sortByDateAppliedDesc(applications) {
  return [...applications].sort((first, second) => {
    const firstTime = toDate(first.dateApplied)?.getTime() || 0
    const secondTime = toDate(second.dateApplied)?.getTime() || 0
    return secondTime - firstTime
  })
}

// Applicant queries must always filter by applicantId so the Firestore rules allow them.
export async function getApplicantApplications(uid) {
  if (!uid) return []

  try {
    const snapshot = await getDocs(query(applicationsRef, where('applicantId', '==', uid)))
    return sortByDateAppliedDesc(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  } catch (error) {
    throw new Error(
      getApplicationErrorMessage(error, 'Unable to load your applications right now. Please try again.')
    )
  }
}

export async function getApplicantApplicationForJob(uid, jobId) {
  if (!uid || !jobId) return null

  const applications = await getApplicantApplications(uid)
  return applications.find((application) => application.jobId === jobId) || null
}

// Interview documents use the same id as the application (uid_jobId).
export async function getApplicantInterviews(uid) {
  if (!uid) return {}

  try {
    const snapshot = await getDocs(query(interviewsRef, where('applicantId', '==', uid)))
    const interviewsByApplication = {}

    snapshot.forEach((item) => {
      interviewsByApplication[item.id] = { id: item.id, ...item.data() }
    })

    return interviewsByApplication
  } catch (error) {
    throw new Error(
      getApplicationErrorMessage(error, 'Unable to load your interview details right now.')
    )
  }
}

async function readCvBytes(file) {
  let buffer

  try {
    buffer = await file.arrayBuffer()
  } catch (error) {
    throw new Error('The selected CV file could not be read. Please choose the file again.')
  }

  const bytes = new Uint8Array(buffer)

  // A real PDF file starts with the "%PDF-" signature.
  const signature = [0x25, 0x50, 0x44, 0x46, 0x2d]
  const hasPdfSignature = signature.every((value, index) => bytes[index] === value)

  if (!hasPdfSignature) {
    throw new Error('The selected file is not a valid PDF document.')
  }

  return bytes
}

// Save the CV (as Firestore bytes) and the application in one atomic batch.
export async function applyForJob({ uid, profile, job, file }) {
  if (!uid || !profile) {
    throw new Error('Sign in with an applicant account to apply.')
  }

  if (!job || !job.id) {
    throw new Error('This vacancy could not be found.')
  }

  if (!isJobOpen(job)) {
    throw new Error('This vacancy is no longer accepting applications.')
  }

  const fileError = validateCvFile(file)
  if (fileError) {
    throw new Error(fileError)
  }

  const qualificationAtApply = Number(profile.qualification)
  const experienceAtApply = Number(profile.experience)

  if (!Number.isFinite(qualificationAtApply) || !Number.isFinite(experienceAtApply)) {
    throw new Error('Your applicant profile is incomplete. Please log out and sign in again.')
  }

  const bytes = await readCvBytes(file)

  if (bytes.byteLength > MAX_CV_SIZE_BYTES) {
    throw new Error(`Your CV must not be larger than ${MAX_CV_SIZE_LABEL}.`)
  }

  let existing = null
  try {
    existing = await getApplicantApplicationForJob(uid, job.id)
  } catch (error) {
    throw new Error(
      'We could not confirm whether you have already applied. Check your connection and try again.'
    )
  }

  if (existing) {
    throw new Error('You have already applied for this vacancy.')
  }

  // The document id and CV path are fixed by the Firestore rules: uid + '_' + jobId.
  const applicationId = `${uid}_${job.id}`
  const fileName = String(file.name || 'cv.pdf').trim().slice(0, 120) || 'cv.pdf'

  const batch = writeBatch(db)

  batch.set(doc(db, 'applications', applicationId), {
    applicantId: uid,
    jobId: job.id,
    applicantName: profile.fullname || 'Applicant',
    jobTitle: job.title || 'Untitled vacancy',
    qualificationAtApply,
    experienceAtApply,
    status: APPLICATION_STATUS.PENDING,
    dateApplied: serverTimestamp(),
  })

  batch.set(doc(db, 'cvs', applicationId), {
    applicantId: uid,
    fileName,
    file: Bytes.fromUint8Array(bytes),
  })

  try {
    await batch.commit()
  } catch (error) {
    if (error?.code === 'permission-denied') {
      throw new Error(
        'Your application could not be submitted. The vacancy may have closed, your profile may be out of date, or you may have already applied for it. Refresh the page and try again.'
      )
    }
    throw new Error(
      getApplicationErrorMessage(error, 'Your application could not be submitted. Please try again.')
    )
  }

  return applicationId
}
