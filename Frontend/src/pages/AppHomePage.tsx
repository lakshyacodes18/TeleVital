import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { Logo } from '../components/Logo.tsx'
import type { UserRole } from '../data/auth.ts'

const ROLE_LABELS: Record<UserRole, string> = {
  paramedic: 'Health worker',
  doctor: 'Specialist doctor',
}

export default function AppHomePage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const handleLogout = async () => {
    setLogoutError('')
    setIsLoggingOut(true)
    const result = await signOut()
    setIsLoggingOut(false)

    if (!result.ok) {
      setLogoutError(result.message)
      return
    }

    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      {/* Minimal header matching /login */}
      <header className="px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Logo />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h1 className="font-serif text-3xl font-normal text-ink sm:text-[34px]">
            Hello, {user?.name}
          </h1>

          {/* Role and hospital summary from the verified session */}
          <dl className="mt-5 space-y-2 rounded-xl border border-line bg-sand/70 p-4 text-sm text-ink">
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-muted">Role</dt>
              <dd className="font-medium">
                {user ? ROLE_LABELS[user.role] : ''}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-muted">Hospital</dt>
              <dd className="font-medium">{user?.hospital}</dd>
            </div>
          </dl>

          <p className="mt-5 text-base text-muted">
            Your workspace is being built
          </p>

          {logoutError && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
            >
              <svg
                className="mt-0.5 h-4 w-4 shrink-0 text-primary-dark"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="2"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                />
              </svg>
              <span>{logoutError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingOut ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </main>

      <footer className="px-5 py-6 text-center text-xs text-muted">
        © TeleVital
      </footer>
    </div>
  )
}
