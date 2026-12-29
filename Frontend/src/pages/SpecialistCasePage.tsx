import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import {
  AdviceForm,
  type CompletedAdvicePayload,
} from '../components/app/AdviceForm.tsx'
import { UrgencyBadge } from '../components/app/UrgencyBadge.tsx'
import { getCaseStatusLabel } from '../data/caseStatus.ts'
import { getFollowUpOutcomeLabel } from '../data/followUpOptions.ts'
import { RED_FLAG_OPTIONS, VITAL_FIELDS } from '../data/referralOptions.ts'
import { formatDueDate } from '../lib/dates.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'
import {
  acceptCase,
  getSpecialistCase,
  releaseCase,
  type ReleaseReason,
  type SpecialistCaseDetail,
} from '../data/specialist.ts'

const RELEASE_REASON_OPTIONS: { value: ReleaseReason; label: string }[] = [
  { value: 'unavailable', label: 'Cannot continue right now' },
  { value: 'outside_expertise', label: 'Outside my area' },
  { value: 'accepted_by_mistake', label: 'Accepted by mistake' },
]

const RED_FLAG_LABELS: Record<string, string> = Object.fromEntries(
  RED_FLAG_OPTIONS.map((option) => [option.id, option.label])
)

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
  consultation: SpecialistCaseDetail | null
  forbidden: boolean
  notFound: boolean
  error: string
}

export default function SpecialistCasePage() {
  // Never expose a patient's name in browser history or tab titles
  usePageTitle('Case review · TeleVital')
  const { id } = useParams()
  const navigate = useNavigate()
  const { signOut } = useAuth()

  const caseId = id?.trim() ?? ''
  const [retryTick, setRetryTick] = useState(0)
  const [fetchState, setFetchState] = useState<FetchState | null>(null)

  const [isAccepting, setIsAccepting] = useState(false)
  const [acceptError, setAcceptError] = useState('')
  const [adviceStatusMessage, setAdviceStatusMessage] = useState('')
  const [showReleaseForm, setShowReleaseForm] = useState(false)
  const [releaseReason, setReleaseReason] = useState<ReleaseReason | ''>('')
  const [isReleasing, setIsReleasing] = useState(false)
  const [releaseError, setReleaseError] = useState('')

  const headingRef = useRef<HTMLHeadingElement>(null)
  const focusHeadingAfterAcceptRef = useRef(false)

  useEffect(() => {
    if (!caseId) return

    let isCancelled = false

    getSpecialistCase(caseId).then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setFetchState({
          id: caseId,
          tick: retryTick,
          consultation: null,
          forbidden: Boolean(result.forbidden),
          notFound: Boolean(result.notFound),
          error: result.message,
        })
        return
      }

      setFetchState({
        id: caseId,
        tick: retryTick,
        consultation: result.consultation,
        forbidden: false,
        notFound: false,
        error: '',
      })
    })

    return () => {
      isCancelled = true
    }
  }, [caseId, retryTick, signOut])

  const isLoading =
    Boolean(caseId) &&
    (fetchState === null ||
      fetchState.id !== caseId ||
      fetchState.tick !== retryTick)

  const caseData = !isLoading ? (fetchState?.consultation ?? null) : null
  const isForbidden = !isLoading && Boolean(fetchState?.forbidden)
  const isNotFound = !caseId || (!isLoading && Boolean(fetchState?.notFound))
  const errorMessage =
    !isLoading && !isForbidden && !isNotFound ? (fetchState?.error ?? '') : ''

  // After accepting a waiting case, reload brings full patient details; focus the heading
  useEffect(() => {
    if (
      !isLoading &&
      caseData?.status === 'Accepted' &&
      focusHeadingAfterAcceptRef.current
    ) {
      focusHeadingAfterAcceptRef.current = false
      headingRef.current?.focus()
    }
  }, [isLoading, caseData?.status])

  const handleAcceptCase = async () => {
    if (!caseData || isAccepting) return
    setAcceptError('')
    setIsAccepting(true)

    const result = await acceptCase(caseData.id)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }

      setIsAccepting(false)
      if (result.conflict) {
        setAcceptError('Another specialist has already accepted this case.')
        setRetryTick((tick) => tick + 1)
        return
      }

      setAcceptError(result.message)
      return
    }

    setIsAccepting(false)
    focusHeadingAfterAcceptRef.current = true
    setRetryTick((tick) => tick + 1)
  }

  const handleAdviceCompleted = (advice: CompletedAdvicePayload) => {
    setAdviceStatusMessage('Advice sent')
    setFetchState((prev) => {
      if (!prev || !prev.consultation) return prev
      return {
        ...prev,
        consultation: {
          ...prev.consultation,
          status: 'Completed',
          diagnosis: advice.diagnosis,
          prescription: advice.prescription,
          doctorNotes: advice.doctorNotes,
          followUp: advice.followUp,
          completedAt: advice.completedAt,
        },
      }
    })
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Link
          to="/queue"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">←</span>
          <span>Queue</span>
        </Link>

        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-sm text-muted shadow-xs"
        >
          Loading referral…
        </div>
      </div>
    )
  }

  if (isForbidden) {
    return (
      <div className="space-y-6">
        <Link
          to="/queue"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">←</span>
          <span>Queue</span>
        </Link>

        {acceptError && (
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
            <span>{acceptError}</span>
          </div>
        )}

        <section className="mx-auto max-w-xl rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h1 className="font-serif text-2xl text-ink">
            This case is being handled by another specialist.
          </h1>
          <div className="mt-5">
            <Link
              to="/queue"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Back to queue
            </Link>
          </div>
        </section>
      </div>
    )
  }

  if (isNotFound) {
    return (
      <div className="space-y-6">
        <Link
          to="/queue"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">←</span>
          <span>Queue</span>
        </Link>

        <section className="mx-auto max-w-xl rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h1 className="font-serif text-2xl text-ink">
            We can&apos;t find this case.
          </h1>
          <div className="mt-5">
            <Link
              to="/queue"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Back to queue
            </Link>
          </div>
        </section>
      </div>
    )
  }

  if (errorMessage || !caseData) {
    return (
      <div className="space-y-6">
        <Link
          to="/queue"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">←</span>
          <span>Queue</span>
        </Link>

        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-start gap-4 rounded-2xl border border-apricot bg-sand/70 p-6 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{errorMessage || "We couldn't load this case."}</span>
          <button
            type="button"
            onClick={() => setRetryTick((tick) => tick + 1)}
            className="shrink-0 rounded-full border border-ink/25 bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  const isWaiting = caseData.status === 'Waiting'
  const redFlagIds = caseData.redFlags ?? []
  const recordedVitals = VITAL_FIELDS.filter(
    (field) =>
      caseData.vitals?.[field.key] !== undefined &&
      caseData.vitals[field.key] !== null
  )
  const sentTime = formatIndianDateTime(caseData.createdAt)
  const acceptedTime = formatIndianDateTime(
    caseData.startedAt ?? caseData.assignedAt
  )
  const completedTime = formatIndianDateTime(caseData.completedAt)

  const headingTitle = isWaiting
    ? caseData.patient?.age !== undefined && caseData.patient?.gender
      ? `${caseData.patient.age} years, ${caseData.patient.gender}`
      : 'Waiting referral'
    : caseData.patient?.name || 'Referral review'

  return (
    <div className="space-y-6">
      <Link
        to="/queue"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">←</span>
        <span>Queue</span>
      </Link>

      {/* Top case summary heading and accept button when waiting */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="font-serif text-3xl text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-4xl"
            >
              {headingTitle}
            </h1>
            <UrgencyBadge priority={caseData.priority} />
          </div>

          <p className="text-sm font-medium text-muted">
            {getCaseStatusLabel(caseData.status)}
          </p>

          {!isWaiting &&
            caseData.patient?.age !== undefined &&
            caseData.patient?.gender && (
              <p className="text-sm text-muted">
                {caseData.patient.age} years, {caseData.patient.gender}
              </p>
            )}
        </div>

        {isWaiting && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleAcceptCase}
              disabled={isAccepting}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isAccepting ? 'Accepting…' : 'Accept this case'}
            </button>
          </div>
        )}

        {caseData.status === 'Accepted' && !showReleaseForm && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setReleaseReason('')
                setReleaseError('')
                setShowReleaseForm(true)
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-ink/25 bg-cream px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
            >
              Release back to queue
            </button>
          </div>
        )}
      </div>

      {caseData.status === 'Accepted' && showReleaseForm && (
        <form
          onSubmit={async (event: FormEvent) => {
            event.preventDefault()
            if (isReleasing) return
            if (!releaseReason) {
              setReleaseError('Choose a reason for releasing this referral.')
              return
            }

            setIsReleasing(true)
            setReleaseError('')

            const result = await releaseCase(caseData.id, releaseReason)

            if (!result.ok) {
              if (result.unauthorized) {
                await signOut()
                return
              }
              setReleaseError(result.message)
              setIsReleasing(false)
              return
            }

            navigate('/queue')
          }}
          className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <fieldset className="space-y-3">
            <legend className="text-base font-semibold text-ink">
              Why are you releasing this referral?
            </legend>
            <div className="space-y-2">
              {RELEASE_REASON_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-line bg-cream/60 px-4 py-2.5 text-sm text-ink transition hover:bg-sand/50"
                >
                  <input
                    type="radio"
                    name="releaseReason"
                    value={option.value}
                    checked={releaseReason === option.value}
                    onChange={() => {
                      setReleaseReason(option.value)
                      setReleaseError('')
                    }}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {releaseError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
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
              <span>{releaseError}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={isReleasing}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isReleasing ? 'Returning…' : 'Confirm release'}
            </button>
            <button
              type="button"
              disabled={isReleasing}
              onClick={() => {
                setShowReleaseForm(false)
                setReleaseReason('')
                setReleaseError('')
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-cream px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isWaiting && (
        <p className="rounded-xl border border-line bg-sand/50 px-4 py-3 text-sm text-ink">
          Patient name and contact details appear after you accept.
        </p>
      )}

      {acceptError && (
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
          <span>{acceptError}</span>
        </div>
      )}

      {adviceStatusMessage && (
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
          <span>{adviceStatusMessage}</span>
        </div>
      )}

      {/* Full patient details are shown only after accepting the case */}
      {!isWaiting && caseData.patient && (
        <section
          aria-labelledby="patient-details-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="patient-details-heading"
            className="text-base font-semibold text-ink"
          >
            Patient
          </h2>
          <dl className="mt-3 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-muted">Name</dt>
              <dd className="mt-0.5 break-words text-ink">
                {caseData.patient.name || 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Age and sex</dt>
              <dd className="mt-0.5 text-ink">
                {caseData.patient.age !== undefined && caseData.patient.gender
                  ? `${caseData.patient.age} years, ${caseData.patient.gender}`
                  : 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Blood group</dt>
              <dd className="mt-0.5 text-ink">
                {caseData.patient.bloodGroup || 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Phone</dt>
              <dd className="mt-0.5 text-ink">
                {caseData.patient.phone || 'Not recorded'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-muted">Address</dt>
              <dd className="mt-0.5 whitespace-pre-line break-words text-ink">
                {caseData.patient.address || 'Not recorded'}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* Clinical cards: Complaint, Red flags, Vitals, Referred from */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section
          aria-labelledby="complaint-heading"
          className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2 id="complaint-heading" className="text-base font-semibold text-ink">
            Complaint
          </h2>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
            {caseData.symptoms}
          </p>
        </section>

        <section
          aria-labelledby="red-flags-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2 id="red-flags-heading" className="text-base font-semibold text-ink">
            Red flags
          </h2>
          {redFlagIds.length === 0 ? (
            <p className="mt-3 text-sm text-muted">None ticked</p>
          ) : (
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink">
              {redFlagIds.map((flagId) => (
                <li key={flagId}>{RED_FLAG_LABELS[flagId] ?? flagId}</li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="vitals-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2 id="vitals-heading" className="text-base font-semibold text-ink">
            Vitals
          </h2>
          {recordedVitals.length === 0 ? (
            <p className="mt-3 text-sm text-muted">None recorded</p>
          ) : (
            <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {recordedVitals.map((field) => (
                <div key={field.key}>
                  <dt className="text-xs font-medium text-muted">
                    {field.label}
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {caseData.vitals?.[field.key]} {field.unit}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section
          aria-labelledby="referred-from-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="referred-from-heading"
            className="text-base font-semibold text-ink"
          >
            Referred from
          </h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-muted">Health centre</dt>
              <dd className="mt-0.5 break-words text-ink">
                {caseData.hospital || 'Not recorded'}
              </dd>
            </div>
            {sentTime && (
              <div>
                <dt className="text-xs font-medium text-muted">Sent</dt>
                <dd className="mt-0.5 text-ink">{sentTime}</dd>
              </div>
            )}
            {acceptedTime && (
              <div>
                <dt className="text-xs font-medium text-muted">Accepted</dt>
                <dd className="mt-0.5 text-ink">{acceptedTime}</dd>
              </div>
            )}
            {completedTime && (
              <div>
                <dt className="text-xs font-medium text-muted">Completed</dt>
                <dd className="mt-0.5 text-ink">{completedTime}</dd>
              </div>
            )}
            {!isWaiting && caseData.paramedic?.name && (
              <div>
                <dt className="text-xs font-medium text-muted">Health worker</dt>
                <dd className="mt-0.5 text-ink">
                  {caseData.paramedic.name}
                  {caseData.paramedic.phone
                    ? ` · ${caseData.paramedic.phone}`
                    : ''}
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      {/* Advice form while Accepted; read-only specialist advice once Completed */}
      {caseData.status === 'Accepted' && (
        <AdviceForm
          caseId={caseData.id}
          onCompleted={handleAdviceCompleted}
        />
      )}

      {caseData.status === 'Completed' && (
        <section
          aria-labelledby="completed-advice-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="completed-advice-heading"
            className="text-base font-semibold text-ink"
          >
            Specialist advice
          </h2>
          <div className="mt-4 space-y-4 text-sm">
            <div>
              <h3 className="text-xs font-medium text-muted">Diagnosis</h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-ink">
                {caseData.diagnosis || 'Not recorded'}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-medium text-muted">
                Advice and prescription
              </h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-ink">
                {caseData.prescription || 'Not recorded'}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-medium text-muted">
                Notes for the health worker
              </h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-ink">
                {caseData.doctorNotes || 'None'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Read-only Follow-up card on the specialist's own completed case */}
      {caseData.status === 'Completed' && caseData.followUp?.requested && (
        <section
          aria-labelledby="specialist-followup-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="specialist-followup-heading"
              className="text-base font-semibold text-ink"
            >
              Follow-up
            </h2>
            <span className="rounded-full border border-line bg-sand px-3 py-0.5 text-xs font-semibold text-ink">
              {caseData.followUp.status || 'Open'}
            </span>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-muted">Check back by</dt>
              <dd className="mt-0.5 text-ink">
                {formatDueDate(caseData.followUp.dueDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Instruction</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words text-ink">
                {caseData.followUp.instruction || 'No instruction given'}
              </dd>
            </div>
            {caseData.followUp.status === 'Done' &&
              caseData.followUp.outcome && (
                <div className="space-y-3 border-t border-line/70 pt-3">
                  <div>
                    <dt className="text-xs font-medium text-muted">Outcome</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {getFollowUpOutcomeLabel(
                        caseData.followUp.outcome.result
                      )}
                    </dd>
                  </div>
                  {caseData.followUp.outcome.note && (
                    <div>
                      <dt className="text-xs font-medium text-muted">Note</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap break-words text-ink">
                        {caseData.followUp.outcome.note}
                      </dd>
                    </div>
                  )}
                  {formatIndianDateTime(
                    caseData.followUp.outcome.recordedAt ?? undefined
                  ) && (
                    <div>
                      <dt className="text-xs font-medium text-muted">
                        Recorded
                      </dt>
                      <dd className="mt-0.5 text-ink">
                        {formatIndianDateTime(
                          caseData.followUp.outcome.recordedAt ?? undefined
                        )}
                      </dd>
                    </div>
                  )}
                </div>
              )}
          </dl>
        </section>
      )}
    </div>
  )
}
