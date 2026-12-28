import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '../firebase/config'
import {
  loginAdmin as loginAdminRequest,
  loginUser,
  logoutUser,
  registerApplicant,
} from '../services/authService'

// Shared authentication state. Components read it through the useAuth hook.
export const AuthContext = createContext(null)

// Read the signed-in user's own documents to find out which role they have.
// An admin only has admins/{uid}; an applicant only has applicants/{uid}.
async function fetchUserProfile(firebaseUser) {
  const [adminSnap, applicantSnap] = await Promise.all([
    getDoc(doc(db, 'admins', firebaseUser.uid)),
    getDoc(doc(db, 'applicants', firebaseUser.uid)),
  ])

  if (adminSnap.exists()) {
    return {
      role: 'admin',
      isAdmin: true,
      profile: { id: adminSnap.id, ...adminSnap.data() },
    }
  }

  if (applicantSnap.exists()) {
    return {
      role: 'applicant',
      isAdmin: false,
      profile: { id: applicantSnap.id, ...applicantSnap.data() },
    }
  }

  return { role: null, isAdmin: false, profile: null }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  // Every profile request gets a number. Older responses are ignored so a slow
  // request cannot overwrite newer login, logout or registration information.
  const requestRef = useRef(0)

  const loadProfile = useCallback(async (firebaseUser) => {
    const requestId = ++requestRef.current

    if (!firebaseUser) {
      setUser(null)
      setProfile(null)
      setIsAdmin(false)
      setLoading(false)
      return null
    }

    setUser(firebaseUser)
    setLoading(true)

    try {
      const result = await fetchUserProfile(firebaseUser)
      if (requestId === requestRef.current) {
        setProfile(result.profile)
        setIsAdmin(result.isAdmin)
      }
      return result
    } catch (error) {
      console.error('Could not load the user profile:', error)
      if (requestId === requestRef.current) {
        setProfile(null)
        setIsAdmin(false)
      }
      return null
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false)
      }
    }
  }, [])

  // Keep the context in sync when Firebase restores the session or logs out.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        loadProfile(firebaseUser)
      },
      (error) => {
        console.error('Authentication state error:', error)
        setUser(null)
        setProfile(null)
        setIsAdmin(false)
        setLoading(false)
      }
    )

    return unsubscribe
  }, [loadProfile])

  const register = useCallback(
    async (formData) => {
      const newUser = await registerApplicant(formData)
      // Reload the profile before the page navigates away.
      return loadProfile(newUser)
    },
    [loadProfile]
  )

  const login = useCallback(
    async (email, password) => {
      const signedInUser = await loginUser(email, password)
      return loadProfile(signedInUser)
    },
    [loadProfile]
  )

  const loginAdmin = useCallback(
    async (email, password) => {
      const adminUser = await loginAdminRequest(email, password)
      return loadProfile(adminUser)
    },
    [loadProfile]
  )

  const logout = useCallback(async () => {
    await logoutUser()
    requestRef.current += 1
    setUser(null)
    setProfile(null)
    setIsAdmin(false)
    setLoading(false)
  }, [])

  const value = useMemo(
    () => ({ user, profile, isAdmin, loading, register, login, loginAdmin, logout }),
    [user, profile, isAdmin, loading, register, login, loginAdmin, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
