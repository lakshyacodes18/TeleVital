import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { Logo } from '../components/Logo.tsx'
import { LoginForm } from '../components/LoginForm.tsx'
import { OfflineBanner } from '../components/app/OfflineBanner.tsx'
import { usePageTitle } from '../hooks/usePageTitle.ts'

export default function LoginPage() {
  usePageTitle('Log in · TeleVital')
  const { status } = useAuth()

  // Redirect users who already hold a valid session straight to their workspace
  if (status === 'signedIn') {
    return <Navigate to="/home" replace />
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      {/* Minimal header with the brand logo linking back to the welcome page */}
      <header className="px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Logo />
        </div>
      </header>

      <OfflineBanner />

      {/* Centred login card */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        {status === 'checking' ? (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
          >
            <p className="text-base text-ink">Checking your session…</p>
          </div>
        ) : (
          <LoginForm />
        )}
      </main>

      {/* Quiet footer landmark */}
      <footer className="px-5 py-6 text-center text-xs text-muted">
        © TeleVital
      </footer>
    </div>
  )
}
