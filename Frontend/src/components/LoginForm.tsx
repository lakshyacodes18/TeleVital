import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { loginUser, type AuthUser } from '../data/auth.ts'

// Simple pattern to catch clearly malformed emails before making a network request
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [keepSignedIn, setKeepSignedIn] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [serverError, setServerError] = useState('')
  const [showForgotHint, setShowForgotHint] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [signedInUser, setSignedInUser] = useState<AuthUser | null>(null)

  const validateFields = (): boolean => {
    const trimmedEmail = email.trim()
    let nextEmailError = ''
    let nextPasswordError = ''

    if (!trimmedEmail) {
      nextEmailError = 'Enter your email address.'
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextEmailError = 'Enter a valid email address.'
    }

    if (!password) {
      nextPasswordError = 'Enter your password.'
    }

    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    return !nextEmailError && !nextPasswordError
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setServerError('')

    if (!validateFields()) {
      return
    }

    setIsLoading(true)
    const result = await loginUser({
      email: email.trim(),
      password,
      keepSignedIn,
    })
    setIsLoading(false)

    if (!result.ok) {
      setServerError(result.message)
      return
    }

    // Clear the password from component state once the server issues the session cookie
    setPassword('')
    setSignedInUser(result.user)
  }

  if (signedInUser) {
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
          You're signed in as {signedInUser.name}
        </h1>
        <p className="mt-2 text-sm text-muted">
          Your workspace dashboards will open here as the next pages are built.
        </p>

        <div className="mt-7">
          <Link
            to="/"
            className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
      <h1 className="font-serif text-3xl font-normal text-ink sm:text-[34px]">
        Welcome back
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        Sign in with your health centre or specialist email.
      </p>

      {/* noValidate disables browser tooltip bubbles so our inline messages render consistently */}
      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        {/* Email field */}
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-ink"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (emailError) setEmailError('')
              if (serverError) setServerError('')
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'login-email-error' : undefined}
            placeholder="name@clinic.org"
            className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              emailError ? 'border-ink' : 'border-line'
            }`}
          />
          {emailError && (
            <p
              id="login-email-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{emailError}</span>
            </p>
          )}
        </div>

        {/* Password field with show/hide toggle */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-ink"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowForgotHint(!showForgotHint)}
              className="text-sm font-medium text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Forgot password?
            </button>
          </div>

          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (passwordError) setPasswordError('')
                if (serverError) setServerError('')
              }}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? 'login-password-error' : undefined}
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
              id="login-password-error"
              role="alert"
              aria-live="polite"
              className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink"
            >
              <AlertIcon className="h-4 w-4 text-primary-dark" />
              <span>{passwordError}</span>
            </p>
          )}

          {showForgotHint && (
            <p
              aria-live="polite"
              className="mt-2 rounded-xl border border-line bg-sand/60 px-3.5 py-2 text-sm text-ink"
            >
              Password reset is coming soon
            </p>
          )}
        </div>

        {/* Keep me signed in checkbox */}
        <div className="flex items-start gap-3 pt-1">
          <input
            id="keep-signed-in"
            type="checkbox"
            checked={keepSignedIn}
            onChange={(e) => setKeepSignedIn(e.target.checked)}
            aria-describedby="keep-signed-in-hint"
            className="mt-1 h-4 w-4 shrink-0 rounded border-control accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
          <div>
            <label
              htmlFor="keep-signed-in"
              className="block text-sm font-medium text-ink"
            >
              Keep me signed in
            </label>
            <p id="keep-signed-in-hint" className="text-xs text-muted">
              Leave unticked on a shared computer
            </p>
          </div>
        </div>

        {/* Server or connection error banner above the submit button */}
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

        {/* Primary pill submit button */}
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 border-t border-line/70 pt-5 text-center text-sm text-muted">
        New to TeleVital?{' '}
        <Link
          to="/join"
          className="font-semibold text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Join by invitation
        </Link>
      </p>
    </div>
  )
}
