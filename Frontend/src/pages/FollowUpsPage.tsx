import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { FollowUpOutcomeForm } from '../components/app/FollowUpOutcomeForm.tsx'
import { UrgencyBadge } from '../components/app/UrgencyBadge.tsx'
import {
  getFollowUpOutcomeLabel,
  type FollowUpResult,
} from '../data/followUpOptions.ts'
import { listFollowUps, type FollowUpItem } from '../data/referrals.ts'
import { formatDueDate, isOverdue } from '../lib/dates.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

type FollowUpFilter = 'Open' | 'Done'

const FILTER_OPTIONS: {
  id: FollowUpFilter
  label: string
  emptyTitle: string
}[] = [
  {
    id: 'Open',
    label: 'Open',
    emptyTitle: 'No open follow-ups',
  },
  {
    id: 'Done',
    label: 'Done',
    emptyTitle: 'No completed follow-ups yet',
  },
]

function formatUpdatedClock(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
  }).format(new Date(ms))
}

function formatRecordedDate(isoDate?: string | null): string | null {
  if (!isoDate) return null
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

type FetchState = {
  tick: number
  items: FollowUpItem[]
  error: string
  lastLoadedAtMs: number
}

export default function FollowUpsPage() {
  usePageTitle('Follow-ups · TeleVital')
  const { user, signOut } = useAuth()

  const [activeFilter, setActiveFilter] = useState<FollowUpFilter>('Open')
  const [refreshTick, setRefreshTick] = useState(0)
  const [fetchState, setFetchState] = useState<FetchState | null>(null)

  const [openFormCaseId, setOpenFormCaseId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [savedReferralPatientId, setSavedReferralPatientId] = useState<
    string | null
  >(null)
  const [alreadyRecordedMessage, setAlreadyRecordedMessage] = useState('')

  useEffect(() => {
    let isCancelled = false

    listFollowUps().then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setFetchState({
          tick: refreshTick,
          items: [],
          error: result.message,
          lastLoadedAtMs: Date.now(),
        })
        return
      }

      setFetchState({
        tick: refreshTick,
        items: result.followUps,
        error: '',
        lastLoadedAtMs: Date.now(),
      })
    })

    return () => {
      isCancelled = true
    }
  }, [refreshTick, signOut])

  const isLoading = fetchState === null || fetchState.tick !== refreshTick
  const errorMessage = !isLoading ? (fetchState?.error ?? '') : ''
  const allItems = fetchState?.items ?? []
  const lastLoadedAtMs = fetchState?.lastLoadedAtMs ?? 0

  // Preserve exact server ordering inside each filter group
  const openItems = allItems.filter((item) => item.followUp.status === 'Open')
  const doneItems = allItems.filter((item) => item.followUp.status === 'Done')
  const visibleItems = activeFilter === 'Open' ? openItems : doneItems

  const counts: Record<FollowUpFilter, number> = {
    Open: openItems.length,
    Done: doneItems.length,
  }

  const currentFilterMeta =
    FILTER_OPTIONS.find((option) => option.id === activeFilter) ??
    FILTER_OPTIONS[0]

  const handleOutcomeSaved = (
    caseId: string,
    patientId: string | undefined,
    saved: { result: FollowUpResult; note: string; recordedAt: string }
  ) => {
    setFetchState((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.id === caseId
            ? {
                ...item,
                followUp: {
                  ...item.followUp,
                  status: 'Done',
                  outcome: {
                    result: saved.result,
                    note: saved.note,
                    recordedAt: saved.recordedAt,
                  },
                },
              }
            : item
        ),
      }
    })

    setOpenFormCaseId(null)
    setAlreadyRecordedMessage('')
    setStatusMessage('Outcome saved')
    setSavedReferralPatientId(
      (saved.result === 'Worse' || saved.result === 'NeedsReferral') &&
        patientId
        ? patientId
        : null
    )
  }

  const handleAlreadyRecorded = (message: string) => {
    setOpenFormCaseId(null)
    setStatusMessage('')
    setSavedReferralPatientId(null)
    setAlreadyRecordedMessage(message)
    setRefreshTick((tick) => tick + 1)
  }

  return (
    <div className="space-y-6">
      {/* Header with hospital subtitle and manual refresh */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink sm:text-4xl">
            Follow-ups
          </h1>
          {user?.hospital && (
            <p className="mt-1 text-sm text-muted">{user.hospital}</p>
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
            onClick={() => {
              setAlreadyRecordedMessage('')
              setRefreshTick((tick) => tick + 1)
            }}
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Filter pills: Open (default, with count) and Done */}
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter follow-ups"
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

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 rounded-xl border border-line bg-primary-soft px-4 py-3.5 text-sm font-medium text-primary-dark sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5">
            <svg
              className="h-4 w-4 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="2.5"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4.5 12.75l6 6 9-13.5"
              />
            </svg>
            <span>{statusMessage}</span>
          </div>

          {savedReferralPatientId && (
            <Link
              to={`/referrals/new?patient=${savedReferralPatientId}`}
              className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Start a new referral for this patient
            </Link>
          )}
        </div>
      )}

      {alreadyRecordedMessage && (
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
          <span>{alreadyRecordedMessage}</span>
        </div>
      )}

      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-sm text-muted shadow-xs"
        >
          Loading follow-ups…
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
        <ul className="space-y-4" aria-label={`${currentFilterMeta.label} follow-ups`}>
          {visibleItems.map((item) => {
            const patient = item.patient
            const demographics =
              patient?.age !== undefined && patient?.gender
                ? `${patient.age}, ${patient.gender}`
                : patient?.gender || null
            const isOpen = item.followUp.status === 'Open'
            const overdue = isOpen && isOverdue(item.followUp.dueDate)
            const recordedDate = formatRecordedDate(
              item.followUp.outcome?.recordedAt
            )
            const needsNewReferral =
              !isOpen &&
              (item.followUp.outcome?.result === 'Worse' ||
                item.followUp.outcome?.result === 'NeedsReferral') &&
              Boolean(patient?.id)
            const isFormExpanded = isOpen && openFormCaseId === item.id

            return (
              <li
                key={item.id}
                className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="min-w-0 break-words text-lg font-semibold text-ink">
                        {patient?.name || 'Patient'}
                      </h2>
                      <UrgencyBadge priority={item.priority} />
                      {overdue && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-sand px-2.5 py-0.5 text-xs font-semibold text-ink">
                          <svg
                            className="h-3.5 w-3.5 shrink-0 text-ink"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth="2"
                            stroke="currentColor"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"
                            />
                          </svg>
                          <span>Overdue</span>
                        </span>
                      )}
                    </div>

                    {(demographics || patient?.phone) && (
                      <p className="text-sm text-muted">
                        {[demographics, patient?.phone]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}

                    <p className="text-sm font-medium text-ink">
                      Check back by {formatDueDate(item.followUp.dueDate)}
                    </p>
                  </div>

                  <Link
                    to={`/cases/${item.id}`}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full border border-ink/25 bg-cream px-4 py-2 text-xs font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    View case
                  </Link>
                </div>

                {/* Specialist instruction as plain text */}
                <div className="mt-4 rounded-xl border border-line/70 bg-cream/50 px-4 py-3 text-sm">
                  {item.followUp.instruction ? (
                    <p className="whitespace-pre-wrap break-words text-ink">
                      {item.followUp.instruction}
                    </p>
                  ) : (
                    <p className="text-muted">No instruction given</p>
                  )}
                </div>

                {/* Open action or Done outcome summary */}
                {isOpen && !isFormExpanded && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setStatusMessage('')
                        setSavedReferralPatientId(null)
                        setOpenFormCaseId(item.id)
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Record outcome
                    </button>
                  </div>
                )}

                {isFormExpanded && (
                  <FollowUpOutcomeForm
                    caseId={item.id}
                    onSaved={(saved) =>
                      handleOutcomeSaved(item.id, patient?.id, saved)
                    }
                    onAlreadyRecorded={handleAlreadyRecorded}
                    onCancel={() => setOpenFormCaseId(null)}
                  />
                )}

                {!isOpen && item.followUp.outcome && (
                  <div className="mt-4 space-y-2 border-t border-line/70 pt-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {getFollowUpOutcomeLabel(item.followUp.outcome.result)}
                      </span>
                      {recordedDate && (
                        <span className="text-xs text-muted">
                          Recorded on {recordedDate}
                        </span>
                      )}
                    </div>

                    {item.followUp.outcome.note && (
                      <p className="whitespace-pre-wrap break-words text-ink">
                        {item.followUp.outcome.note}
                      </p>
                    )}

                    {needsNewReferral && patient?.id && (
                      <div className="pt-1">
                        <Link
                          to={`/referrals/new?patient=${patient.id}`}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          Start a new referral for this patient
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
