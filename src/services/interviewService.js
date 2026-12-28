import { collection, doc, getDocs, Timestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/config'
import { APPLICATION_STATUS } from '../utils/constants'
import {
  inputValueToDate,
  validateInterviewDate,
  validateInterviewTime,
  validateInterviewVenue,
} from '../utils/validators'

const interviewsRef = collection(db, 'interviews')

function getInterviewErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const code = error?.code || ''

  if (code === 'permission-denied') {
    return 'You do not have permission to manage interviews. Admin access is required.'
  }

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return 'The server could not be reached. Check your internet connection and try again.'
  }

  if (code === 'not-found') {
    return 'Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.'
  }

  return error?.message || fallback
}

// Every interview for the admin Interviews page, keyed by the application id (uid_jobId).
export async function getAllInterviews() {
  try {
    const snapshot = await getDocs(interviewsRef)
    const interviewsById = {}

    snapshot.forEach((item) => {
      interviewsById[item.id] = { id: item.id, ...item.data() }
    })

    return interviewsById
  } catch (error) {
    throw new Error(
      getInterviewErrorMessage(error, 'Unable to load interviews right now. Please try again.')
    )
  }
}

// Admin: schedule an interview for a Shortlisted applicant, or reschedule one that
// already exists. The interview document and the application status are saved in
// one writeBatch so they can never get out of step.
export async function scheduleInterview(application, interviewData) {
  if (!application?.id || !application?.applicantId) {
    throw new Error('This application could not be found.')
  }

  const canInvite = application.status === APPLICATION_STATUS.SHORTLISTED
  const canReschedule = application.status === APPLICATION_STATUS.INVITED

  if (!canInvite && !canReschedule) {
    throw new Error('Only Shortlisted applications can be scheduled for an interview.')
  }

  const dateError = validateInterviewDate(interviewData?.date)
  if (dateError) throw new Error(dateError)

  const timeError = validateInterviewTime(interviewData?.time)
  if (timeError) throw new Error(timeError)

  const venueError = validateInterviewVenue(interviewData?.venue)
  if (venueError) throw new Error(venueError)

  const interviewDate = inputValueToDate(interviewData.date)
  if (!interviewDate) {
    throw new Error('Enter a valid interview date.')
  }

  // The interview document uses the same id as its application (uid_jobId).
  const interview = {
    applicantId: application.applicantId,
    date: Timestamp.fromDate(interviewDate),
    time: interviewData.time,
    venue: String(interviewData.venue).trim(),
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'interviews', application.id), interview)
  // When rescheduling, the status is written as "Invited for Interview" again.
  batch.update(doc(db, 'applications', application.id), {
    status: APPLICATION_STATUS.INVITED,
  })

  try {
    await batch.commit()
  } catch (error) {
    throw new Error(
      getInterviewErrorMessage(error, 'The interview could not be saved. Please try again.')
    )
  }

  return { id: application.id, ...interview }
}
