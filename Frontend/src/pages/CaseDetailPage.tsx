import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAlerts } from '../alerts/AlertsContext.tsx'
import { useAuth } from '../auth/AuthContext.tsx'
import { UrgencyBadge } from '../components/app/UrgencyBadge.tsx'
import { getCaseStatusLabel } from '../data/caseStatus.ts'
import { getFollowUpOutcomeLabel } from '../data/followUpOptions.ts'
import { RED_FLAG_OPTIONS, VITAL_FIELDS } from '../data/referralOptions.ts'
import { formatDueDate } from '../lib/dates.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'
import {
  cancelReferral,
  getReferral,
  type ReferralRecord,
} from '../data/referrals.ts'

function formatIndianDateTime(isoDate?: string): string | null {
  if (!isoDate) return null
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

type FetchState = {
  id: string
  tick: number
  referral: ReferralRecord | null
  notFound: boolean
  error: string
}

export default function CaseDetailPage() {
  // Never expose a patient's name in browser history or tab titles
  usePageTitle('Case · TeleVital')
  const { id } = useParams()
  const { signOut } = useAuth()
  const { list: alertsList } = useAlerts()

  const caseId = id?.trim() ?? ''
  const [retryTick, setRetryTick] = useState(0)
  const [fetchState, setFetchState] = useState<FetchState | null>(null)

  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const isMountedRef = useRef(true)
  const activeCaseIdRef = useRef(caseId)
  const retryTickRef = useRef(retryTick)
  const quietRequestIdRef = useRef(0)
  const seenAlertIdsRef = useRef<Set<string> | null>(null)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    activeCaseIdRef.current = caseId
    seenAlertIdsRef.current = null
  }, [caseId])

  useEffect(() => {
    retryTickRef.current = retryTick
  }, [retryTick])

  const reloadCaseQuietly = useCallback(
    async (targetCaseId: string) => {
      if (!targetCaseId) return
      const requestId = ++quietRequestIdRef.current

      const result = await getReferral(targetCaseId)
      if (
        !isMountedRef.current ||
        activeCaseIdRef.current !== targetCaseId ||
        quietRequestIdRef.current !== requestId
      ) {
        return
      }

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        if (result.notFound) {
          setFetchState({
            id: targetCaseId,
            tick: retryTickRef.current,
            referral: null,
            notFound: true,
            error: result.message,
          })
        }
        return
      }

      setFetchState({
        id: targetCaseId,
        tick: retryTickRef.current,
        referral: result.referral,
        notFound: false,
        error: '',
      })
    },
    [signOut]
  )

  useEffect(() => {
    if (!caseId) return

    let isCancelled = false

    getReferral(caseId).then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setFetchState({
          id: caseId,
          tick: retryTick,
          referral: null,
          notFound: Boolean(result.notFound),
          error: result.message,
        })
        return
      }

      setFetchState({
        id: caseId,
        tick: retryTick,
        referral: result.referral,
        notFound: false,
        error: '',
      })
    })

    return () => {
      isCancelled = true
    }
  }, [caseId, retryTick, signOut])

  // Quietly refresh this case when a new live alert arrives for it
  useEffect(() => {
    if (!caseId) return

    if (seenAlertIdsRef.current === null) {
      seenAlertIdsRef.current = new Set(alertsList.map((item) => item._id))
      return
    }

    let hasNewAlertForCase = false
    for (const item of alertsList) {
      if (!seenAlertIdsRef.current.has(item._id)) {
        seenAlertIdsRef.current.add(item._id)
        if (item.consultationId === caseId) {
          hasNewAlertForCase = true
        }
      }
    }

    if (hasNewAlertForCase) {
      void reloadCaseQuietly(caseId)
    }
  }, [alertsList, caseId, reloadCaseQuietly])

  const isLoading =
    Boolean(caseId) &&
    (fetchState === null ||
      fetchState.id !== caseId ||
      fetchState.tick !== retryTick)

  const referral = !isLoading ? (fetchState?.referral ?? null) : null
  const notFound = !caseId || (!isLoading && Boolean(fetchState?.notFound))
  const errorMessage = !isLoading && !notFound ? (fetchState?.error ?? '') : ''

  const handleConfirmCancel = async () => {
    if (!referral || isCancelling) return

    setCancelError('')
    setIsCancelling(true)
    const result = await cancelReferral(referral._id)
    setIsCancelling(false)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setShowCancelConfirm(false)
      setCancelError(result.message)
      if (result.notFound || result.conflict) {
        // Quietly reload so the page updates its status while keeping cancelError visible
        void reloadCaseQuietly(referral._id)
      }
      return
    }

    setShowCancelConfirm(false)
    setStatusMessage('Referral cancelled')
    void reloadCaseQuietly(referral._id)
  }

  const backLink = (
    <Link
      to="/cases"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span aria-hidden="true">←</span>
      <span>Cases</span>
    </Link>
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        {backLink}
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs"
        >
          <p className="text-base text-ink">Loading case details…</p>
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        {backLink}
        <div
          role="alert"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
        >
          <h1 className="font-serif text-2xl font-normal text-ink sm:text-3xl">
            We can't find this case.
          </h1>
          <div className="mt-6">
            <Link
              to="/cases"
              className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Back to cases
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (errorMessage || !referral) {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        {backLink}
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
            <span>
              {errorMessage ||
                "Can't reach the server. Check your connection and try again."}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  const timelineSteps: { label: string; time: string }[] = []
  const sentTime = formatIndianDateTime(referral.createdAt)
  if (sentTime) {
    timelineSteps.push({ label: 'Sent', time: sentTime })
  }
  const acceptedTime = formatIndianDateTime(referral.assignedAt)
  if (acceptedTime) {
    const doctorLabel = referral.doctor?.name
      ? `Accepted by Dr. ${referral.doctor.name}`
      : 'Accepted by specialist'
    timelineSteps.push({ label: doctorLabel, time: acceptedTime })
  }
  const completedTime = formatIndianDateTime(referral.completedAt)
  if (completedTime) {
    timelineSteps.push({ label: 'Completed', time: completedTime })
  }
  const cancelledTime = formatIndianDateTime(referral.cancelledAt)
  if (cancelledTime) {
    timelineSteps.push({ label: 'Cancelled', time: cancelledTime })
  }

  const redFlagLabels = (referral.redFlags ?? []).map((flagId) => {
    const match = RED_FLAG_OPTIONS.find((option) => option.id === flagId)
    return match ? match.label : flagId
  })

  const enteredVitals = VITAL_FIELDS.filter(
    (field) =>
      referral.vitals &&
      referral.vitals[field.key] !== undefined &&
      referral.vitals[field.key] !== null
  )
  const legacyBloodPressure = referral.vitals?.bloodPressure?.trim() || ''

  return (
    <div className="space-y-6">
      {backLink}

      {/* Header row with patient name, urgency badge, plain status, and patient link */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
              {referral.patient?.name || 'Patient record unavailable'}
            </h1>
            <UrgencyBadge priority={referral.priority} />
          </div>
          <p className="mt-1.5 text-base font-medium text-muted">
            {getCaseStatusLabel(referral.status)}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {referral.patient?._id && (
            <Link
              to={`/patients/${referral.patient._id}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Open patient profile
            </Link>
          )}

          {referral.status === 'Waiting' && !showCancelConfirm && (
            <button
              type="button"
              onClick={() => {
                setCancelError('')
                setShowCancelConfirm(true)
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-cream px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Cancel referral
            </button>
          )}
        </div>
      </div>

      {/* Status message after successful cancel */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-line bg-primary-soft px-4 py-3 text-sm font-medium text-primary-dark"
        >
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
      )}

      {/* Cancel error alert (for example, 404 when already accepted by specialist) */}
      {cancelError && (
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
          <span>{cancelError}</span>
        </div>
      )}

      {/* Inline cancel confirmation without window.confirm */}
      {showCancelConfirm && referral.status === 'Waiting' && (
        <div
          role="region"
          aria-label="Confirm referral cancellation"
          className="space-y-4 rounded-2xl border border-apricot bg-sand/70 p-5"
        >
          <p className="text-sm font-medium text-ink">
            Cancel this referral? The specialist team will no longer see it.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleConfirmCancel}
              disabled={isCancelling}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            >
              {isCancelling ? 'Cancelling…' : 'Yes, cancel'}
            </button>
            <button
              type="button"
              onClick={() => setShowCancelConfirm(false)}
              disabled={isCancelling}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            >
              Keep referral
            </button>
          </div>
        </div>
      )}

      {/* Timeline with recorded timestamps only */}
      {timelineSteps.length > 0 && (
        <section
          aria-labelledby="case-timeline-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="case-timeline-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Timeline
          </h2>
          <ol className="mt-3 space-y-2 text-sm">
            {timelineSteps.map((step) => (
              <li
                key={step.label}
                className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/50 pb-2 last:border-b-0 last:pb-0"
              >
                <span className="min-w-0 break-words font-medium text-ink">
                  {step.label}
                </span>
                <span className="text-muted">{step.time}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Clinical cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Complaint card */}
        <section
          aria-labelledby="complaint-heading"
          className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="complaint-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Complaint
          </h2>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
            {referral.symptoms}
          </p>
        </section>

        {/* Red flags card */}
        <section
          aria-labelledby="red-flags-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="red-flags-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Red flags
          </h2>
          {redFlagLabels.length === 0 ? (
            <p className="mt-3 text-sm text-muted">None ticked</p>
          ) : (
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink">
              {redFlagLabels.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          )}
        </section>

        {/* Vitals card */}
        <section
          aria-labelledby="vitals-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="vitals-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Vitals
          </h2>
          {enteredVitals.length === 0 && !legacyBloodPressure ? (
            <p className="mt-3 text-sm text-muted">None recorded</p>
          ) : (
            <dl className="mt-3 space-y-2 text-sm">
              {enteredVitals.map((field) => (
                <div
                  key={field.key}
                  className="flex justify-between gap-3 border-b border-line/40 pb-1.5 last:border-b-0 last:pb-0"
                >
                  <dt className="text-muted">{field.label}</dt>
                  <dd className="font-medium text-ink">
                    {referral.vitals?.[field.key]} {field.unit}
                  </dd>
                </div>
              ))}
              {legacyBloodPressure &&
                referral.vitals?.systolic === undefined &&
                referral.vitals?.diastolic === undefined && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Blood pressure</dt>
                    <dd className="font-medium text-ink">
                      {legacyBloodPressure}
                    </dd>
                  </div>
                )}
            </dl>
          )}
        </section>

        {/* Specialist advice card */}
        <section
          aria-labelledby="advice-heading"
          className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="advice-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Specialist advice
          </h2>
          {referral.status === 'Completed' ? (
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-muted">Diagnosis</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words font-medium text-ink">
                  {referral.diagnosis?.trim() || 'Not recorded'}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Prescription</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words font-medium text-ink">
                  {referral.prescription?.trim() || 'Not recorded'}
                </dd>
              </div>
              {referral.doctorNotes?.trim() && (
                <div>
                  <dt className="text-muted">Notes</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap break-words font-medium text-ink">
                    {referral.doctorNotes}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-muted">No advice yet</p>
          )}
        </section>

        {/* Follow-up card shown when specialist requested a check-back */}
        {referral.followUp?.requested && (
          <section
            aria-labelledby="case-followup-heading"
            className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6 md:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="case-followup-heading"
                className="font-sans text-base font-semibold text-ink"
              >
                Follow-up
              </h2>
              <span className="rounded-full border border-line bg-sand px-3 py-0.5 text-xs font-semibold text-ink">
                {referral.followUp.status || 'Open'}
              </span>
            </div>

            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-muted">Check back by</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {formatDueDate(referral.followUp.dueDate)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Instruction</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-ink">
                  {referral.followUp.instruction || 'No instruction given'}
                </dd>
              </div>
              {referral.followUp.status === 'Done' &&
                referral.followUp.outcome && (
                  <div className="border-t border-line/70 pt-3 space-y-2">
                    <div>
                      <dt className="text-muted">Outcome</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {getFollowUpOutcomeLabel(
                          referral.followUp.outcome.result
                        )}
                      </dd>
                    </div>
                    {referral.followUp.outcome.note && (
                      <div>
                        <dt className="text-muted">Note</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap break-words text-ink">
                          {referral.followUp.outcome.note}
                        </dd>
                      </div>
                    )}
                    {formatIndianDateTime(
                      referral.followUp.outcome.recordedAt ?? undefined
                    ) && (
                      <div>
                        <dt className="text-muted">Recorded</dt>
                        <dd className="mt-0.5 text-ink">
                          {formatIndianDateTime(
                            referral.followUp.outcome.recordedAt ?? undefined
                          )}
                        </dd>
                      </div>
                    )}
                  </div>
                )}
            </dl>

            {referral.followUp.status === 'Open' && (
              <div className="mt-4">
                <Link
                  to="/follow-ups"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Go to follow-ups
                </Link>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
