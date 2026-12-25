import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  acceptInvite,
  checkInvite,
  type InviteDetails,
} from '../data/invites.ts'
import type { UserRole } from '../data/auth.ts'

const ROLE_LABELS: Record<UserRole, string> = {
  paramedic: 'Health worker',
  doctor: 'Specialist doctor',
  admin: 'Administrator',
}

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

type CheckedInviteState = {
  token: string
  invite: InviteDetails | null
  error: string
}

export function JoinForm() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''

  // Stores the async lookup result alongside the token so loading derives cleanly during render
  const [checkedState, setCheckedState] = useState<CheckedInviteState | null>(
    null
  )

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [nameError, setNameError] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [confirmError, setConfirmError] = useState('')
  const [serverError, setServerError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    if (!token) return

    let isCancelled = false

    checkInvite(token).then((result) => {
      if (isCancelled) return

      if (!result.ok) {
        setCheckedState({ token, invite: null, error: result.message })
        return
      }

      setCheckedState({ token, invite: result.invite, error: '' })
    })

    // Prevents stale async responses from updating state if the token or route changes
    return () => {
      isCancelled = true
    }
  }, [token])

  const activeResult = checkedState?.token === token ? checkedState : null
  const isChecking = Boolean(token) && activeResult === null
  const checkError = activeResult?.error ?? ''
  const invite = activeResult?.invite ?? null

  const validateFields = (): boolean => {
    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()
    const digitsOnly = trimmedPhone.replace(/\s+/g, '')

    let nextNameError = ''
    let nextPhoneError = ''
    let nextPasswordError = ''
    let nextConfirmError = ''

    if (!trimmedName) {
      nextNameError = 'Enter your full name.'
    }

    if (!trimmedPhone) {
      nextPhoneError = 'Enter your mobile number.'
    } else if (/[^\d\s]/.test(trimmedPhone) || digitsOnly.length < 10) {
      nextPhoneError =
        'Enter at least 10 digits using numbers and spaces only.'
    }

    if (!password) {
      nextPasswordError = 'Enter a password.'
    } else if (password.length < 8) {
      nextPasswordError = 'Password must be at least 8 characters.'
    }

    if (!confirmPassword) {
      nextConfirmError = 'Confirm your password.'
    } else if (confirmPassword !== password) {
      nextConfirmError = 'Passwords do not match.'
    }

    setNameError(nextNameError)
    setPhoneError(nextPhoneError)
    setPasswordError(nextPasswordError)
    setConfirmError(nextConfirmError)

    return (
      !nextNameError &&
      !nextPhoneError &&
      !nextPasswordError &&
      !nextConfirmError
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setServerError('')

    if (!validateFields()) {
      return
    }

    setIsSubmitting(true)
    const result = await acceptInvite({
      token,
      name: name.trim(),
      phone: phone.replace(/\s+/g, ''),
      password,
    })
    setIsSubmitting(false)

    if (!result.ok) {
      setServerError(result.message)
      return
    }

    // Clear password fields from component memory as soon as account creation succeeds
    setPassword('')
    setConfirmPassword('')
    setSuccessMessage(result.message)
  }

  // State 1: No token in the URL
  if (!token) {
    return (
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8">
        <h1 className="font-serif text-3xl font-normal text-ink">
          TeleVital is invitation only
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          Ask your hospital administrator for your invitation link.
        </p>

        <div className="mt-7">
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Go to log in
          </Link>
        </div>
      </div>
    )
  }

  // State 2: Checking the invitation link
  if (isChecking) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
      >
        <p className="text-base text-ink">Checking your invitation link…</p>
      </div>
    )
  }

  // State 3: Link not valid, expired, used, or unreachable
  if (checkError || !invite) {
    return (
      <div
        role="alert"
        aria-live="polite"
        className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8"
      >
        <h1 className="font-serif text-2xl font-normal text-ink">
          Invitation not valid
        </h1>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3.5 text-sm text-ink">
          <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
          <span>{checkError || "This invitation link isn't valid anymore."}</span>
        </div>

        <div className="mt-6">
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Go to log in
          </Link>
        </div>
      </div>
    )
  }

  // State 6: Account created successfully
  if (successMessage) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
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
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </div>

        <h1 className="mt-5 font-serif text-3xl font-normal text-ink">
          Account created
        </h1>
        <p className="mt-2 text-base text-muted">{successMessage}</p>

        <div className="mt-7">
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Go to log in
          </Link>
        </div>
      </div>
    )
  }

  // State 4 & 5: Valid invitation form
  return (
    <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
      <h1 className="font-serif text-3xl font-normal text-ink sm:text-[34px]">
        Create your account
      </h1>

      {/* Read-only invitation summary; email, role, and hospital come strictly from the server */}
      <div
        aria-labelledby="invited-as-label"
        className="mt-5 rounded-xl border border-line bg-sand/70 p-4"
      >
        <p
          id="invited-as-label"
          className="text-xs font-semibold tracking-wide text-muted"
        >
          Invited as
        </p>
        <dl className="mt-2 space-y-1 text-sm text-ink">
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt className="text-muted">Role</dt>
            <dd className="font-medium">{ROLE_LABELS[invite.role]}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt className="text-muted">Hospital</dt>
            <dd className="font-medium">{invite.hospital}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt className="text-muted">Email</dt>
            <dd className="font-medium break-all">{invite.email}</dd>
          </div>
        </dl>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        {/* Full name field */}
        <div>
          <label htmlFor="join-name" className="block text-sm font-medium text-ink">
            Full name
          </label>
          <input
            id="join-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (nameError) setNameError('')
              if (serverError) setServerError('')
            }}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'join-name-error' : undefined}
            className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              nameError ? 'border-ink' : 'border-line'
            }`}
          />
          {nameError && (
            <p
              id="join-name-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        {/* Mobile number field */}
        <div>
          <label htmlFor="join-phone" className="block text-sm font-medium text-ink">
            Mobile number
          </label>
          <input
            id="join-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value)
              if (phoneError) setPhoneError('')
              if (serverError) setServerError('')
            }}
            aria-invalid={Boolean(phoneError)}
            aria-describedby={phoneError ? 'join-phone-error' : undefined}
            placeholder="00000 00000"
            className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              phoneError ? 'border-ink' : 'border-line'
            }`}
          />
          {phoneError && (
            <p
              id="join-phone-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{phoneError}</span>
            </p>
          )}
        </div>

        {/* Password field with hint and show/hide button */}
        <div>
          <label htmlFor="join-password" className="block text-sm font-medium text-ink">
            Password
          </label>
          <p id="join-password-hint" className="mt-0.5 text-xs text-muted">
            At least 8 characters
          </p>
          <div className="relative mt-1.5">
            <input
              id="join-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (passwordError) setPasswordError('')
                if (serverError) setServerError('')
              }}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={
                passwordError
                  ? 'join-password-hint join-password-error'
                  : 'join-password-hint'
              }
              className={`w-full rounded-xl border bg-cream/40 py-3 pl-4 pr-16 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                passwordError ? 'border-ink' : 'border-line'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-primary transition hover:bg-sand/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {passwordError && (
            <p
              id="join-password-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{passwordError}</span>
            </p>
          )}
        </div>

        {/* Confirm password field */}
        <div>
          <label
            htmlFor="join-confirm-password"
            className="block text-sm font-medium text-ink"
          >
            Confirm password
          </label>
          <input
            id="join-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value)
              if (confirmError) setConfirmError('')
              if (serverError) setServerError('')
            }}
            aria-invalid={Boolean(confirmError)}
            aria-describedby={confirmError ? 'join-confirm-error' : undefined}
            className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              confirmError ? 'border-ink' : 'border-line'
            }`}
          />
          {confirmError && (
            <p
              id="join-confirm-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{confirmError}</span>
            </p>
          )}
        </div>

        {/* Server error banner above the submit button */}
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 border-t border-line/70 pt-5 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Log in
        </Link>
      </p>
    </div>
  )
}
