import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAlerts } from '../alerts/AlertsContext.tsx'
import type { AppNotification } from '../data/notifications.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

function getAlertTitle(notification: AppNotification): string {
  switch (notification.type) {
    case 'CONSULTATION_ACCEPTED':
      return 'A specialist accepted a case'
    case 'CONSULTATION_RELEASED':
      return 'A specialist returned a referral to the queue'
    case 'CONSULTATION_COMPLETED':
      return 'A specialist sent advice'
    case 'CONSULTATION_CREATED':
      return 'New referral created'
    case 'CRITICAL_ALERT':
      return 'Critical case update'
    default:
      return notification.message
  }
}

function formatRelativeTime(isoDate: string, nowMs: number): string {
  const timestamp = new Date(isoDate).getTime()
  if (Number.isNaN(timestamp)) return ''

  const diffSeconds = Math.max(0, Math.floor((nowMs - timestamp) / 1000))
  const diffMinutes = Math.floor(diffSeconds / 60)

  if (diffMinutes < 1) return 'Just now'
  if (diffMinutes === 1) return '1 minute ago'
  if (diffMinutes < 60) return `${diffMinutes} minutes ago`

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours === 1) return '1 hour ago'
  if (diffHours < 24) return `${diffHours} hours ago`

  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 7) return `${diffDays} days ago`

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp))
}

function formatUpdatedClock(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
  }).format(new Date(ms))
}

export default function AlertsPage() {
  usePageTitle('Alerts · TeleVital')
  const {
    list,
    isLoading,
    error,
    lastLoadedAtMs,
    connectionStatus,
    markRead,
    refresh,
  } = useAlerts()
  const navigate = useNavigate()
  const [actionError, setActionError] = useState('')
  const [openingAlertId, setOpeningAlertId] = useState<string | null>(null)

  const handleOpenAlert = async (alert: AppNotification) => {
    if (openingAlertId) return
    setActionError('')
    setOpeningAlertId(alert._id)
    const result = await markRead(alert._id)

    if (!result.ok) {
      setOpeningAlertId(null)
      setActionError(result.message)
      return
    }

    if (alert.consultationId) {
      navigate(`/cases/${alert.consultationId}`)
      return
    }

    setOpeningAlertId(null)
  }

  return (
    <div className="space-y-6">
      {/* Header row with title, live connection indicator, Refresh button, and Last updated time */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
            Alerts
          </h1>
          <p className="mt-1 text-sm text-muted">
            {connectionStatus === 'live'
              ? 'Live updates on'
              : 'Live updates off, use Refresh'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {lastLoadedAtMs > 0 && !isLoading && !error && (
            <span className="text-xs text-muted">
              Last updated {formatUpdatedClock(lastLoadedAtMs)}
            </span>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
          >
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Inline error when marking an alert read fails */}
      {actionError && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3.5 text-sm text-ink"
        >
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
          <span>{actionError}</span>
        </div>
      )}

      {/* Loading state */}
      {isLoading && list.length === 0 && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs"
        >
          <p className="text-base text-ink">Loading alerts…</p>
        </div>
      )}

      {/* Fetch error state */}
      {!isLoading && error && (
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
            <span>{error}</span>
          </div>

          <button
            type="button"
            onClick={refresh}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && list.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8">
          <p className="text-base text-ink">
            No alerts yet. You'll see updates here when a specialist responds.
          </p>
        </div>
      )}

      {/* Alert cards */}
      {!error && list.length > 0 && (
        <ul aria-label="Alerts list" className="space-y-3">
          {list.map((alert) => {
            const title = getAlertTitle(alert)
            const showSeparateMessage = title !== alert.message
            const relativeTime = formatRelativeTime(
              alert.createdAt,
              lastLoadedAtMs || Date.parse(alert.createdAt)
            )

            return (
              <li key={alert._id}>
                <button
                  type="button"
                  disabled={Boolean(openingAlertId)}
                  onClick={() => handleOpenAlert(alert)}
                  className={`w-full rounded-2xl border p-5 text-left shadow-xs transition hover:border-primary/50 hover:bg-sand/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 ${
                    alert.isRead
                      ? 'border-line bg-card'
                      : 'border-primary/40 bg-primary-soft/25'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="font-serif text-xl font-normal text-ink">
                      {openingAlertId === alert._id ? 'Opening…' : title}
                    </h2>

                    {!alert.isRead && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary-dark">
                        <span
                          className="h-2 w-2 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                        <span>New</span>
                      </span>
                    )}
                  </div>

                  {showSeparateMessage && (
                    <p className="mt-1.5 text-sm text-ink">{alert.message}</p>
                  )}

                  {relativeTime && (
                    <p className="mt-2 text-xs text-muted">{relativeTime}</p>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
