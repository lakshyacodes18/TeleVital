import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Logo } from '../components/Logo.tsx'
import { OfflineBanner } from '../components/app/OfflineBanner.tsx'
import { resetPassword } from '../data/auth.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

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

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length
}

export default function ResetPasswordPage() {
  usePageTitle('Reset password · TeleVital')
  const { token } = useParams()
  const resetToken = token?.trim() ?? ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [passwordError, setPasswordError] = useState('')
  const [confirmError, setConfirmError] = useState('')
  const [serverError, setServerError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const validateFields = (): boolean => {
    let nextPasswordError = ''
    let nextConfirmError = ''

    if (!password) {
      nextPasswordError = 'Enter a new password.'
    } else if (!password.trim()) {
      nextPasswordError = 'Password cannot be only spaces.'
    } else if (password.length < 8) {
      nextPasswordError = 'Password must be at least 8 characters.'
    } else if (getUtf8ByteLength(password) > 72) {
      nextPasswordError = 'Password is too long (at most 72 bytes).'
    }

    if (!confirmPassword) {
      nextConfirmError = 'Confirm your new password.'
    } else if (confirmPassword !== password) {
      nextConfirmError = 'Passwords do not match.'
    }

    setPasswordError(nextPasswordError)
    setConfirmError(nextConfirmError)

    return !nextPasswordError && !nextConfirmError
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSaving || !resetToken) return

    setServerError('')
    if (!validateFields()) {
      return
    }

    setIsSaving(true)
    const result = await resetPassword(resetToken, password)
    setIsSaving(false)

    if (!result.ok) {
      setServerError(result.message)
      return
    }

    // Remove typed passwords from memory right after successful password change
    setPassword('')
    setConfirmPassword('')
    setIsSuccess(true)
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <header className="px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Logo />
        </div>
      </header>

      <OfflineBanner />

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        {!resetToken ? (
          <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8">
            <h1 className="font-serif text-3xl font-normal text-ink">
              Reset link is invalid
            </h1>
            <p className="mt-3 text-sm text-muted">
              Ask your administrator for a new password reset link.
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
        ) : isSuccess ? (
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
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4.5 12.75l6 6 9-13.5"
                />
              </svg>
            </div>

            <h1 className="mt-5 font-serif text-3xl font-normal text-ink">
              Password changed
            </h1>
            <p className="mt-2 text-sm text-muted">
              You can now sign in with your new password.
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
        ) : (
          <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
            <h1 className="font-serif text-3xl font-normal text-ink sm:text-[34px]">
              Choose a new password
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Saving a new password signs you out on any other devices.
            </p>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-6 space-y-5"
            >
              <div>
                <label
                  htmlFor="reset-password"
                  className="block text-sm font-medium text-ink"
                >
                  New password
                </label>

                <div className="relative mt-1.5">
                  <input
                    id="reset-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      if (passwordError) setPasswordError('')
                      if (serverError) setServerError('')
                    }}
                    aria-invalid={Boolean(passwordError)}
                    aria-describedby={
                      passwordError
                        ? 'reset-password-hint reset-password-error'
                        : 'reset-password-hint'
                    }
                    disabled={isSaving}
                    className={`w-full rounded-xl border bg-cream/40 py-3 pl-4 pr-16 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${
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

                <p
                  id="reset-password-hint"
                  className="mt-1.5 text-xs text-muted"
                >
                  At least 8 characters, not just spaces.
                </p>

                {passwordError && (
                  <p
                    id="reset-password-error"
                    role="alert"
                    aria-live="polite"
                    className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
                  >
                    <AlertIcon className="h-4 w-4 text-primary-dark" />
                    <span>{passwordError}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-sm font-medium text-ink"
                >
                  Confirm password
                </label>
                <input
                  id="reset-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value)
                    if (confirmError) setConfirmError('')
                    if (serverError) setServerError('')
                  }}
                  aria-invalid={Boolean(confirmError)}
                  aria-describedby={
                    confirmError ? 'reset-confirm-error' : undefined
                  }
                  disabled={isSaving}
                  className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${
                    confirmError ? 'border-ink' : 'border-line'
                  }`}
                />
                {confirmError && (
                  <p
                    id="reset-confirm-error"
                    role="alert"
                    aria-live="polite"
                    className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
                  >
                    <AlertIcon className="h-4 w-4 text-primary-dark" />
                    <span>{confirmError}</span>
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

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? 'Saving…' : 'Save new password'}
              </button>
            </form>
          </div>
        )}
      </main>

      <footer className="px-5 py-6 text-center text-xs text-muted">
        © TeleVital
      </footer>
    </div>
  )
}
