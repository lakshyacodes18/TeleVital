import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { UrgencyBadge } from '../components/app/UrgencyBadge.tsx'
import {
  getCaseFilterGroup,
  getCaseStatusLabel,
  type CaseFilterGroup,
} from '../data/caseStatus.ts'
import type { ReferralPriority } from '../data/referralOptions.ts'
import { listMyReferrals, type ReferralRecord } from '../data/referrals.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

const URGENCY_ORDER: Record<ReferralPriority, number> = {
  Critical: 0,
  Urgent: 1,
  Routine: 2,
}

const FILTER_OPTIONS: {
  id: CaseFilterGroup
  label: string
  emptyTitle: string
  emptyNote: string
}[] = [
  {
    id: 'active',
    label: 'Active',
    emptyTitle: 'No active cases',
    emptyNote: 'Referrals waiting for or under specialist review will appear here.',
  },
  {
    id: 'completed',
    label: 'Completed',
    emptyTitle: 'No completed cases yet',
    emptyNote: 'Referrals with specialist advice will appear here.',
  },
  {
    id: 'cancelled',
    label: 'Cancelled',
    emptyTitle: 'No cancelled cases',
    emptyNote: 'Referrals cancelled before specialist review will appear here.',
  },
]

function formatRelativeTime(isoDate: string, nowMs: number): string {
  const timestamp = new Date(isoDate).getTime()
  if (Number.isNaN(timestamp)) return ''

  const diffSeconds = Math.max(0, Math.floor((nowMs - timestamp) / 1000))
  const diffMinutes = Math.floor(diffSeconds / 60)

  if (diffMinutes < 1) return 'just now'
  if (diffMinutes === 1) return '1 minute ago'
  if (diffMinutes < 60) return `${diffMinutes} minutes ago`

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours === 1) return '1 hour ago'
  if (diffHours < 24) return `${diffHours} hours ago`

  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 7) return `${diffDays} days ago`

  return `on ${new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp))}`
}

function formatUpdatedClock(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
  }).format(new Date(ms))
}

function sortCasesForGroup(
  items: ReferralRecord[],
  group: CaseFilterGroup
): ReferralRecord[] {
  const copy = [...items]

  if (group === 'active') {
    // Active queue prioritizes Critical -> Urgent -> Routine, then longest-waiting first
    return copy.sort((a, b) => {
      const rankDiff = URGENCY_ORDER[a.priority] - URGENCY_ORDER[b.priority]
      if (rankDiff !== 0) return rankDiff
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })
  }

  return copy.sort((a, b) => {
    const timeA = new Date(
      group === 'completed' ? a.completedAt || a.createdAt : a.createdAt
    ).getTime()
    const timeB = new Date(
      group === 'completed' ? b.completedAt || b.createdAt : b.createdAt
    ).getTime()
    return timeB - timeA
  })
}

type FetchState = {
  tick: number
  referrals: ReferralRecord[]
  loadedAtMs: number
  error: string
}

export default function CasesPage() {
  usePageTitle('Cases · TeleVital')
  const { user, signOut } = useAuth()

  const [selectedFilter, setSelectedFilter] =
    useState<CaseFilterGroup>('active')
  const [refreshTick, setRefreshTick] = useState(0)
  // Storing refreshTick alongside the fetched data lets loading derive without synchronous setState
  const [fetchState, setFetchState] = useState<FetchState | null>(null)

  useEffect(() => {
    let isCancelled = false

    listMyReferrals().then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setFetchState({
          tick: refreshTick,
          referrals: [],
          loadedAtMs: Date.now(),
          error: result.message,
        })
        return
      }

      setFetchState({
        tick: refreshTick,
        referrals: result.referrals,
        loadedAtMs: Date.now(),
        error: '',
      })
    })

    return () => {
      isCancelled = true
    }
  }, [refreshTick, signOut])

  const isLoading = fetchState === null || fetchState.tick !== refreshTick
  const errorMessage = !isLoading ? fetchState.error : ''
  const allReferrals = !isLoading ? fetchState.referrals : []
  const loadedAtMs = fetchState?.loadedAtMs ?? 0

  const groupedCounts: Record<CaseFilterGroup, number> = {
    active: 0,
    completed: 0,
    cancelled: 0,
  }
  for (const item of allReferrals) {
    groupedCounts[getCaseFilterGroup(item.status)] += 1
  }

  const visibleCases = sortCasesForGroup(
    allReferrals.filter(
      (item) => getCaseFilterGroup(item.status) === selectedFilter
    ),
    selectedFilter
  )

  const activeFilterMeta =
    FILTER_OPTIONS.find((option) => option.id === selectedFilter) ??
    FILTER_OPTIONS[0]

  return (
    <div className="space-y-6">
      {/* Header row with title, hospital subtitle, Refresh button, and Last updated time */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
            Cases
          </h1>
          <p className="mt-1 text-base text-muted">{user?.hospital}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {loadedAtMs > 0 && !isLoading && !errorMessage && (
            <span className="text-xs text-muted">
              Last updated {formatUpdatedClock(loadedAtMs)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
          >
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Filter pills with counts */}
      <div
        role="group"
        aria-label="Filter cases by status"
        className="flex flex-wrap gap-2"
      >
        {FILTER_OPTIONS.map((option) => {
          const isSelected = selectedFilter === option.id
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setSelectedFilter(option.id)}
              aria-current={isSelected ? 'true' : undefined}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isSelected
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-card text-ink hover:bg-sand/60'
              }`}
            >
              <span>{option.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-sand text-ink'
                }`}
              >
                {groupedCounts[option.id]}
              </span>
            </button>
          )
        })}
      </div>

      {/* Loading state */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs"
        >
          <p className="text-base text-ink">Loading cases…</p>
        </div>
      )}

      {/* Error state */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 shadow-xs"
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
            <span>{errorMessage}</span>
          </div>

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty state for current filter */}
      {!isLoading && !errorMessage && visibleCases.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8">
          <p className="text-base font-medium text-ink">
            {activeFilterMeta.emptyTitle}
          </p>
          <p className="mt-1.5 text-sm text-muted">
            {activeFilterMeta.emptyNote}
          </p>
        </div>
      )}

      {/* Case cards */}
      {!isLoading && !errorMessage && visibleCases.length > 0 && (
        <ul aria-label="Hospital referrals" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleCases.map((item) => {
            const relativeSent = formatRelativeTime(item.createdAt, loadedAtMs)
            return (
              <li key={item._id}>
                <Link
                  to={`/cases/${item._id}`}
                  className="block h-full rounded-2xl border border-line bg-card p-5 shadow-xs transition hover:border-primary/50 hover:bg-sand/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="min-w-0 break-words font-serif text-xl font-normal text-ink">
                      {item.patient?.name || 'Patient record unavailable'}
                    </h2>
                    <UrgencyBadge priority={item.priority} />
                  </div>

                  <p className="mt-2.5 text-sm font-medium text-ink">
                    {getCaseStatusLabel(item.status)}
                  </p>

                  {relativeSent && (
                    <p className="mt-1 text-xs text-muted">
                      Sent {relativeSent}
                    </p>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
