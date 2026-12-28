import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext.tsx'
import { useUnsavedWarning } from '../../hooks/useUnsavedWarning.ts'
import type { ReferralFollowUp } from '../../data/referrals.ts'
import {
  completeCase,
  type SpecialistAdviceInput,
} from '../../data/specialist.ts'
import {
  addDaysLocal,
  formatDueDate,
  isValidYmd,
  todayLocal,
} from '../../lib/dates.ts'

function AlertIcon({ className = 'h-4 w-4' }: { className?: string }) {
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

type AdviceFieldErrors = {
  diagnosis?: string
  prescription?: string
  doctorNotes?: string
  followUpDueDate?: string
  followUpInstruction?: string
}

export type CompletedAdvicePayload = {
  diagnosis: string
  prescription: string
  doctorNotes: string
  followUp?: ReferralFollowUp
  completedAt: string
}

type AdviceFormProps = {
  caseId: string
  onCompleted: (advice: CompletedAdvicePayload) => void
}

function validateAdviceFields(input: SpecialistAdviceInput): AdviceFieldErrors {
  const errors: AdviceFieldErrors = {}
  const trimmedDiagnosis = input.diagnosis.trim()
  const trimmedPrescription = input.prescription.trim()

  if (!trimmedDiagnosis) {
    errors.diagnosis = 'Diagnosis is required.'
  } else if (trimmedDiagnosis.length > 1000) {
    errors.diagnosis = 'Diagnosis must be 1000 characters or fewer.'
  }

  if (!trimmedPrescription) {
    errors.prescription = 'Advice and prescription are required.'
  } else if (trimmedPrescription.length > 3000) {
    errors.prescription = 'Advice and prescription must be 3000 characters or fewer.'
  }

  if (input.doctorNotes.length > 2000) {
    errors.doctorNotes = 'Notes for the health worker must be 2000 characters or fewer.'
  }

  if (input.followUp) {
    const dueDate = input.followUp.dueDate.trim()
    const minDate = todayLocal()
    const maxDate = addDaysLocal(90)

    if (!dueDate) {
      errors.followUpDueDate = 'Choose a check-back date.'
    } else if (!isValidYmd(dueDate)) {
      errors.followUpDueDate = 'Enter a valid calendar date.'
    } else if (dueDate < minDate) {
      errors.followUpDueDate = 'Check-back date cannot be before today.'
    } else if (dueDate > maxDate) {
      errors.followUpDueDate = 'Check-back date cannot be more than 90 days ahead.'
    }

    if (input.followUp.instruction.trim().length > 500) {
      errors.followUpInstruction =
        'Follow-up instruction must be 500 characters or fewer.'
    }
  }

  return errors
}

export function AdviceForm({ caseId, onCompleted }: AdviceFormProps) {
  const { signOut } = useAuth()

  const [diagnosis, setDiagnosis] = useState('')
  const [prescription, setPrescription] = useState('')
  const [doctorNotes, setDoctorNotes] = useState('')
  const [askFollowUp, setAskFollowUp] = useState(false)
  const [followUpDueDate, setFollowUpDueDate] = useState('')
  const [followUpInstruction, setFollowUpInstruction] = useState('')

  const [errors, setErrors] = useState<AdviceFieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)
  const [isSending, setIsSending] = useState(false)

  const isDirty =
    diagnosis !== '' ||
    prescription !== '' ||
    doctorNotes !== '' ||
    askFollowUp ||
    followUpDueDate !== '' ||
    followUpInstruction !== ''

  useUnsavedWarning(isDirty)

  const minFollowUpDate = todayLocal()
  const maxFollowUpDate = addDaysLocal(90)

  const confirmRegionRef = useRef<HTMLDivElement>(null)

  // Move keyboard focus into the inline confirmation box when it appears
  useEffect(() => {
    if (showConfirm) {
      confirmRegionRef.current?.focus()
    }
  }, [showConfirm])

  const handleOpenConfirm = (event: FormEvent) => {
    event.preventDefault()
    if (isSending || showConfirm) return
    setServerError('')

    const nextErrors = validateAdviceFields({
      diagnosis,
      prescription,
      doctorNotes,
      ...(askFollowUp
        ? {
            followUp: {
              dueDate: followUpDueDate,
              instruction: followUpInstruction,
            },
          }
        : {}),
    })

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setShowConfirm(true)
  }

  const handleConfirmSend = async () => {
    if (isSending) return
    setServerError('')
    setIsSending(true)

    const result = await completeCase(caseId, {
      diagnosis: diagnosis.trim(),
      prescription: prescription.trim(),
      doctorNotes: doctorNotes.trim(),
      ...(askFollowUp
        ? {
            followUp: {
              dueDate: followUpDueDate.trim(),
              instruction: followUpInstruction.trim(),
            },
          }
        : {}),
    })

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setIsSending(false)
      setServerError(result.message)
      return
    }

    setIsSending(false)
    onCompleted({
      diagnosis: result.diagnosis,
      prescription: result.prescription,
      doctorNotes: result.doctorNotes,
      followUp: result.followUp,
      completedAt: result.completedAt,
    })
  }

  return (
    <section
      aria-labelledby="advice-form-heading"
      className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
    >
      <h2 id="advice-form-heading" className="text-lg font-semibold text-ink">
        Write specialist advice
      </h2>
      <p className="mt-1 text-sm text-muted">
        Send your diagnosis and care instructions back to the referring health
        centre.
      </p>

      <form onSubmit={handleOpenConfirm} noValidate className="mt-5 space-y-5">
        <div>
          <label
            htmlFor="advice-diagnosis"
            className="block text-sm font-medium text-ink"
          >
            Diagnosis <span className="text-primary-dark">(required)</span>
          </label>
          <input
            id="advice-diagnosis"
            type="text"
            value={diagnosis}
            onChange={(event) => {
              setDiagnosis(event.target.value)
              if (errors.diagnosis) {
                setErrors((prev) => ({ ...prev, diagnosis: undefined }))
              }
            }}
            aria-invalid={Boolean(errors.diagnosis)}
            aria-describedby={
              errors.diagnosis
                ? 'advice-diagnosis-count advice-diagnosis-error'
                : 'advice-diagnosis-count'
            }
            disabled={isSending}
            className="mt-1.5 w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            placeholder="Working diagnosis or clinical impression"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span id="advice-diagnosis-count">
              {diagnosis.length} / 1000 characters
            </span>
          </div>
          {errors.diagnosis && (
            <p
              id="advice-diagnosis-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{errors.diagnosis}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="advice-prescription"
            className="block text-sm font-medium text-ink"
          >
            Advice and prescription{' '}
            <span className="text-primary-dark">(required)</span>
          </label>
          <textarea
            id="advice-prescription"
            rows={5}
            value={prescription}
            onChange={(event) => {
              setPrescription(event.target.value)
              if (errors.prescription) {
                setErrors((prev) => ({ ...prev, prescription: undefined }))
              }
            }}
            aria-invalid={Boolean(errors.prescription)}
            aria-describedby={
              errors.prescription
                ? 'advice-prescription-count advice-prescription-error'
                : 'advice-prescription-count'
            }
            disabled={isSending}
            className="mt-1.5 w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            placeholder="Clear steps for treatment, medicines, or transfer"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span id="advice-prescription-count">
              {prescription.length} / 3000 characters
            </span>
          </div>
          {errors.prescription && (
            <p
              id="advice-prescription-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{errors.prescription}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="advice-notes"
            className="block text-sm font-medium text-ink"
          >
            Notes for the health worker{' '}
            <span className="text-muted">(optional)</span>
          </label>
          <textarea
            id="advice-notes"
            rows={3}
            value={doctorNotes}
            onChange={(event) => {
              setDoctorNotes(event.target.value)
              if (errors.doctorNotes) {
                setErrors((prev) => ({ ...prev, doctorNotes: undefined }))
              }
            }}
            aria-invalid={Boolean(errors.doctorNotes)}
            aria-describedby={
              errors.doctorNotes
                ? 'advice-notes-count advice-notes-error'
                : 'advice-notes-count'
            }
            disabled={isSending}
            className="mt-1.5 w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            placeholder="Warning signs to watch for or when to re-refer"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span id="advice-notes-count">
              {doctorNotes.length} / 2000 characters
            </span>
          </div>
          {errors.doctorNotes && (
            <p
              id="advice-notes-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{errors.doctorNotes}</span>
            </p>
          )}
        </div>

        {/* Optional follow-up request sent only when checked */}
        <div className="space-y-4 rounded-2xl border border-line bg-cream/50 p-4 sm:p-5">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={askFollowUp}
              onChange={(event) => {
                const checked = event.target.checked
                setAskFollowUp(checked)
                if (!checked) {
                  setErrors((prev) => ({
                    ...prev,
                    followUpDueDate: undefined,
                    followUpInstruction: undefined,
                  }))
                }
              }}
              disabled={isSending}
              className="h-4 w-4 rounded border-line accent-primary"
            />
            <span>Ask the health worker to check back</span>
          </label>

          {askFollowUp && (
            <div className="space-y-4 border-t border-line/70 pt-4">
              <div>
                <label
                  htmlFor="advice-followup-date"
                  className="block text-sm font-medium text-ink"
                >
                  Check back by{' '}
                  <span className="text-primary-dark">(required)</span>
                </label>
                <input
                  id="advice-followup-date"
                  type="date"
                  min={minFollowUpDate}
                  max={maxFollowUpDate}
                  value={followUpDueDate}
                  onChange={(event) => {
                    setFollowUpDueDate(event.target.value)
                    if (errors.followUpDueDate) {
                      setErrors((prev) => ({
                        ...prev,
                        followUpDueDate: undefined,
                      }))
                    }
                  }}
                  aria-invalid={Boolean(errors.followUpDueDate)}
                  aria-describedby={
                    errors.followUpDueDate
                      ? 'advice-followup-date-error'
                      : undefined
                  }
                  disabled={isSending}
                  className="mt-1.5 w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 sm:max-w-xs"
                />
                {errors.followUpDueDate && (
                  <p
                    id="advice-followup-date-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
                  >
                    <AlertIcon className="h-4 w-4 text-primary-dark" />
                    <span>{errors.followUpDueDate}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="advice-followup-instruction"
                  className="block text-sm font-medium text-ink"
                >
                  What should they check?{' '}
                  <span className="text-muted">(optional)</span>
                </label>
                <textarea
                  id="advice-followup-instruction"
                  rows={3}
                  value={followUpInstruction}
                  onChange={(event) => {
                    setFollowUpInstruction(event.target.value)
                    if (errors.followUpInstruction) {
                      setErrors((prev) => ({
                        ...prev,
                        followUpInstruction: undefined,
                      }))
                    }
                  }}
                  aria-invalid={Boolean(errors.followUpInstruction)}
                  aria-describedby={
                    errors.followUpInstruction
                      ? 'advice-followup-instruction-count advice-followup-instruction-error'
                      : 'advice-followup-instruction-count'
                  }
                  disabled={isSending}
                  placeholder="For example: repeat temperature and check if breathing has settled"
                  className="mt-1.5 w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                />
                <div className="mt-1.5 text-xs text-muted">
                  <span id="advice-followup-instruction-count">
                    {followUpInstruction.length} / 500 characters
                  </span>
                </div>
                {errors.followUpInstruction && (
                  <p
                    id="advice-followup-instruction-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
                  >
                    <AlertIcon className="h-4 w-4 text-primary-dark" />
                    <span>{errors.followUpInstruction}</span>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
            <span>{serverError}</span>
          </div>
        )}

        {!showConfirm ? (
          <div>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Send advice
            </button>
          </div>
        ) : (
          <div
            ref={confirmRegionRef}
            tabIndex={-1}
            role="region"
            aria-label="Confirm sending advice"
            className="space-y-4 rounded-2xl border border-apricot bg-sand/70 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
          >
            <p className="text-sm font-medium text-ink">
              {askFollowUp && followUpDueDate
                ? `Send this advice with a follow-up check by ${formatDueDate(followUpDueDate)}? The case will be closed and the health worker will be notified. It cannot be edited afterwards.`
                : 'Send this advice? The case will be closed and the health worker will be notified. It cannot be edited afterwards.'}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleConfirmSend}
                disabled={isSending}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSending ? 'Sending…' : 'Yes, send advice'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setServerError('')
                  setShowConfirm(false)
                }}
                disabled={isSending}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                Keep editing
              </button>
            </div>
          </div>
        )}
      </form>
    </section>
  )
}
