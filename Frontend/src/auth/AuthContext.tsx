import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

type AuthContextValue = {
  user: AuthUser | null
  status: AuthStatus
  errorMessage: string
  signIn: (user: AuthUser) => void
  signOut: () => Promise<LogoutResult>
  retryCheck: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('checking')
  const [errorMessage, setErrorMessage] = useState('')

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

  const signIn = useCallback((nextUser: AuthUser) => {
    setUser(nextUser)
    setStatus('signedIn')
    setErrorMessage('')
  }, [])

  const signOut = useCallback(async (): Promise<LogoutResult> => {
    const result = await logoutUser()
    if (result.ok) {
      setUser(null)
      setStatus('signedOut')
      setErrorMessage('')
    }
    return result
  }, [])

  return (
    <AuthContext.Provider
      value={{ user, status, errorMessage, signIn, signOut, retryCheck }}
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
