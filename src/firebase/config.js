import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// All settings come from the .env file so no project details are hard-coded.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Initialise Firebase once and reuse these exports across the whole app.
const app = initializeApp(firebaseConfig)

// The Firestore database in this Firebase project is named "default"
// (not the built-in "(default)" database), so it must be passed explicitly.
export const auth = getAuth(app)
export const db = getFirestore(app, 'default')
export default app
