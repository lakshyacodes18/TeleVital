import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  getCurrentUser,
  logoutUser,
  type AuthUser,
  type LogoutResult,
} from '../data/auth.ts'

export type AuthStatus = 'checking' | 'signedOut' | 'signedIn' | 'error'
export type SignOutReason = 'manual' | 'expired'

type AuthContextValue = {
  user: AuthUser | null
  status: AuthStatus
  errorMessage: string
  sessionExpired: boolean
  clearSessionExpired: () => void
  signIn: (user: AuthUser) => void
  signOut: (reason?: SignOutReason) => Promise<LogoutResult>
  retryCheck: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('checking')
  const [errorMessage, setErrorMessage] = useState('')
  // One-time flag remembered only in React state when a 401 expires an active session
  const [sessionExpired, setSessionExpired] = useState(false)

  const statusRef = useRef<AuthStatus>('checking')
  useEffect(() => {
    statusRef.current = status
  }, [status])

  // Runs once on page load to restore the user's session from the httpOnly cookie
  useEffect(() => {
    let isCancelled = false

    getCurrentUser().then((result) => {
      if (isCancelled) return

      if (result.status === 'signedIn') {
        setUser(result.user)
        setStatus('signedIn')
        setErrorMessage('')
        return
      }

      if (result.status === 'signedOut') {
        setUser(null)
        setStatus('signedOut')
        setErrorMessage('')
        return
      }

      setUser(null)
      setStatus('error')
      setErrorMessage(result.message)
    })

    return () => {
      isCancelled = true
    }
  }, [])

  const retryCheck = useCallback(() => {
    setStatus('checking')
    setErrorMessage('')
    setSessionExpired(false)

    getCurrentUser().then((result) => {
      if (result.status === 'signedIn') {
        setUser(result.user)
        setStatus('signedIn')
        return
      }

      if (result.status === 'signedOut') {
        setUser(null)
        setStatus('signedOut')
        return
      }

      setUser(null)
      setStatus('error')
      setErrorMessage(result.message)
    })
  }, [])

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false)
  }, [])

  const signIn = useCallback((nextUser: AuthUser) => {
    setUser(nextUser)
    setStatus('signedIn')
    setErrorMessage('')
    setSessionExpired(false)
  }, [])

  const signOut = useCallback(
    async (reason: SignOutReason = 'expired'): Promise<LogoutResult> => {
      if (reason === 'expired') {
        const wasSignedIn = statusRef.current === 'signedIn'
        setUser(null)
        setStatus('signedOut')
        setErrorMessage('')
        if (wasSignedIn) {
          setSessionExpired(true)
        }
        return logoutUser()
      }

      const result = await logoutUser()
      if (result.ok) {
        setUser(null)
        setStatus('signedOut')
        setErrorMessage('')
        setSessionExpired(false)
      }
      return result
    },
    []
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        errorMessage,
        sessionExpired,
        clearSessionExpired,
        signIn,
        signOut,
        retryCheck,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// Keeping useAuth in the same file as AuthProvider avoids creating an unlisted helper file
// oxlint-disable-next-line react/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return context
}
