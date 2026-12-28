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

export default function PrivacyPage() {
  usePageTitle('Privacy notice · TeleVital')

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <TopBar />

      <main className="flex-1 py-12 sm:py-16 lg:py-20">
        <Container>
          <div className="mx-auto max-w-3xl space-y-8">
            <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
              Privacy notice
            </h1>

            <div className="flex items-start gap-3 rounded-2xl border border-line bg-sand/60 p-4 text-sm leading-relaxed text-ink sm:p-5">
              <NoticeIcon />
              <p>
                Draft. TeleVital is a prototype for fictional data only. This wording has not been reviewed by a legal or clinical expert. Do not enter real patient information.
              </p>
            </div>

            <div className="space-y-8 rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
              <section className="space-y-3">
                <h2 className="font-serif text-xl font-normal text-ink sm:text-2xl">
                  What we store
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-muted">
                  <li>
                    Staff: name, email, phone, hospital, role and a scrambled (hashed) form of the password.
                  </li>
                  <li>
                    Patients: name, age, gender, phone, address, blood group, medical history, ABHA number if entered, and the consent record.
                  </li>
                  <li>
                    Referrals: symptoms, vital signs, urgency, advice, prescription and follow-up notes.
                  </li>
                  <li>
                    Activity records: which account did what, and when.
                  </li>
                </ul>
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-xl font-normal text-ink sm:text-2xl">
                  Why
                </h2>
                <p className="text-base leading-relaxed text-muted">
                  To send a referral to a specialist and return advice, and to keep patient history for return visits.
                </p>
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-xl font-normal text-ink sm:text-2xl">
                  Who can see it
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-muted">
                  <li>
                    Health workers and doctors at the same hospital can see that hospital&apos;s patient records.
                  </li>
                  <li>
                    Before a specialist accepts a referral, specialists can see its clinical details but not the patient&apos;s name, phone or address. Anything identifying typed into free text may be visible.
                  </li>
                  <li>
                    The specialist who accepts can also see who the patient is.
                  </li>
                  <li>
                    Administrators manage staff accounts and do not see patient records.
                  </li>
                  <li>
                    The person who runs this prototype can access stored records directly.
                  </li>
                </ul>
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-xl font-normal text-ink sm:text-2xl">
                  Cookies and services
                </h2>
                <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-muted">
                  <li>
                    One sign-in cookie. It can last up to 30 days if you choose to stay signed in.
                  </li>
                  <li>
                    Hosting and database providers process the data needed to run the service. Internet addresses are used briefly to limit repeated attempts.
                  </li>
                  <li>
                    Fonts are loaded from Google Fonts, so your browser contacts Google.
                  </li>
                </ul>
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-xl font-normal text-ink sm:text-2xl">
                  How long we keep it
                </h2>
                <p className="text-base leading-relaxed text-muted">
                  This has not been decided. Nothing is deleted automatically today.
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
