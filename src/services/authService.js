import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../firebase/config'

// Convert Firebase error codes into friendly messages for the user.
export function getAuthErrorMessage(error) {
  const code = error?.code || ''

  if (code.startsWith('auth/api-key')) {
    return 'Firebase is not configured correctly. Check the settings in your .env file and restart the app.'
  }

  switch (code) {
    case 'auth/email-already-in-use':
      return 'This email address is already registered. Please log in instead.'
    case 'auth/invalid-email':
      return 'That email address is not valid. Check it and try again.'
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.'
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Incorrect email or password.'
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.'
    case 'auth/network-request-failed':
    case 'unavailable':
    case 'deadline-exceeded':
      return 'Network error. Check your internet connection and try again.'
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact the administrator.'
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled for this project. Enable it in the Firebase console.'
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return 'Firebase Authentication is not set up correctly. Check the Firebase console and your .env file.'
    case 'permission-denied':
      return 'You do not have permission to perform this action.'
    case 'not-found':
      return 'Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

// Create the login account first, then save the applicant profile document.
export async function registerApplicant(formData) {
  const email = formData.email.trim().toLowerCase()
  let credential

  try {
    credential = await createUserWithEmailAndPassword(auth, email, formData.password)
  } catch (error) {
    throw new Error(getAuthErrorMessage(error))
  }

  try {
    await setDoc(doc(db, 'applicants', credential.user.uid), {
      fullname: formData.fullname.trim(),
      email,
      phone: formData.phone.trim(),
      qualification: Number(formData.qualification),
      experience: Number(formData.experience),
      createdAt: serverTimestamp(),
    })
  } catch (error) {
    console.error('Could not save applicant profile:', error)

    // Remove the half-created login account so the email can be used again.
    try {
      await deleteUser(credential.user)
    } catch (deleteError) {
      try {
        await signOut(auth)
      } catch (signOutError) {
        console.error('Could not sign out after failed registration:', signOutError)
      }
    }

    if (error?.code === 'permission-denied') {
      throw new Error(
        'Your profile could not be saved because Firestore blocked the request. Check that the rules are published.'
      )
    }
    throw new Error('Your profile could not be saved. Please check your connection and try again.')
  }

  return credential.user
}

export async function loginUser(email, password) {
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
    return credential.user
  } catch (error) {
    throw new Error(getAuthErrorMessage(error))
  }
}

// Admin login: the auth account must also have a document in admins/{uid}.
export async function loginAdmin(email, password) {
  let credential

  try {
    credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
  } catch (error) {
    throw new Error(getAuthErrorMessage(error))
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', credential.user.uid))

    if (!adminSnap.exists()) {
      await signOut(auth)
      throw new Error('Access denied. This account is not an administrator.')
    }

    return credential.user
  } catch (error) {
    if (error?.message?.startsWith('Access denied')) {
      throw error
    }

    console.error('Admin check failed:', error)
    try {
      await signOut(auth)
    } catch (signOutError) {
      console.error('Could not sign out after failed admin check:', signOutError)
    }
    throw new Error(getAuthErrorMessage(error))
  }
}

export async function logoutUser() {
  try {
    await signOut(auth)
  } catch (error) {
    throw new Error('Could not log out. Please check your connection and try again.')
  }
}
