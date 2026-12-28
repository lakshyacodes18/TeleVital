import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.tsx'
import { useUnsavedWarning } from '../../hooks/useUnsavedWarning.ts'
import { getPatient, type Patient } from '../../data/patients.ts'
import {
  VITAL_FIELDS,
  type ReferralPriority,
  type VitalKey,
} from '../../data/referralOptions.ts'
import { createReferral, type ReferralVitals } from '../../data/referrals.ts'
import {
  AlertIcon,
  PatientSummaryCard,
  StepPatient,
  StepReview,
  StepSymptoms,
  StepUrgency,
  StepVitals,
} from './ReferralSteps.tsx'
import { UrgencyBadge } from './UrgencyBadge.tsx'

const STEP_NAMES = [
  'Patient',
  "What's happening",
  'Vitals',
  'Urgency',
  'Review and send',
] as const

const EMPTY_VITALS: Record<VitalKey, string> = {
  systolic: '',
  diastolic: '',
  heartRate: '',
  oxygenLevel: '',
  temperature: '',
  respiratoryRate: '',
  weight: '',
}

type PatientLookupState = {
  id: string
  tick: number
  patient: Patient | null
  notFound: boolean
  error: string
}

type SentSummary = {
  id: string
  patientName: string
  priority: ReferralPriority
  sentAt: string
}

function formatSentTime(isoDate?: string): string {
  const date = isoDate ? new Date(isoDate) : new Date()
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(safeDate)
}

export function ReferralForm({
  initialPatientId,
}: {
  initialPatientId: string
}) {
  const { signOut } = useAuth()

  const [step, setStep] = useState(1)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const shouldFocusHeading = useRef(false)

  // Step 1 state
  const [chosenPatientId, setChosenPatientId] = useState(initialPatientId)
  const [patientRetryTick, setPatientRetryTick] = useState(0)
  const [patientLookup, setPatientLookup] = useState<PatientLookupState | null>(
    null
  )
  const [step1Error, setStep1Error] = useState('')

  // Step 2 state
  const [symptoms, setSymptoms] = useState('')
  const [redFlags, setRedFlags] = useState<string[]>([])
  const [symptomsError, setSymptomsError] = useState('')

  // Step 3 state (kept as raw strings so typing feels natural; converted to numbers on submit)
  const [vitalInputs, setVitalInputs] =
    useState<Record<VitalKey, string>>(EMPTY_VITALS)
  const [vitalErrors, setVitalErrors] = useState<
    Partial<Record<VitalKey, string>>
  >({})
  const [vitalPairError, setVitalPairError] = useState('')

  // Step 4 state (no default urgency — nurse must choose)
  const [priority, setPriority] = useState<ReferralPriority | ''>('')
  const [urgencyError, setUrgencyError] = useState('')

  // Submission & Sent state
  const [isSending, setIsSending] = useState(false)
  const [serverError, setServerError] = useState('')
  const [sentSummary, setSentSummary] = useState<SentSummary | null>(null)

  const hasVitalInput = Object.values(vitalInputs).some((v) => v !== '')
  const isDirty =
    !sentSummary &&
    (chosenPatientId !== initialPatientId ||
      symptoms !== '' ||
      redFlags.length > 0 ||
      hasVitalInput ||
      priority !== '')

  useUnsavedWarning(isDirty)

  const activePatientId = chosenPatientId.trim()

  useEffect(() => {
    if (!activePatientId) return

    let isCancelled = false

    getPatient(activePatientId).then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setPatientLookup({
          id: activePatientId,
          tick: patientRetryTick,
          patient: null,
          notFound: Boolean(result.notFound),
          error: result.message,
        })
        return
      }

      setPatientLookup({
        id: activePatientId,
        tick: patientRetryTick,
        patient: result.patient,
        notFound: false,
        error: '',
      })
    })

    return () => {
      isCancelled = true
    }
  }, [activePatientId, patientRetryTick, signOut])

  useEffect(() => {
    if (shouldFocusHeading.current) {
      headingRef.current?.focus()
      shouldFocusHeading.current = false
    }
  }, [step])

  const isFetchingPatient =
    Boolean(activePatientId) &&
    (patientLookup === null ||
      patientLookup.id !== activePatientId ||
      patientLookup.tick !== patientRetryTick)

  const selectedPatient = !isFetchingPatient
    ? (patientLookup?.patient ?? null)
    : null
  const patientNotFound =
    Boolean(activePatientId) &&
    !isFetchingPatient &&
    Boolean(patientLookup?.notFound)
  const patientLoadError =
    Boolean(activePatientId) && !isFetchingPatient && !patientNotFound
      ? (patientLookup?.error ?? '')
      : ''

  const goToStep = (nextStep: number) => {
    shouldFocusHeading.current = true
    setStep(nextStep)
    setServerError('')
  }

  const validateCurrentStep = (): boolean => {
    if (step === 1) {
      if (isFetchingPatient) {
        setStep1Error('Wait a moment while patient details load.')
        return false
      }
      if (!selectedPatient) {
        setStep1Error('Choose a patient to continue.')
        return false
      }
      if (selectedPatient.consentGiven !== true) {
        setStep1Error(
          'Consent must be recorded for this patient before continuing.'
        )
        return false
      }
      setStep1Error('')
      return true
    }

    if (step === 2) {
      const trimmed = symptoms.trim()
      if (trimmed.length < 1) {
        setSymptomsError('Describe the patient’s main complaint.')
        return false
      }
      if (trimmed.length > 2000) {
        setSymptomsError('Main complaint must be 2000 characters or fewer.')
        return false
      }
      setSymptomsError('')
      return true
    }

    if (step === 3) {
      const nextErrors: Partial<Record<VitalKey, string>> = {}
      const parsed: Partial<Record<VitalKey, number>> = {}

      for (const field of VITAL_FIELDS) {
        const raw = vitalInputs[field.key].trim()
        if (!raw) continue

        const num = Number(raw)
        if (!Number.isFinite(num)) {
          nextErrors[field.key] = `${field.label} must be a number.`
          continue
        }
        if (num < field.min || num > field.max) {
          nextErrors[field.key] =
            `Enter a value from ${field.min} to ${field.max} ${field.unit}.`
          continue
        }
        parsed[field.key] = num
      }

      let nextPairError = ''
      if (
        parsed.systolic !== undefined &&
        parsed.diastolic !== undefined &&
        parsed.systolic <= parsed.diastolic
      ) {
        nextPairError =
          'Systolic blood pressure must be higher than diastolic blood pressure.'
      }

      setVitalErrors(nextErrors)
      setVitalPairError(nextPairError)
      return Object.keys(nextErrors).length === 0 && !nextPairError
    }

    if (step === 4) {
      if (!priority) {
        setUrgencyError('Choose an urgency level before continuing.')
        return false
      }
      setUrgencyError('')
      return true
    }

    return true
  }

  const handleContinue = () => {
    if (validateCurrentStep()) {
      goToStep(step + 1)
    }
  }

  const handleToggleRedFlag = (id: string) => {
    setRedFlags((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const buildVitalsPayload = (): ReferralVitals => {
    const vitals: ReferralVitals = {}
    for (const field of VITAL_FIELDS) {
      const raw = vitalInputs[field.key].trim()
      if (!raw) continue
      vitals[field.key] = Number(raw)
    }
    return vitals
  }

  const resetAll = () => {
    setStep(1)
    setChosenPatientId('')
    setPatientLookup(null)
    setStep1Error('')
    setSymptoms('')
    setRedFlags([])
    setSymptomsError('')
    setVitalInputs(EMPTY_VITALS)
    setVitalErrors({})
    setVitalPairError('')
    setPriority('')
    setUrgencyError('')
    setServerError('')
    setSentSummary(null)
  }

  const handleSendReferral = async () => {
    if (!selectedPatient || !priority || isSending) return

    setServerError('')
    setIsSending(true)
    const result = await createReferral({
      patient: selectedPatient._id,
      symptoms: symptoms.trim(),
      priority,
      redFlags,
      vitals: buildVitalsPayload(),
    })
    setIsSending(false)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setServerError(result.message)
      return
    }

    const summary: SentSummary = {
      id: result.referral._id,
      patientName: selectedPatient.name,
      priority: result.referral.priority,
      sentAt: formatSentTime(result.referral.createdAt),
    }

    // Clear all form inputs from React state once the referral has been accepted by the server
    setStep(1)
    setChosenPatientId('')
    setPatientLookup(null)
    setSymptoms('')
    setRedFlags([])
    setVitalInputs(EMPTY_VITALS)
    setPriority('')
    setSentSummary(summary)
  }

  // Step 6: Sent confirmation screen
  if (sentSummary) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <svg
            className="h-6 w-6"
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
        </div>

        <h2 className="mt-5 font-serif text-3xl font-normal text-ink">
          Referral sent
        </h2>
        <p className="mt-2 text-lg font-medium text-ink">
          {sentSummary.patientName}
        </p>

        <div className="mt-3 flex justify-center">
          <UrgencyBadge priority={sentSummary.priority} />
        </div>

        <p className="mt-3 text-sm text-muted">Sent {sentSummary.sentAt}</p>
        <p className="mt-1 text-base text-ink">Waiting for a specialist.</p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          <Link
            to={`/cases/${sentSummary.id}`}
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            View this case
          </Link>
          <Link
            to="/patients"
            className="inline-flex items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-3 text-base font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Back to patients
          </Link>
          <Link
            to="/referrals/new"
            onClick={resetAll}
            className="inline-flex items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-3 text-base font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Send another referral
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Progress indicator */}
      <div>
        <p className="text-sm font-medium text-muted">
          Step {step} of 5 ·{' '}
          <span className="text-ink">{STEP_NAMES[step - 1]}</span>
        </p>
        <div
          className="mt-2 grid grid-cols-5 gap-1.5"
          aria-hidden="true"
        >
          {STEP_NAMES.map((label, idx) => (
            <div
              key={label}
              className={`h-1.5 rounded-full ${
                idx + 1 <= step ? 'bg-primary' : 'bg-line'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Patient reminder stays visible on steps 2–5 */}
      {step > 1 && selectedPatient && (
        <PatientSummaryCard patient={selectedPatient} />
      )}

      {/* Main step card */}
      <div className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-8">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="font-serif text-2xl font-normal text-ink focus:outline-none sm:text-3xl"
        >
          {STEP_NAMES[step - 1]}
        </h2>

        <div className="mt-5">
          {step === 1 && (
            <StepPatient
              initialPatientId={initialPatientId}
              selectedPatient={selectedPatient}
              isFetchingPatient={isFetchingPatient}
              patientLoadError={patientLoadError}
              patientNotFound={patientNotFound}
              stepError={step1Error}
              onSelectPatientId={(id) => {
                setChosenPatientId(id)
                setStep1Error('')
              }}
              onRetryInitialPatient={() => setPatientRetryTick((t) => t + 1)}
            />
          )}

          {step === 2 && (
            <StepSymptoms
              symptoms={symptoms}
              redFlags={redFlags}
              symptomsError={symptomsError}
              onChangeSymptoms={(value) => {
                setSymptoms(value)
                if (symptomsError) setSymptomsError('')
              }}
              onToggleRedFlag={handleToggleRedFlag}
            />
          )}

          {step === 3 && (
            <StepVitals
              vitalInputs={vitalInputs}
              vitalErrors={vitalErrors}
              pairError={vitalPairError}
              onChangeVital={(key, value) => {
                setVitalInputs((prev) => ({ ...prev, [key]: value }))
                if (vitalErrors[key]) {
                  setVitalErrors((prev) => ({ ...prev, [key]: undefined }))
                }
                if (vitalPairError) setVitalPairError('')
              }}
            />
          )}

          {step === 4 && (
            <StepUrgency
              priority={priority}
              hasRedFlags={redFlags.length > 0}
              urgencyError={urgencyError}
              onSelectPriority={(val) => {
                setPriority(val)
                if (urgencyError) setUrgencyError('')
              }}
            />
          )}

          {step === 5 && selectedPatient && priority && (
            <StepReview
              patient={selectedPatient}
              symptoms={symptoms}
              redFlags={redFlags}
              vitalInputs={vitalInputs}
              priority={priority}
              onJumpToStep={goToStep}
            />
          )}
        </div>

        {/* Server error above Send referral */}
        {step === 5 && serverError && (
          <div
            role="alert"
            aria-live="polite"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Navigation controls */}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-line/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                disabled={isSending}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-3 text-base font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 sm:w-auto"
              >
                Back
              </button>
            )}
          </div>

          <div>
            {step < 5 ? (
              <button
                type="button"
                onClick={handleContinue}
                disabled={
                  step === 1 &&
                  Boolean(selectedPatient) &&
                  selectedPatient?.consentGiven !== true
                }
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-primary px-7 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSendReferral}
                disabled={isSending}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-primary px-7 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isSending ? 'Sending…' : 'Send referral'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
