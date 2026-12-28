import { Container } from '../components/Container.tsx'
import { Footer } from '../components/Footer.tsx'
import { TopBar } from '../components/TopBar.tsx'
import { usePageTitle } from '../hooks/usePageTitle.ts'

// Info icon for the draft notice so prototype status is shown with icon + text, never red
function NoticeIcon() {
  return (
    <svg
      className="mt-0.5 h-5 w-5 shrink-0 text-primary"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
      />
    </svg>
  )
}

export default function GrievancePage() {
  usePageTitle('Grievance contact · TeleVital')

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <TopBar />

      <main className="flex-1 py-12 sm:py-16 lg:py-20">
        <Container>
          <div className="mx-auto max-w-3xl space-y-8">
            <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
              Grievance contact
            </h1>

            <div className="flex items-start gap-3 rounded-2xl border border-line bg-sand/60 p-4 text-sm leading-relaxed text-ink sm:p-5">
              <NoticeIcon />
              <p>
                Draft. TeleVital is a prototype for fictional data only. This wording has not been reviewed by a legal or clinical expert. Do not enter real patient information.
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
              <section className="space-y-3">
                <h2 className="font-serif text-xl font-normal text-ink sm:text-2xl">
                  Contact status
                </h2>
                <p className="text-base leading-relaxed text-muted">
                  A contact for complaints, or for requests to see or correct your data, has not been set up yet.
                </p>
              </section>
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  )
}
