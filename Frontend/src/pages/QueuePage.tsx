import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { UrgencyBadge } from '../components/app/UrgencyBadge.tsx'
import {
  listMyActive,
  listMyCompleted,
  listWaiting,
  type SpecialistQueueItem,
} from '../data/specialist.ts'
import {
  useNewReferralEvents,
  type NewReferralEvent,
} from '../hooks/useNewReferralEvents.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

type QueueFilter = 'waiting' | 'active' | 'completed'

const FILTER_OPTIONS: {
  id: QueueFilter
  label: string
  emptyTitle: string
}[] = [
  {
    id: 'waiting',
    label: 'Waiting',
    emptyTitle: 'No referrals are waiting. New ones will appear here live.',
  },
  {
    id: 'active',
    label: 'My active',
    emptyTitle: 'You have no active cases',
  },
  {
    id: 'completed',
    label: 'Completed',
    emptyTitle: 'No completed cases yet',
  },
]

function formatRelativeTime(isoDate: string | undefined, nowMs: number): string {
  if (!isoDate) return ''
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

function truncateComplaint(text: string, maxLength = 120): string {
  const normalized = text.trim()
  if (normalized.length <= maxLength) {
    return normalized
  }
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`
}

type QueueFetchState = {
  tick: number
  waiting: SpecialistQueueItem[]
  active: SpecialistQueueItem[]
  completed: SpecialistQueueItem[]
  error: string
  lastLoadedAtMs: number
}

export default function QueuePage() {
  usePageTitle('Referral queue · TeleVital')
  const { user, signOut } = useAuth()

  const [activeFilter, setActiveFilter] = useState<QueueFilter>('waiting')
  const [refreshTick, setRefreshTick] = useState(0)
  const [fetchState, setFetchState] = useState<QueueFetchState | null>(null)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')

  const isMountedRef = useRef(true)
  const quietRefreshIdRef = useRef(0)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let isCancelled = false

    Promise.all([listWaiting(), listMyActive(), listMyCompleted()]).then(
      async ([waitingRes, activeRes, completedRes]) => {
        if (isCancelled) return

        if (
          (!waitingRes.ok && waitingRes.unauthorized) ||
          (!activeRes.ok && activeRes.unauthorized) ||
          (!completedRes.ok && completedRes.unauthorized)
        ) {
          await signOut()
          return
        }

        const firstError = !waitingRes.ok
          ? waitingRes.message
          : !activeRes.ok
            ? activeRes.message
            : !completedRes.ok
              ? completedRes.message
              : ''

        if (firstError) {
          setFetchState({
            tick: refreshTick,
            waiting: waitingRes.ok ? waitingRes.items : [],
            active: activeRes.ok ? activeRes.items : [],
            completed: completedRes.ok ? completedRes.items : [],
            error: firstError,
            lastLoadedAtMs: Date.now(),
          })
          return
        }

        setFetchState({
          tick: refreshTick,
          waiting: waitingRes.ok ? waitingRes.items : [],
          active: activeRes.ok ? activeRes.items : [],
          completed: completedRes.ok ? completedRes.items : [],
          error: '',
          lastLoadedAtMs: Date.now(),
        })
      }
    )

    return () => {
      isCancelled = true
    }
  }, [refreshTick, signOut])

  const handleNewReferral = useCallback(
    async (event: NewReferralEvent) => {
      setLiveAnnouncement(`A new ${event.priority} referral arrived`)

      const [waitingRes, activeRes] = await Promise.all([
        listWaiting(),
        listMyActive(),
      ])

      if (
        (!waitingRes.ok && waitingRes.unauthorized) ||
        (!activeRes.ok && activeRes.unauthorized)
      ) {
        await signOut()
        return
      }

      if (!waitingRes.ok && !activeRes.ok) {
        return
      }

      setFetchState((prev) =>
        prev
          ? {
              ...prev,
              waiting: waitingRes.ok ? waitingRes.items : prev.waiting,
              active: activeRes.ok ? activeRes.items : prev.active,
              lastLoadedAtMs: Date.now(),
            }
          : prev
      )
    },
    [signOut]
  )

  const handleQueueUpdated = useCallback(async () => {
    const requestId = ++quietRefreshIdRef.current
    const [waitingRes, activeRes] = await Promise.all([
      listWaiting(),
      listMyActive(),
    ])

    if (!isMountedRef.current || quietRefreshIdRef.current !== requestId) {
      return
    }

    if (
      (!waitingRes.ok && waitingRes.unauthorized) ||
      (!activeRes.ok && activeRes.unauthorized)
    ) {
      await signOut()
      return
    }

    if (!waitingRes.ok && !activeRes.ok) {
      return
    }

    setFetchState((prev) =>
      prev
        ? {
            ...prev,
            waiting: waitingRes.ok ? waitingRes.items : prev.waiting,
            active: activeRes.ok ? activeRes.items : prev.active,
            lastLoadedAtMs: Date.now(),
          }
        : prev
    )
  }, [signOut])

  const { connectionStatus } = useNewReferralEvents(
    handleNewReferral,
    handleQueueUpdated
  )

  const isLoading = fetchState === null || fetchState.tick !== refreshTick
  const errorMessage = !isLoading ? (fetchState?.error ?? '') : ''
  const waitingItems = fetchState?.waiting ?? []
  const activeItems = fetchState?.active ?? []
  const completedItems = fetchState?.completed ?? []
  const lastLoadedAtMs = fetchState?.lastLoadedAtMs ?? 0

  const counts: Record<QueueFilter, number> = {
    waiting: waitingItems.length,
    active: activeItems.length,
    completed: completedItems.length,
  }

  // Waiting keeps the exact ranked order returned by the server
  const visibleItems =
    activeFilter === 'waiting'
      ? waitingItems
      : activeFilter === 'active'
        ? activeItems
        : completedItems

  const currentFilterMeta =
    FILTER_OPTIONS.find((option) => option.id === activeFilter) ??
    FILTER_OPTIONS[0]

  return (
    <div className="space-y-6">
      {/* Announces new waiting referrals cleanly for screen-reader users */}
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Header with doctor name, refresh action, and live connection state */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink sm:text-4xl">
            Referral queue
          </h1>
          {user?.name && (
            <p className="mt-1 text-sm text-muted">{user.name}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {lastLoadedAtMs > 0 && !isLoading && (
            <span className="text-xs text-muted">
              Last updated {formatUpdatedClock(lastLoadedAtMs)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setRefreshTick((tick) => tick + 1)}
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Live updates status line and queue filter pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter referrals"
        >
          {FILTER_OPTIONS.map((option) => {
            const isSelected = activeFilter === option.id
            return (
              <button
                key={option.id}
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => setActiveFilter(option.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-card text-ink hover:bg-sand/70'
                }`}
              >
                <span>{option.label}</span>
                {fetchState !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      isSelected
                        ? 'bg-card/20 text-white'
                        : 'bg-sand text-muted'
                    }`}
                  >
                    {counts[option.id]}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <p className="text-xs font-medium text-muted">
          {connectionStatus === 'live'
            ? 'Live updates on'
            : 'Live updates off, use Refresh'}
        </p>
      </div>

      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-sm text-muted shadow-xs"
        >
          Loading referrals…
        </div>
      )}

      {!isLoading && errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-start gap-4 rounded-2xl border border-apricot bg-sand/70 p-6 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-primary-dark"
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
            onClick={() => setRefreshTick((tick) => tick + 1)}
            className="shrink-0 rounded-full border border-ink/25 bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && visibleItems.length === 0 && (
        <section className="rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h2 className="text-base font-semibold text-ink">
            {currentFilterMeta.emptyTitle}
          </h2>
        </section>
      )}

      {!isLoading && !errorMessage && visibleItems.length > 0 && (
        <ul className="space-y-3" aria-label={`${currentFilterMeta.label} referrals`}>
          {visibleItems.map((item) => {
            const patientDemographics =
              item.patient?.age !== undefined && item.patient?.gender
                ? `${item.patient.age}, ${item.patient.gender}`
                : item.patient?.gender || null

            const timeIso =
              activeFilter === 'waiting'
                ? item.createdAt
                : activeFilter === 'active'
                  ? item.startedAt
                  : item.completedAt

            const relativeTime = formatRelativeTime(timeIso, lastLoadedAtMs)
            const timeLabel =
              activeFilter === 'waiting'
                ? relativeTime
                  ? `Waiting ${relativeTime}`
                  : 'Waiting'
                : activeFilter === 'active'
                  ? relativeTime
                    ? `Accepted ${relativeTime}`
                    : 'Accepted'
                  : relativeTime
                    ? `Completed ${relativeTime}`
                    : 'Completed'

            return (
              <li key={item.id}>
                <Link
                  to={`/queue/${item.id}`}
                  className="block rounded-2xl border border-line bg-card p-4 shadow-xs transition hover:border-primary/50 hover:bg-cream/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <UrgencyBadge priority={item.priority} />

                        {activeFilter === 'waiting' ? (
                          patientDemographics && (
                            <span className="text-sm font-semibold text-ink">
                              {patientDemographics}
                            </span>
                          )
                        ) : (
                          item.patient?.name && (
                            <span className="text-base font-semibold text-ink">
                              {item.patient.name}
                            </span>
                          )
                        )}
                      </div>

                      <p className="break-words text-sm text-ink">
                        {truncateComplaint(item.symptoms)}
                      </p>

                      {item.hospital && (
                        <p className="break-words text-xs text-muted">
                          {item.hospital}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                      <span className="text-xs text-muted">{timeLabel}</span>
                      <span className="text-xs font-semibold text-primary-dark">
                        Review
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
