import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.tsx'
import { useUnsavedWarning } from '../../hooks/useUnsavedWarning.ts'
import {
  createPatient,
  updatePatient,
  type ConsentBasis,
  type Patient,
  type PatientGender,
} from '../../data/patients.ts'

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

const CONSENT_BASIS_OPTIONS: { value: ConsentBasis; label: string }[] = [
  { value: 'patient', label: 'Patient' },
  { value: 'family', label: 'Family member or representative' },
  { value: 'emergency', label: 'Emergency (patient unable to consent now)' },
]

const GENDER_OPTIONS: PatientGender[] = ['Male', 'Female', 'Other']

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
  name?: string
  age?: string
  gender?: string
  phone?: string
  address?: string
  medicalHistory?: string
  abhaNumber?: string
  consentGiven?: string
  consentBasis?: string
}

type PatientFormProps = {
  // When initialValues is provided, the form edits an existing patient and hides consent fields
  initialValues?: Patient
  submitLabel?: string
  onCancel?: () => void
  onReload?: () => void
  onSaved?: (patient: Patient) => void
}

export function PatientForm({
  initialValues,
  submitLabel,
  onCancel,
  onReload,
  onSaved,
}: PatientFormProps) {
  const { signOut } = useAuth()
  const isEditMode = Boolean(initialValues)

  const [name, setName] = useState(initialValues?.name ?? '')
  const [age, setAge] = useState(
    initialValues !== undefined ? String(initialValues.age) : ''
  )
  const [gender, setGender] = useState<PatientGender | ''>(
    initialValues?.gender ?? ''
  )
  const [phone, setPhone] = useState(initialValues?.phone ?? '')
  const [address, setAddress] = useState(initialValues?.address ?? '')
  const [bloodGroup, setBloodGroup] = useState(initialValues?.bloodGroup ?? '')
  const [medicalHistory, setMedicalHistory] = useState(
    initialValues?.medicalHistory ?? ''
  )
  const [abhaNumber, setAbhaNumber] = useState(initialValues?.abhaNumber ?? '')
  const [consentGiven, setConsentGiven] = useState(false)
  const [consentBasis, setConsentBasis] = useState<ConsentBasis | ''>('')

  const [errors, setErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [isConflict, setIsConflict] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [createdPatient, setCreatedPatient] = useState<Patient | null>(null)

  const isDirty = isEditMode
    ? Boolean(initialValues) &&
      (name !== (initialValues?.name ?? '') ||
        age !== (initialValues !== undefined ? String(initialValues.age) : '') ||
        gender !== (initialValues?.gender ?? '') ||
        phone !== (initialValues?.phone ?? '') ||
        address !== (initialValues?.address ?? '') ||
        bloodGroup !== (initialValues?.bloodGroup ?? '') ||
        medicalHistory !== (initialValues?.medicalHistory ?? '') ||
        abhaNumber !== (initialValues?.abhaNumber ?? ''))
    : !createdPatient &&
      (name !== '' ||
        age !== '' ||
        gender !== '' ||
        phone !== '' ||
        address !== '' ||
        bloodGroup !== '' ||
        medicalHistory !== '' ||
        abhaNumber !== '' ||
        consentGiven !== false ||
        consentBasis !== '')

  useUnsavedWarning(isDirty)

  const clearFieldError = (field: keyof FieldErrors) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
    if (serverError) {
      setServerError('')
    }
  }

  const resetForm = () => {
    setName('')
    setAge('')
    setGender('')
    setPhone('')
    setAddress('')
    setBloodGroup('')
    setMedicalHistory('')
    setAbhaNumber('')
    setConsentGiven(false)
    setConsentBasis('')
    setErrors({})
    setServerError('')
    setIsConflict(false)
    setCreatedPatient(null)
  }

  const validateFields = (): boolean => {
    const nextErrors: FieldErrors = {}

    const trimmedName = name.trim()
    if (trimmedName.length < 1) {
      nextErrors.name = 'Enter the patient’s full name.'
    } else if (trimmedName.length > 100) {
      nextErrors.name = 'Full name must be 100 characters or fewer.'
    }

    const trimmedAge = age.trim()
    const parsedAge = /^-?\d+$/.test(trimmedAge) ? Number(trimmedAge) : NaN
    if (!trimmedAge) {
      nextErrors.age = 'Enter the patient’s age in years.'
    } else if (!Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      nextErrors.age = 'Age must be a whole number from 0 to 120.'
    }

    if (!gender) {
      nextErrors.gender = 'Select the patient’s sex.'
    }

    const trimmedPhone = phone.trim()
    const normalizedPhone = trimmedPhone.replace(/\s+/g, '')
    if (!trimmedPhone) {
      nextErrors.phone = 'Enter a mobile number.'
    } else if (!/^\d{10,15}$/.test(normalizedPhone)) {
      nextErrors.phone = 'Enter 10 to 15 digits (spaces are allowed).'
    }

    const trimmedAddress = address.trim()
    if (trimmedAddress.length < 1) {
      nextErrors.address = 'Enter the patient’s address.'
    } else if (trimmedAddress.length > 300) {
      nextErrors.address = 'Address must be 300 characters or fewer.'
    }

    if (medicalHistory.trim().length > 2000) {
      nextErrors.medicalHistory =
        'Medical history must be 2000 characters or fewer.'
    }

    if (abhaNumber.trim()) {
      const normalizedAbha = abhaNumber.replace(/[\s-]+/g, '')
      if (!/^\d{14}$/.test(normalizedAbha)) {
        nextErrors.abhaNumber =
          'ABHA number must be 14 digits (spaces or hyphens allowed).'
      }
    }

    if (!isEditMode) {
      if (!consentGiven) {
        nextErrors.consentGiven =
          'Confirm patient consent before saving this record.'
      }

      if (!consentBasis) {
        nextErrors.consentBasis = 'Select who gave consent.'
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    setServerError('')
    setIsConflict(false)

    if (!validateFields() || !gender) {
      return
    }

    const commonFields = {
      name: name.trim(),
      age: Number(age.trim()),
      gender,
      phone: phone.replace(/\s+/g, ''),
      address: address.trim(),
      bloodGroup: bloodGroup || '',
      medicalHistory: medicalHistory.trim(),
      abhaNumber: abhaNumber.trim()
        ? abhaNumber.replace(/[\s-]+/g, '')
        : '',
    }

    setIsSaving(true)

    if (isEditMode && initialValues) {
      // Edit mode sends only editable fields and updatedAt for optimistic concurrency
      const result = await updatePatient(initialValues._id, {
        ...commonFields,
        updatedAt: initialValues.updatedAt ?? '',
      })
      setIsSaving(false)

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setIsConflict(Boolean(result.conflict))
        setServerError(result.message)
        return
      }

      onSaved?.(result.patient)
      return
    }

    if (!consentBasis) {
      setIsSaving(false)
      return
    }

    const result = await createPatient({
      ...commonFields,
      bloodGroup: commonFields.bloodGroup || undefined,
      medicalHistory: commonFields.medicalHistory || undefined,
      abhaNumber: commonFields.abhaNumber || undefined,
      consentGiven: true,
      consentBasis,
    })
    setIsSaving(false)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setServerError(result.message)
      return
    }

    setCreatedPatient(result.patient)
  }

  if (createdPatient) {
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
          {createdPatient.name} has been registered
        </h2>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/patients/new"
            onClick={resetForm}
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Register another patient
          </Link>
          <Link
            to="/patients"
            className="inline-flex items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-3 text-base font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Back to patients
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-8"
    >
      {/* Full name */}
      <div>
        <label htmlFor="patient-name" className="block text-sm font-medium text-ink">
          Full name
        </label>
        <input
          id="patient-name"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            clearFieldError('name')
          }}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'patient-name-error' : undefined}
          className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            errors.name ? 'border-ink' : 'border-line'
          }`}
        />
        {errors.name && (
          <p
            id="patient-name-error"
            role="alert"
            aria-live="polite"
            className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{errors.name}</span>
          </p>
        )}
      </div>

      {/* Age and Sex row */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="patient-age" className="block text-sm font-medium text-ink">
            Age (years)
          </label>
          <input
            id="patient-age"
            type="number"
            inputMode="numeric"
            min={0}
            max={120}
            step={1}
            value={age}
            onChange={(e) => {
              setAge(e.target.value)
              clearFieldError('age')
            }}
            aria-invalid={Boolean(errors.age)}
            aria-describedby={errors.age ? 'patient-age-error' : undefined}
            className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              errors.age ? 'border-ink' : 'border-line'
            }`}
          />
          {errors.age && (
            <p
              id="patient-age-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{errors.age}</span>
            </p>
          )}
        </div>

        <fieldset
          aria-invalid={Boolean(errors.gender)}
          aria-describedby={errors.gender ? 'patient-gender-error' : undefined}
        >
          <legend className="block text-sm font-medium text-ink">Sex</legend>
          <div className="mt-2.5 flex flex-wrap gap-4">
            {GENDER_OPTIONS.map((option) => (
              <label
                key={option}
                className="inline-flex cursor-pointer items-center gap-2 text-base text-ink"
              >
                <input
                  type="radio"
                  name="gender"
                  value={option}
                  checked={gender === option}
                  onChange={() => {
                    setGender(option)
                    clearFieldError('gender')
                  }}
                  className="h-4 w-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {errors.gender && (
            <p
              id="patient-gender-error"
              role="alert"
              aria-live="polite"
              className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{errors.gender}</span>
            </p>
          )}
        </fieldset>
      </div>

      {/* Mobile number and Blood group */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="patient-phone" className="block text-sm font-medium text-ink">
            Mobile number
          </label>
          <input
            id="patient-phone"
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value)
              clearFieldError('phone')
            }}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'patient-phone-error' : undefined}
            placeholder="00000 00000"
            className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              errors.phone ? 'border-ink' : 'border-line'
            }`}
          />
          {errors.phone && (
            <p
              id="patient-phone-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{errors.phone}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="patient-blood-group"
            className="block text-sm font-medium text-ink"
          >
            Blood group (optional)
          </label>
          <select
            id="patient-blood-group"
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-line bg-cream/40 px-4 py-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <option value="">Not known</option>
            {BLOOD_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Address */}
      <div>
        <label htmlFor="patient-address" className="block text-sm font-medium text-ink">
          Address
        </label>
        <textarea
          id="patient-address"
          rows={2}
          value={address}
          onChange={(e) => {
            setAddress(e.target.value)
            clearFieldError('address')
          }}
          aria-invalid={Boolean(errors.address)}
          aria-describedby={errors.address ? 'patient-address-error' : undefined}
          className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            errors.address ? 'border-ink' : 'border-line'
          }`}
        />
        {errors.address && (
          <p
            id="patient-address-error"
            role="alert"
            aria-live="polite"
            className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{errors.address}</span>
          </p>
        )}
      </div>

      {/* Medical history (optional) */}
      <div>
        <label htmlFor="patient-history" className="block text-sm font-medium text-ink">
          Medical history (optional)
        </label>
        <p id="patient-history-hint" className="mt-0.5 text-xs text-muted">
          Allergies, ongoing medicines, or past conditions (up to 2,000 characters).
        </p>
        <textarea
          id="patient-history"
          rows={3}
          maxLength={2000}
          value={medicalHistory}
          onChange={(e) => {
            setMedicalHistory(e.target.value)
            clearFieldError('medicalHistory')
          }}
          aria-invalid={Boolean(errors.medicalHistory)}
          aria-describedby={
            errors.medicalHistory
              ? 'patient-history-hint patient-history-error'
              : 'patient-history-hint'
          }
          className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            errors.medicalHistory ? 'border-ink' : 'border-line'
          }`}
        />
        {errors.medicalHistory && (
          <p
            id="patient-history-error"
            role="alert"
            aria-live="polite"
            className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{errors.medicalHistory}</span>
          </p>
        )}
      </div>

      {/* ABHA number (optional) */}
      <div>
        <label htmlFor="patient-abha" className="block text-sm font-medium text-ink">
          ABHA number (optional)
        </label>
        <p id="patient-abha-hint" className="mt-0.5 text-xs text-muted">
          14 digits, if the patient has one
        </p>
        <input
          id="patient-abha"
          type="text"
          inputMode="numeric"
          value={abhaNumber}
          onChange={(e) => {
            setAbhaNumber(e.target.value)
            clearFieldError('abhaNumber')
          }}
          aria-invalid={Boolean(errors.abhaNumber)}
          aria-describedby={
            errors.abhaNumber
              ? 'patient-abha-hint patient-abha-error'
              : 'patient-abha-hint'
          }
          placeholder="00-0000-0000-0000"
          className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            errors.abhaNumber ? 'border-ink' : 'border-line'
          }`}
        />
        {errors.abhaNumber && (
          <p
            id="patient-abha-error"
            role="alert"
            aria-live="polite"
            className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
          >
            <AlertIcon className="h-4 w-4 text-primary-dark" />
            <span>{errors.abhaNumber}</span>
          </p>
        )}
      </div>

      {/* Patient consent section (register mode only) */}
      {!isEditMode && (
        <section
          aria-labelledby="patient-consent-heading"
          className="space-y-4 rounded-xl border border-line bg-sand/70 p-4 sm:p-5"
        >
          <h2
            id="patient-consent-heading"
            className="font-sans text-base font-semibold text-ink"
          >
            Patient consent
          </h2>

          <div>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id="patient-consent-checkbox"
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => {
                  setConsentGiven(e.target.checked)
                  clearFieldError('consentGiven')
                }}
                aria-invalid={Boolean(errors.consentGiven)}
                aria-describedby={
                  errors.consentGiven ? 'patient-consent-error' : undefined
                }
                className="mt-1 h-4 w-4 shrink-0 rounded border-control accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              />
              <span className="text-sm leading-relaxed text-ink">
                I confirm the patient, or their representative, has agreed to
                their details being recorded and shared with specialists for
                their care.
              </span>
            </label>
            {errors.consentGiven && (
              <p
                id="patient-consent-error"
                role="alert"
                aria-live="polite"
                className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ink"
              >
                <AlertIcon className="h-4 w-4 text-primary-dark" />
                <span>{errors.consentGiven}</span>
              </p>
            )}
          </div>

          <fieldset
            aria-invalid={Boolean(errors.consentBasis)}
            aria-describedby={
              errors.consentBasis ? 'patient-consent-basis-error' : undefined
            }
          >
            <legend className="text-sm font-medium text-ink">
              Consent given by
            </legend>
            <div className="mt-2 space-y-2">
              {CONSENT_BASIS_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2.5 text-sm text-ink"
                >
                  <input
                    type="radio"
                    name="consentBasis"
                    value={option.value}
                    checked={consentBasis === option.value}
                    onChange={() => {
                      setConsentBasis(option.value)
                      clearFieldError('consentBasis')
                    }}
                    className="h-4 w-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            {errors.consentBasis && (
              <p
                id="patient-consent-basis-error"
                role="alert"
                aria-live="polite"
                className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ink"
              >
                <AlertIcon className="h-4 w-4 text-primary-dark" />
                <span>{errors.consentBasis}</span>
              </p>
            )}
          </fieldset>

          <p className="text-xs text-muted">
            Note: this wording is a placeholder to be reviewed before real use.
          </p>
        </section>
      )}

      {/* Server error above submit button */}
      {serverError && (
        <div
          role="alert"
          aria-live="polite"
          className="space-y-3 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
            <span>{serverError}</span>
          </div>
          {isConflict && onReload && (
            <button
              type="button"
              onClick={onReload}
              disabled={isSaving}
              className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-ink/25 bg-card px-4 py-2 text-xs font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            >
              Reload patient (discards your edits)
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex w-full items-center justify-center rounded-full bg-primary px-7 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isSaving
            ? 'Saving…'
            : (submitLabel ??
              (isEditMode ? 'Save changes' : 'Register patient'))}
        </button>

        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex w-full items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-3.5 text-base font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
          >
            Cancel
          </button>
        ) : (
          <Link
            to="/patients"
            className="inline-flex w-full items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-3.5 text-base font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
          >
            Back to patients
          </Link>
        )}
      </div>
    </form>
  )
}
