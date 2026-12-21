import type { ReferralPriority } from '../../data/referralOptions.ts'

// Always pairs status colour with an icon and word so urgency is never communicated by colour alone
export function UrgencyBadge({ priority }: { priority: ReferralPriority }) {
  if (priority === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-critical bg-critical/10 px-3 py-1 text-sm font-semibold text-critical">
        <svg
          className="h-4 w-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="2"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
          />
        </svg>
        <span>Critical</span>
      </span>
    )
  }

  if (priority === 'Urgent') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-urgent bg-urgent/20 px-3 py-1 text-sm font-semibold text-ink">
        <svg
          className="h-4 w-4 shrink-0 text-ink"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="2"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <span>Urgent</span>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sand px-3 py-1 text-sm font-semibold text-ink">
      <svg
        className="h-4 w-4 shrink-0 text-ink"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="2"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span>Routine</span>
    </span>
  )
}
