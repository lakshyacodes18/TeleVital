import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext.tsx'
import { useUnsavedWarning } from '../../hooks/useUnsavedWarning.ts'
import {
  FOLLOW_UP_OPTIONS,
  type FollowUpResult,
} from '../../data/followUpOptions.ts'
import { recordFollowUp } from '../../data/referrals.ts'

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

type FieldErrors = {
  result?: string
  note?: string
}

type FollowUpOutcomeFormProps = {
  caseId: string
  onSaved: (saved: {
    result: FollowUpResult
    note: string
    recordedAt: string
  }) => void
  onAlreadyRecorded: (message: string) => void
  onCancel: () => void
}

export function FollowUpOutcomeForm({
  caseId,
  onSaved,
  onAlreadyRecorded,
  onCancel,
}: FollowUpOutcomeFormProps) {
  const { signOut } = useAuth()

  const [resultChoice, setResultChoice] = useState<FollowUpResult | ''>('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const isDirty = resultChoice !== '' || note !== ''
  useUnsavedWarning(isDirty)

  const confirmRegionRef = useRef<HTMLDivElement>(null)

  // Move focus into the inline confirmation box when opened
  useEffect(() => {
    if (showConfirm) {
      confirmRegionRef.current?.focus()
    }
  }, [showConfirm])

  const validate = (): FieldErrors => {
    const nextErrors: FieldErrors = {}
    if (!resultChoice) {
      nextErrors.result = 'Choose how the patient is doing now.'
    }
    if (note.trim().length > 1000) {
      nextErrors.note = 'Note must be 1000 characters or fewer.'
    }
    return nextErrors
  }

  const handleOpenConfirm = (event: FormEvent) => {
    event.preventDefault()
    if (isSaving || showConfirm) return
    setServerError('')

    const nextErrors = validate()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setShowConfirm(true)
  }

  const handleConfirmSave = async () => {
    if (!resultChoice || isSaving) return
    setServerError('')
    setIsSaving(true)

    const trimmedNote = note.trim()
    const response = await recordFollowUp(caseId, {
      result: resultChoice,
      note: trimmedNote,
    })

    if (!response.ok) {
      if (response.unauthorized) {
        await signOut()
        return
      }
      setIsSaving(false)
      if (response.notFound) {
        onAlreadyRecorded(response.message)
        return
      }
      setServerError(response.message)
      return
    }

    setIsSaving(false)
    onSaved({
      result: resultChoice,
      note: trimmedNote,
      recordedAt: new Date().toISOString(),
    })
  }

  const noteId = `followup-note-${caseId}`
  const noteCountId = `followup-note-count-${caseId}`
  const noteErrorId = `followup-note-error-${caseId}`
  const resultErrorId = `followup-result-error-${caseId}`

  return (
    <form
      onSubmit={handleOpenConfirm}
      noValidate
      className="mt-4 space-y-4 rounded-xl border border-line bg-cream/60 p-4 sm:p-5"
    >
      <fieldset
        aria-invalid={Boolean(errors.result)}
        aria-describedby={errors.result ? resultErrorId : undefined}
        className="space-y-2.5"
      >
        <legend className="text-sm font-semibold text-ink">
          How is the patient now?{' '}
          <span className="text-primary-dark">(required)</span>
        </legend>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {FOLLOW_UP_OPTIONS.map((option) => {
            const isSelected = resultChoice === option.id
            return (
              <label
                key={option.id}
                className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
                  isSelected
                    ? 'border-primary bg-primary-soft/60 font-medium text-ink'
                    : 'border-line bg-card text-ink hover:bg-sand/60'
                }`}
              >
                <input
                  type="radio"
                  name={`followup-result-${caseId}`}
                  value={option.id}
                  checked={isSelected}
                  onChange={() => {
                    setResultChoice(option.id)
                    if (errors.result) {
                      setErrors((prev) => ({ ...prev, result: undefined }))
                    }
                  }}
                  disabled={isSaving}
                  className="h-4 w-4 accent-primary"
                />
                <span>{option.label}</span>
              </label>
            )
          })}
        </div>

        {errors.result && (
          <p
            id={resultErrorId}
            role="alert"
            className="flex items-center gap-1.5 text-sm text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{errors.result}</span>
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor={noteId} className="block text-sm font-medium text-ink">
          Note <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id={noteId}
          rows={3}
          value={note}
          onChange={(event) => {
            setNote(event.target.value)
            if (errors.note) {
              setErrors((prev) => ({ ...prev, note: undefined }))
            }
          }}
          aria-invalid={Boolean(errors.note)}
          aria-describedby={
            errors.note ? `${noteCountId} ${noteErrorId}` : noteCountId
          }
          disabled={isSaving}
          placeholder="Add any check-up notes or next steps taken"
          className="mt-1.5 w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
        />
        <div className="mt-1.5 text-xs text-muted">
          <span id={noteCountId}>{note.length} / 1000 characters</span>
        </div>
        {errors.note && (
          <p
            id={noteErrorId}
            role="alert"
            className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{errors.note}</span>
          </p>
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
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Save outcome
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div
          ref={confirmRegionRef}
          tabIndex={-1}
          role="region"
          aria-label="Confirm saving follow-up outcome"
          className="space-y-3 rounded-2xl border border-apricot bg-sand/70 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <p className="text-sm font-medium text-ink">
            Save this outcome? It cannot be changed afterwards.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={isSaving}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? 'Saving…' : 'Yes, save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setServerError('')
                setShowConfirm(false)
              }}
              disabled={isSaving}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              Keep editing
            </button>
          </div>
        </div>
      )}
    </form>
  )
}
