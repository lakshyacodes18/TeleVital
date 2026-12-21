import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.tsx'
import {
  listPatients,
  searchPatients,
  type Patient,
} from '../../data/patients.ts'
import {
  RED_FLAG_OPTIONS,
  URGENCY_OPTIONS,
  VITAL_FIELDS,
  type ReferralPriority,
  type VitalKey,
} from '../../data/referralOptions.ts'

export function AlertIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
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
  )
}

// Always pairs status colour with an explicit icon and word so urgency is never colour-only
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

export function PatientSummaryCard({ patient }: { patient: Patient }) {
  return (
    <div className="rounded-xl border border-line bg-sand/70 p-4">
      <p className="text-xs font-semibold text-muted">Patient</p>
      <p className="mt-1 font-serif text-xl font-normal text-ink">
        {patient.name}
      </p>
      <p className="text-sm text-muted">
        {patient.age} years, {patient.gender}
      </p>
    </div>
  )
}

type SearchState = {
  query: string
  patients: Patient[]
  error: string
}

export function StepPatient({
  initialPatientId,
  selectedPatient,
  isFetchingPatient,
  patientLoadError,
  patientNotFound,
  stepError,
  onSelectPatientId,
  onRetryInitialPatient,
}: {
  initialPatientId: string
  selectedPatient: Patient | null
  isFetchingPatient: boolean
  patientLoadError: string
  patientNotFound: boolean
  stepError: string
  onSelectPatientId: (id: string) => void
  onRetryInitialPatient: () => void
}) {
  const { signOut } = useAuth()
  const [searchText, setSearchText] = useState('')
  const [searchTick, setSearchTick] = useState(0)
  const [searchState, setSearchState] = useState<SearchState | null>(null)

  const trimmedQuery = searchText.trim()

  useEffect(() => {
    if (initialPatientId) return

    let isCancelled = false
    const delay = trimmedQuery ? 300 : 0

    const timerId = window.setTimeout(async () => {
      const result = trimmedQuery
        ? await searchPatients(trimmedQuery)
        : await listPatients()

      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setSearchState({
          query: trimmedQuery,
          patients: [],
          error: result.message,
        })
        return
      }

      setSearchState({
        query: trimmedQuery,
        patients: result.patients,
        error: '',
      })
    }, delay)

    return () => {
      isCancelled = true
      window.clearTimeout(timerId)
    }
  }, [initialPatientId, trimmedQuery, searchTick, signOut])

  const isSearching =
    !initialPatientId &&
    (searchState === null || searchState.query !== trimmedQuery)
  const searchResults = !isSearching && searchState ? searchState.patients : []
  const searchError = !isSearching && searchState ? searchState.error : ''

  if (initialPatientId) {
    if (isFetchingPatient) {
      return (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-line bg-sand/40 p-5 text-center text-base text-ink"
        >
          Loading patient details…
        </div>
      )
    }

    if (patientNotFound) {
      return (
        <div
          role="alert"
          aria-live="polite"
          className="space-y-4 rounded-xl border border-apricot bg-sand/70 p-4 text-sm text-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
            <span>We can't find this patient.</span>
          </div>
          <Link
            to="/patients"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
          >
            Back to patients
          </Link>
        </div>
      )
    }

    if (patientLoadError) {
      return (
        <div
          role="alert"
          aria-live="polite"
          className="space-y-4 rounded-xl border border-apricot bg-sand/70 p-4 text-sm text-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
            <span>{patientLoadError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryInitialPatient}
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
          >
            Try again
          </button>
        </div>
      )
    }
  }

  return (
    <div className="space-y-5">
      {/* Search box shown when navigating directly without ?patient= */}
      {!initialPatientId && (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="referral-patient-search"
              className="block text-sm font-medium text-ink"
            >
              Search by name or phone
            </label>
            <input
              id="referral-patient-search"
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Type a name or mobile number"
              className="mt-1.5 w-full rounded-xl border border-line bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            />
            {trimmedQuery && (
              <p className="mt-1.5 text-xs text-muted">
                Showing up to 10 matches
              </p>
            )}
          </div>

          {isSearching && (
            <p role="status" aria-live="polite" className="text-sm text-muted">
              {trimmedQuery ? 'Searching patients…' : 'Loading patients…'}
            </p>
          )}

          {!isSearching && searchError && (
            <div
              role="alert"
              aria-live="polite"
              className="space-y-3 rounded-xl border border-apricot bg-sand/70 p-4 text-sm text-ink"
            >
              <div className="flex items-start gap-2.5">
                <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
                <span>{searchError}</span>
              </div>
              <button
                type="button"
                onClick={() => setSearchTick((t) => t + 1)}
                className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white"
              >
                Try again
              </button>
            </div>
          )}

          {!isSearching && !searchError && searchResults.length === 0 && (
            <div className="rounded-xl border border-line bg-cream/40 p-4 text-sm text-ink">
              <p>
                {trimmedQuery
                  ? 'No patient found. Check the spelling, or register a new patient.'
                  : 'No patients registered yet.'}
              </p>
              <Link
                to="/patients/new"
                className="mt-2 inline-block font-semibold text-primary hover:text-primary-dark"
              >
                Register a patient
              </Link>
            </div>
          )}

          {!isSearching && !searchError && searchResults.length > 0 && (
            <fieldset>
              <legend className="text-sm font-medium text-ink">
                Choose a patient
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-2.5">
                {searchResults.map((p) => {
                  const isChosen = selectedPatient?._id === p._id
                  return (
                    <label
                      key={p._id}
                      className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                        isChosen
                          ? 'border-primary bg-primary-soft/60'
                          : 'border-line bg-cream/30 hover:bg-sand/40'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="selectedPatient"
                          value={p._id}
                          checked={isChosen}
                          onChange={() => onSelectPatientId(p._id)}
                          className="h-4 w-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        />
                        <span>
                          <span className="block font-medium text-ink">
                            {p.name}
                          </span>
                          <span className="block text-xs text-muted">
                            {p.age} years, {p.gender} · {p.phone}
                          </span>
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )}
        </div>
      )}

      {!initialPatientId && isFetchingPatient && (
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Checking patient consent record…
        </p>
      )}

      {selectedPatient && !isFetchingPatient && (
        <div className="space-y-3">
          <PatientSummaryCard patient={selectedPatient} />

          {selectedPatient.consentGiven !== true && (
            <div
              role="alert"
              aria-live="polite"
              className="space-y-2 rounded-xl border border-apricot bg-sand/70 p-4 text-sm text-ink"
            >
              <div className="flex items-start gap-2.5 font-medium">
                <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
                <span>
                  This patient has no consent record. Consent must be recorded
                  before starting a referral.
                </span>
              </div>
              <Link
                to={`/patients/${selectedPatient._id}`}
                className="inline-block font-semibold text-primary hover:text-primary-dark"
              >
                View patient profile
              </Link>
            </div>
          )}
        </div>
      )}

      {stepError && (
        <p
          role="alert"
          aria-live="polite"
          className="flex items-center gap-1.5 text-sm font-medium text-ink"
        >
          <AlertIcon className="h-4 w-4 text-primary-dark" />
          <span>{stepError}</span>
        </p>
      )}
    </div>
  )
}

export function StepSymptoms({
  symptoms,
  redFlags,
  symptomsError,
  onChangeSymptoms,
  onToggleRedFlag,
}: {
  symptoms: string
  redFlags: string[]
  symptomsError: string
  onChangeSymptoms: (value: string) => void
  onToggleRedFlag: (id: string) => void
}) {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="referral-symptoms"
            className="block text-sm font-medium text-ink"
          >
            Main complaint
          </label>
          <span className="text-xs text-muted">{symptoms.length} / 2000</span>
        </div>
        <textarea
          id="referral-symptoms"
          rows={4}
          maxLength={2000}
          value={symptoms}
          onChange={(e) => onChangeSymptoms(e.target.value)}
          aria-invalid={Boolean(symptomsError)}
          aria-describedby={
            symptomsError ? 'referral-symptoms-error' : undefined
          }
          placeholder="Describe what the patient is experiencing and since when"
          className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            symptomsError ? 'border-ink' : 'border-line'
          }`}
        />
        {symptomsError && (
          <p
            id="referral-symptoms-error"
            role="alert"
            aria-live="polite"
            className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{symptomsError}</span>
          </p>
        )}
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-ink">
          Red flags (optional)
        </legend>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {RED_FLAG_OPTIONS.map((flag) => {
            const checked = redFlags.includes(flag.id)
            return (
              <label
                key={flag.id}
                className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                  checked
                    ? 'border-primary bg-primary-soft/60 text-ink font-medium'
                    : 'border-line bg-cream/30 text-ink hover:bg-sand/40'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleRedFlag(flag.id)}
                  className="h-4 w-4 shrink-0 rounded border-control accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                <span>{flag.label}</span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}

export function StepVitals({
  vitalInputs,
  vitalErrors,
  pairError,
  onChangeVital,
}: {
  vitalInputs: Record<VitalKey, string>
  vitalErrors: Partial<Record<VitalKey, string>>
  pairError: string
  onChangeVital: (key: VitalKey, value: string) => void
}) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        All vitals are optional. Leave blank if you do not have the equipment to
        measure one.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {VITAL_FIELDS.map((field) => {
          const error = vitalErrors[field.key]
          const errorId = `vital-${field.key}-error`
          const hintId = `vital-${field.key}-hint`

          return (
            <div key={field.key}>
              <label
                htmlFor={`vital-${field.key}`}
                className="block text-sm font-medium text-ink"
              >
                {field.label} ({field.unit})
              </label>
              <p id={hintId} className="mt-0.5 text-xs text-muted">
                Optional · {field.min} to {field.max}
              </p>
              <input
                id={`vital-${field.key}`}
                type="number"
                inputMode="decimal"
                min={field.min}
                max={field.max}
                step={field.step}
                value={vitalInputs[field.key]}
                onChange={(e) => onChangeVital(field.key, e.target.value)}
                placeholder={field.placeholder}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${hintId} ${errorId}` : hintId}
                className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  error ? 'border-ink' : 'border-line'
                }`}
              />
              {error && (
                <p
                  id={errorId}
                  role="alert"
                  aria-live="polite"
                  className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
                >
                  <AlertIcon className="h-4 w-4 text-primary-dark" />
                  <span>{error}</span>
                </p>
              )}
            </div>
          )
        })}
      </div>

      {pairError && (
        <p
          role="alert"
          aria-live="polite"
          className="flex items-center gap-1.5 text-sm font-medium text-ink"
        >
          <AlertIcon className="h-4 w-4 text-primary-dark" />
          <span>{pairError}</span>
        </p>
      )}
    </div>
  )
}

export function StepUrgency({
  priority,
  hasRedFlags,
  urgencyError,
  onSelectPriority,
}: {
  priority: ReferralPriority | ''
  hasRedFlags: boolean
  urgencyError: string
  onSelectPriority: (value: ReferralPriority) => void
}) {
  return (
    <div className="space-y-5">
      {hasRedFlags && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm font-medium text-ink"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
          <span>Red flags selected. Consider Critical. You decide.</span>
        </div>
      )}

      <fieldset
        aria-invalid={Boolean(urgencyError)}
        aria-describedby={urgencyError ? 'referral-urgency-error' : undefined}
      >
        <legend className="text-sm font-medium text-ink">
          Choose an urgency level
        </legend>

        <div className="mt-3 space-y-3">
          {URGENCY_OPTIONS.map((option) => {
            const isSelected = priority === option.id
            const selectedStyle =
              option.id === 'Critical'
                ? 'border-critical bg-critical/10'
                : option.id === 'Urgent'
                  ? 'border-urgent bg-urgent/15'
                  : 'border-control bg-sand'

            return (
              <label
                key={option.id}
                className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                  isSelected
                    ? selectedStyle
                    : 'border-line bg-cream/30 hover:bg-sand/40'
                }`}
              >
                <input
                  type="radio"
                  name="priority"
                  value={option.id}
                  checked={isSelected}
                  onChange={() => onSelectPriority(option.id)}
                  className="mt-1.5 h-4 w-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                <span className="space-y-1.5">
                  <span className="block">
                    <UrgencyBadge priority={option.id} />
                  </span>
                  <span className="block text-sm text-muted">
                    {option.description}
                  </span>
                </span>
              </label>
            )
          })}
        </div>

        {urgencyError && (
          <p
            id="referral-urgency-error"
            role="alert"
            aria-live="polite"
            className="mt-3 flex items-center gap-1.5 text-sm font-medium text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{urgencyError}</span>
          </p>
        )}
      </fieldset>
    </div>
  )
}

export function StepReview({
  patient,
  symptoms,
  redFlags,
  vitalInputs,
  priority,
  onJumpToStep,
}: {
  patient: Patient
  symptoms: string
  redFlags: string[]
  vitalInputs: Record<VitalKey, string>
  priority: ReferralPriority
  onJumpToStep: (step: number) => void
}) {
  const redFlagLabels = RED_FLAG_OPTIONS.filter((f) =>
    redFlags.includes(f.id)
  ).map((f) => f.label)

  const enteredVitals = VITAL_FIELDS.filter(
    (field) => vitalInputs[field.key].trim() !== ''
  )

  return (
    <div className="space-y-4">
      {/* Patient summary */}
      <div className="rounded-xl border border-line bg-cream/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Patient</h3>
          <button
            type="button"
            onClick={() => onJumpToStep(1)}
            className="text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Edit
          </button>
        </div>
        <p className="mt-1 font-medium text-ink">
          {patient.name} ({patient.age} years, {patient.gender})
        </p>
      </div>

      {/* What's happening */}
      <div className="rounded-xl border border-line bg-cream/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">What's happening</h3>
          <button
            type="button"
            onClick={() => onJumpToStep(2)}
            className="text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Edit
          </button>
        </div>
        <p className="mt-1.5 whitespace-pre-line text-sm text-ink">
          {symptoms.trim()}
        </p>
        <p className="mt-3 text-xs font-medium text-muted">
          Red flags:{' '}
          <span className="text-ink">
            {redFlagLabels.length > 0 ? redFlagLabels.join(', ') : 'None'}
          </span>
        </p>
      </div>

      {/* Vitals */}
      <div className="rounded-xl border border-line bg-cream/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Vitals</h3>
          <button
            type="button"
            onClick={() => onJumpToStep(3)}
            className="text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Edit
          </button>
        </div>
        {enteredVitals.length === 0 ? (
          <p className="mt-1.5 text-sm text-muted">None recorded</p>
        ) : (
          <dl className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {enteredVitals.map((field) => (
              <div key={field.key} className="flex justify-between gap-2">
                <dt className="text-muted">{field.label}</dt>
                <dd className="font-medium text-ink">
                  {vitalInputs[field.key].trim()} {field.unit}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/* Urgency */}
      <div className="rounded-xl border border-line bg-cream/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Urgency</h3>
          <button
            type="button"
            onClick={() => onJumpToStep(4)}
            className="text-sm font-medium text-primary hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Edit
          </button>
        </div>
        <div className="mt-2">
          <UrgencyBadge priority={priority} />
        </div>
      </div>
    </div>
  )
}
