import { useContext } from 'react'
import { AuthContext } from '../context/AuthContext'

// Small hook so pages can write: const { user, profile, isAdmin, loading } = useAuth()
export default function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }

  return context
}
