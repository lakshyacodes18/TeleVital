import type { AuthUser } from '../data/auth.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

const WORKSPACE_TILES = [
  {
    title: 'Patients',
    emptyState: 'No patients recorded yet',
  },
  {
    title: 'Cases',
    emptyState: 'No cases yet',
  },
  {
    title: 'Follow-ups',
    emptyState: 'No follow-ups scheduled yet',
  },
  {
    title: 'Alerts',
    emptyState: 'No alerts yet',
  },
] as const

export function HealthWorkerHome({ user }: { user: AuthUser }) {
  usePageTitle('Home · TeleVital')
  return (
    <div className="space-y-6">
      {/* Greeting and verified hospital from the user's account */}
      <div>
        <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
          Hello, {user.name}
        </h1>
        <p className="mt-1 text-base text-muted">{user.hospital}</p>
      </div>

      {/* Large primary action card (disabled until the New referral page is built) */}
      <section
        aria-disabled="true"
        aria-labelledby="new-referral-heading"
        className="rounded-2xl bg-primary p-6 text-white shadow-xs opacity-90 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="new-referral-heading"
              className="font-serif text-2xl font-normal text-white sm:text-3xl"
            >
              Start a new referral
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Record symptoms, vitals, and clinical notes to alert an on-call
              specialist.
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white">
            Soon
          </span>
        </div>
      </section>

      {/* Four status summary tiles with honest empty states and zero invented counts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {WORKSPACE_TILES.map((tile) => (
          <section
            key={tile.title}
            aria-label={tile.title}
            className="rounded-2xl border border-line bg-card p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-base font-semibold text-ink">
                {tile.title}
              </h2>
              <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-control">
                Soon
              </span>
            </div>
            <p className="mt-3 text-sm text-muted">{tile.emptyState}</p>
          </section>
        ))}
      </div>

      <p className="pt-2 text-sm text-muted">
        Your workspace is being built, one page at a time.
      </p>
    </div>
  )
}
