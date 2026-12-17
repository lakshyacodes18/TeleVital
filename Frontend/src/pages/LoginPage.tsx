import { Logo } from '../components/Logo.tsx'
import { LoginForm } from '../components/LoginForm.tsx'

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      {/* Minimal header with the brand logo linking back to the welcome page */}
      <header className="px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Logo />
        </div>
      </header>

      {/* Centred login card */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <LoginForm />
      </main>

      {/* Quiet footer landmark */}
      <footer className="px-5 py-6 text-center text-xs text-muted">
        © TeleVital
      </footer>
    </div>
  )
}
