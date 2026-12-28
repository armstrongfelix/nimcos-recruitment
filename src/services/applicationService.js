import {
  Bytes,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import {
  APPLICATION_STATUS,
  getManualStatusOptions,
  MAX_CV_SIZE_BYTES,
  MAX_CV_SIZE_LABEL,
} from '../utils/constants'
import { getShortlistResult, isPastDeadline, splitIntoGroups } from '../utils/shortlist'
import { formatDate, toDate, validateCvFile } from '../utils/validators'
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

// ---------- Admin / HR functions ----------

// Every application for the admin Applications page, newest first.
export async function getAllApplications() {
  try {
    const snapshot = await getDocs(applicationsRef)
    return sortByDateAppliedDesc(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  } catch (error) {
    throw new Error(
      getApplicationErrorMessage(error, 'Unable to load applications right now. Please try again.')
    )
  }
}

// Admin: move an application to the next allowed status.
// The allowed changes come from STATUS_TRANSITIONS in utils/constants.js.
export async function updateApplicationStatus(applicationId, currentStatus, newStatus) {
  if (!applicationId) {
    throw new Error('This application could not be found.')
  }

  if (newStatus === APPLICATION_STATUS.INVITED) {
    throw new Error('Schedule an interview from the Interviews page to invite this applicant.')
  }

  const allowedNextStatuses = getManualStatusOptions(currentStatus)
  if (!allowedNextStatuses.includes(newStatus)) {
    throw new Error(`An application that is "${currentStatus}" cannot be changed to "${newStatus}".`)
  }

  try {
    await updateDoc(doc(db, 'applications', applicationId), { status: newStatus })
  } catch (error) {
    throw new Error(
      getApplicationErrorMessage(error, 'The status could not be updated. Please try again.')
    )
  }

  return newStatus
}

// Make sure the downloaded file always has a safe name ending in ".pdf".
function buildCvDownloadName(fileName) {
  const cleaned = String(fileName || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')

  if (!cleaned) return 'cv.pdf'
  return /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned}.pdf`
}

// Admin: read the CV bytes stored in Firestore and download them as a PDF file.
export async function downloadCv(applicationId) {
  if (!applicationId) {
    throw new Error('This application could not be found.')
  }

  let snapshot
  try {
    snapshot = await getDoc(doc(db, 'cvs', applicationId))
  } catch (error) {
    throw new Error(
      getApplicationErrorMessage(error, 'The CV could not be downloaded. Please try again.')
    )
  }

  if (!snapshot.exists()) {
    throw new Error('The CV for this application could not be found.')
  }

  const cv = snapshot.data()

  if (!cv?.file || typeof cv.file.toUint8Array !== 'function') {
    throw new Error('The stored CV file is not in a readable format.')
  }

  // Firestore Bytes -> Uint8Array -> PDF Blob -> temporary download link.
  const pdfBlob = new Blob([cv.file.toUint8Array()], { type: 'application/pdf' })
  const fileName = buildCvDownloadName(cv.fileName)
  const downloadUrl = URL.createObjectURL(pdfBlob)

  try {
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = fileName
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    // Free the temporary URL after the browser has started the download.
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000)
  }

  return fileName
}

// Admin: automatically shortlist (or reject) every Pending application of one job.
// This is only allowed after the job's deadline.
export async function runShortlisting(job, applications) {
  if (!job || !job.id) {
    throw new Error('Select a job to run shortlisting.')
  }

  if (!isPastDeadline(job)) {
    throw new Error(
      `Shortlisting can only run after the application deadline (${formatDate(job.deadline)}).`
    )
  }

  const { shortlisted, notSelected } = getShortlistResult(applications, job)

  if (shortlisted.length + notSelected.length === 0) {
    throw new Error('There are no Pending applications for this job to shortlist.')
  }

  const updates = [
    ...shortlisted.map((application) => ({
      id: application.id,
      status: APPLICATION_STATUS.SHORTLISTED,
    })),
    ...notSelected.map((application) => ({
      id: application.id,
      status: APPLICATION_STATUS.NOT_SELECTED,
    })),
  ]

  // A Firestore batch allows at most 500 writes, so bigger jobs are saved in groups.
  const groups = splitIntoGroups(updates, 500)

  try {
    for (const group of groups) {
      const batch = writeBatch(db)
      group.forEach((update) => {
        batch.update(doc(db, 'applications', update.id), { status: update.status })
      })
      await batch.commit()
    }
  } catch (error) {
    throw new Error(
      getApplicationErrorMessage(error, 'Shortlisting could not be completed. Please try again.')
    )
  }

  return {
    shortlistedCount: shortlisted.length,
    notSelectedCount: notSelected.length,
  }
}
