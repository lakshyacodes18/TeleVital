import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { PatientForm } from '../components/app/PatientForm.tsx'
import {
  getPatient,
  type ConsentBasis,
  type Patient,
} from '../data/patients.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

const CONSENT_BASIS_LABELS: Record<ConsentBasis, string> = {
  patient: 'Patient',
  family: 'Family member or representative',
  emergency: 'Emergency (patient unable to consent now)',
}

function formatIndianDate(isoDate?: string): string | null {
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
  id: string
  tick: number
  patient: Patient | null
  notFound: boolean
  error: string
}

export default function PatientProfilePage() {
  // Never expose a patient's name in browser history or tab titles
  usePageTitle('Patient · TeleVital')
  const { id } = useParams()
  const { signOut } = useAuth()

  const patientId = id?.trim() ?? ''
  const [retryTick, setRetryTick] = useState(0)
  // Track id & retryTick alongside the server response so loading derives without synchronous setState
  const [fetchState, setFetchState] = useState<FetchState | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    if (!patientId) return

    let isCancelled = false

    getPatient(patientId).then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }

        setFetchState({
          id: patientId,
          tick: retryTick,
          patient: null,
          notFound: Boolean(result.notFound),
          error: result.message,
        })
        return
      }

      setFetchState({
        id: patientId,
        tick: retryTick,
        patient: result.patient,
        notFound: false,
        error: '',
      })
    })

    return () => {
      isCancelled = true
    }
  }, [patientId, retryTick, signOut])

  const isLoading =
    Boolean(patientId) &&
    (fetchState === null ||
      fetchState.id !== patientId ||
      fetchState.tick !== retryTick)

  const patient = !isLoading ? (fetchState?.patient ?? null) : null
  const notFound = !patientId || (!isLoading && Boolean(fetchState?.notFound))
  const errorMessage = !isLoading && !notFound ? (fetchState?.error ?? '') : ''

  const handleSaved = (updatedPatient: Patient) => {
    setFetchState({
      id: patientId,
      tick: retryTick,
      patient: updatedPatient,
      notFound: false,
      error: '',
    })
    setIsEditing(false)
    setStatusMessage('Details updated')
  }

  const backLink = (
    <Link
      to="/patients"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span aria-hidden="true">←</span>
      <span>Patients</span>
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
          <p className="text-base text-ink">Loading patient details…</p>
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
            We can't find this patient.
          </h1>
          <div className="mt-6">
            <Link
              to="/patients"
              className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Back to patients
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (errorMessage || !patient) {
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
            <span>{errorMessage || "Can't reach the server. Check your connection and try again."}</span>
          </div>

          <button
            type="button"
            onClick={() => setRetryTick((prev) => prev + 1)}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (isEditing) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          {backLink}
          <h1 className="mt-2 font-serif text-3xl font-normal text-ink sm:text-4xl">
            Edit {patient.name}
          </h1>
        </div>

        <PatientForm
          initialValues={patient}
          submitLabel="Save changes"
          onCancel={() => setIsEditing(false)}
          onReload={() => {
            setIsEditing(false)
            setStatusMessage('')
            setRetryTick((prev) => prev + 1)
          }}
          onSaved={handleSaved}
        />
      </div>
    )
  }

  const formattedConsentDate = formatIndianDate(patient.consentRecordedAt)

  return (
    <div className="space-y-6">
      {backLink}

      {/* Patient name, age/sex subtitle, and action buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
            {patient.name}
          </h1>
          <p className="mt-1 text-base text-muted">
            {patient.age} years, {patient.gender}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => {
              setStatusMessage('')
              setIsEditing(true)
            }}
            className="inline-flex items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Edit details
          </button>

          {patient.consentGiven === true ? (
            <Link
              to={`/referrals/new?patient=${patient._id}`}
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Start a referral
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex cursor-not-allowed items-center justify-center rounded-full border border-line bg-sand/70 px-5 py-2.5 text-sm font-semibold text-muted"
            >
              Consent must be recorded first
            </button>
          )}
        </div>
      </div>

      {/* Update confirmation message */}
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

      {/* Four detail cards showing only data returned by the server */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Contact card */}
        <section
          aria-labelledby="contact-card-heading"
          className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="contact-card-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Contact
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">Mobile number</dt>
              <dd className="mt-0.5 font-medium text-ink">{patient.phone}</dd>
            </div>
            <div>
              <dt className="text-muted">Address</dt>
              <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-ink">
                {patient.address?.trim() || 'Not recorded'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Health details card */}
        <section
          aria-labelledby="health-card-heading"
          className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="health-card-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Health details
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">Blood group</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {patient.bloodGroup?.trim() || 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Medical history</dt>
              <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-ink">
                {patient.medicalHistory?.trim() || 'Not recorded'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Identifiers card */}
        <section
          aria-labelledby="identifiers-card-heading"
          className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="identifiers-card-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Identifiers
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">ABHA number</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {patient.abhaNumber?.trim() || 'No ABHA number recorded'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Consent card */}
        <section
          aria-labelledby="consent-card-heading"
          className="min-w-0 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
        >
          <h2
            id="consent-card-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Consent
          </h2>
          {patient.consentGiven && patient.consentBasis ? (
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-muted">Consent given by</dt>
                <dd className="mt-0.5 break-words font-medium text-ink">
                  {CONSENT_BASIS_LABELS[patient.consentBasis]}
                </dd>
              </div>
              {formattedConsentDate && (
                <p className="text-muted">Recorded on {formattedConsentDate}</p>
              )}
            </dl>
          ) : (
            <p className="mt-4 text-sm text-muted">
              No consent record for this patient
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
