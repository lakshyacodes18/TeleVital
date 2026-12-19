import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext.tsx'
import { Logo } from '../components/Logo.tsx'

// Guards private routes so only signed-in users can view them, without flashing protected content
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status, errorMessage, retryCheck } = useAuth()

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen flex-col bg-cream text-ink">
        <header className="px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <Logo />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
          >
            <p className="text-base text-ink">Checking your session…</p>
          </div>
        </main>

        <footer className="px-5 py-6 text-center text-xs text-muted">
          © TeleVital
        </footer>
      </div>
    )
  }

  if (status === 'signedOut') {
    return <Navigate to="/login" replace />
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col bg-cream text-ink">
        <header className="px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <Logo />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
          <div
            role="alert"
            aria-live="polite"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8"
          >
            <div className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3.5 text-sm text-ink">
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
              <span>
                {errorMessage ||
                  "Can't reach the server. Check your connection and try again."}
              </span>
            </div>

            <button
              type="button"
              onClick={retryCheck}
              className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Try again
            </button>
          </div>
        </main>

        <footer className="px-5 py-6 text-center text-xs text-muted">
          © TeleVital
        </footer>
      </div>
    )
  }

  return <>{children}</>
}
