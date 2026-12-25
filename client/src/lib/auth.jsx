import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from './api'
import { useToast } from './toast'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  // undefined: not known yet, null: signed out
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    api('/auth/me').then(setUser, () => setUser(null))
  }, [])

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, setUser, signOut }), [user, signOut])
  return <AuthContext value={value}>{children}</AuthContext>
}

// Runs an action that needs an account. Sends signed-out people to sign in first, and shows failures.
export function useAction() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const toast = useToast()

  return useCallback(async action => {
    const toLogin = () => navigate(`/login?next=${encodeURIComponent(pathname)}`)
    if (!user) return toLogin()
    try {
      return await action()
    } catch (err) {
      if (err.status === 401) {
        setUser(null)
        return toLogin()
      }
      toast(err.message, 'error')
    }
  }, [user, setUser, navigate, pathname, toast])
}
