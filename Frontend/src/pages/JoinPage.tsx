import { Logo } from '../components/Logo.tsx'
import { JoinForm } from '../components/JoinForm.tsx'
import { OfflineBanner } from '../components/app/OfflineBanner.tsx'
import { usePageTitle } from '../hooks/usePageTitle.ts'

export default function JoinPage() {
  usePageTitle('Join · TeleVital')
  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      {/* Minimal header with the brand logo linking back to the welcome page */}
      <header className="px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Logo />
        </div>
      </header>

      <OfflineBanner />

      {/* Centred invitation onboarding card */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <JoinForm />
      </main>

      {/* Quiet footer landmark */}
      <footer className="px-5 py-6 text-center text-xs text-muted">
        © TeleVital
      </footer>
    </div>
  )
}
