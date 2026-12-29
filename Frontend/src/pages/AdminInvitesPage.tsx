import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext.tsx'
import {
  createInvite,
  listInvites,
  listUsers,
  revokeInvite,
  type AdminInvite,
  type AdminInviteRole,
  type AdminInviteStatus,
} from '../data/admin.ts'
import type { UserRole } from '../data/auth.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type InviteFilter = 'pending' | 'all'

const INVITE_ROLE_OPTIONS: { value: AdminInviteRole; label: string }[] = [
  { value: 'paramedic', label: 'Health worker' },
  { value: 'doctor', label: 'Specialist doctor' },
]

const ROLE_LABELS: Record<UserRole, string> = {
  paramedic: 'Health worker',
  doctor: 'Specialist doctor',
  admin: 'Administrator',
}

const STATUS_LABELS: Record<AdminInviteStatus, string> = {
  pending: 'Pending',
  used: 'Used',
  revoked: 'Revoked',
  expired: 'Expired',
}

const FILTER_OPTIONS: {
  id: InviteFilter
  label: string
  emptyTitle: string
}[] = [
  { id: 'pending', label: 'Pending', emptyTitle: 'No pending invitations' },
  { id: 'all', label: 'All', emptyTitle: 'No invitations created yet' },
]

function formatUpdatedClock(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
  }).format(new Date(ms))
}

function formatIndianDateTime(isoDate?: string | null): string {
  if (!isoDate) return ''
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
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

function StatusIcon({ status }: { status: AdminInviteStatus }) {
  if (status === 'used') {
    return (
      <svg
        className="h-3.5 w-3.5 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="2.25"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4.5 12.75l6 6 9-13.5"
        />
      </svg>
    )
  }

  if (status === 'revoked') {
    return (
      <svg
        className="h-3.5 w-3.5 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="2"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
        />
      </svg>
    )
  }

  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"
      />
    </svg>
  )
}

type FieldErrors = {
  email?: string
  role?: string
  hospital?: string
}

type FetchState = {
  tick: number
  invites: AdminInvite[]
  error: string
  lastLoadedAtMs: number
}

type CreatedInvitePanel = {
  email: string
  inviteUrl: string
  expiresAt: string
}

export default function AdminInvitesPage() {
  usePageTitle('Invitations · TeleVital')
  const { signOut } = useAuth()

  // Form state
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AdminInviteRole | ''>('')
  const [hospital, setHospital] = useState('')
  const [hospitalSuggestions, setHospitalSuggestions] = useState<string[]>([])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formServerError, setFormServerError] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  // One-time invite link panel (React state only; never stored)
  const [createdPanel, setCreatedPanel] = useState<CreatedInvitePanel | null>(
    null
  )
  const [copyStatus, setCopyStatus] = useState('')
  const [copyError, setCopyError] = useState('')

  // Invitations list state
  const [activeFilter, setActiveFilter] = useState<InviteFilter>('pending')
  const [refreshTick, setRefreshTick] = useState(0)
  const [fetchState, setFetchState] = useState<FetchState | null>(null)
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null)
  const [isRevoking, setIsRevoking] = useState(false)
  const [revokeError, setRevokeError] = useState('')
  const [listStatusNotice, setListStatusNotice] = useState('')

  const invitePanelRef = useRef<HTMLDivElement>(null)
  const revokeConfirmRef = useRef<HTMLDivElement>(null)

  // Load existing hospital names silently for datalist suggestions; failure never blocks form
  useEffect(() => {
    let isCancelled = false

    listUsers().then(async (result) => {
      if (isCancelled) return
      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
        }
        return
      }

      const uniqueHospitals = Array.from(
        new Set(
          result.users
            .map((u) => u.hospital.trim())
            .filter((name) => Boolean(name))
        )
      ).sort((a, b) => a.localeCompare(b))

      setHospitalSuggestions(uniqueHospitals)
    })

    return () => {
      isCancelled = true
    }
  }, [signOut])

  useEffect(() => {
    let isCancelled = false

    listInvites().then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setFetchState({
          tick: refreshTick,
          invites: [],
          error: result.message,
          lastLoadedAtMs: Date.now(),
        })
        return
      }

      setFetchState({
        tick: refreshTick,
        invites: result.invites,
        error: '',
        lastLoadedAtMs: Date.now(),
      })
    })

    return () => {
      isCancelled = true
    }
  }, [refreshTick, signOut])

  useEffect(() => {
    if (createdPanel) {
      invitePanelRef.current?.focus()
    }
  }, [createdPanel])

  useEffect(() => {
    if (confirmRevokeId) {
      revokeConfirmRef.current?.focus()
    }
  }, [confirmRevokeId])

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {}
    const normalizedEmail = email.trim().toLowerCase()
    const trimmedHospital = hospital.trim()

    if (
      !normalizedEmail ||
      normalizedEmail.length > 254 ||
      !EMAIL_REGEX.test(normalizedEmail)
    ) {
      errors.email = 'Enter a valid email address (at most 254 characters).'
    }

    if (role !== 'paramedic' && role !== 'doctor') {
      errors.role = 'Choose Health worker or Specialist doctor.'
    }

    if (trimmedHospital.length < 2 || trimmedHospital.length > 120) {
      errors.hospital = 'Hospital name must be 2 to 120 characters.'
    }

    return errors
  }

  const handleSubmitInvite = async (event: FormEvent) => {
    event.preventDefault()
    if (isCreating) return

    setFormServerError('')
    const nextErrors = validateForm()
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }
    if (role !== 'paramedic' && role !== 'doctor') return

    setFieldErrors({})
    setIsCreating(true)
    setCopyStatus('')
    setCopyError('')

    const result = await createInvite({
      email: email.trim().toLowerCase(),
      role,
      hospital: hospital.trim(),
    })

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setIsCreating(false)
      setFormServerError(result.message)
      return
    }

    setIsCreating(false)
    setEmail('')
    setRole('')
    setHospital('')
    setCreatedPanel({
      email: result.invite.email,
      inviteUrl: result.inviteUrl,
      expiresAt: result.invite.expiresAt,
    })
    setRefreshTick((tick) => tick + 1)
  }

  const handleCopyInviteLink = async () => {
    if (!createdPanel) return
    setCopyStatus('')
    setCopyError('')

    try {
      await navigator.clipboard.writeText(createdPanel.inviteUrl)
      setCopyStatus('Copied')
    } catch {
      setCopyError('Select the link and copy it manually')
    }
  }

  const handleConfirmRevoke = async () => {
    if (!confirmRevokeId || isRevoking) return

    setIsRevoking(true)
    setRevokeError('')
    setListStatusNotice('')

    const result = await revokeInvite(confirmRevokeId)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setIsRevoking(false)
      setConfirmRevokeId(null)
      if (result.notFound) {
        setRevokeError('This invitation can no longer be revoked.')
        setRefreshTick((tick) => tick + 1)
        return
      }
      setRevokeError(result.message)
      return
    }

    setIsRevoking(false)
    setConfirmRevokeId(null)
    setListStatusNotice('Invitation revoked.')
    setRefreshTick((tick) => tick + 1)
  }

  const isLoading = fetchState === null || fetchState.tick !== refreshTick
  const listError = !isLoading ? (fetchState?.error ?? '') : ''
  const allInvites = fetchState?.invites ?? []
  const lastLoadedAtMs = fetchState?.lastLoadedAtMs ?? 0

  const pendingInvites = allInvites.filter((inv) => inv.status === 'pending')
  const visibleInvites =
    activeFilter === 'pending' ? pendingInvites : allInvites

  const counts: Record<InviteFilter, number> = {
    pending: pendingInvites.length,
    all: allInvites.length,
  }

  const activeFilterMeta =
    FILTER_OPTIONS.find((option) => option.id === activeFilter) ??
    FILTER_OPTIONS[0]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
          Invitations
        </h1>
        <p className="mt-1 text-sm text-muted">
          Create single-use invitation links for frontline health workers and
          specialists.
        </p>
      </div>

      {/* Create invitation form */}
      <section
        aria-labelledby="create-invite-heading"
        className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
      >
        <h2
          id="create-invite-heading"
          className="text-lg font-semibold text-ink"
        >
          Create an invitation
        </h2>

        <form
          onSubmit={handleSubmitInvite}
          noValidate
          className="mt-5 space-y-5"
        >
          <div>
            <label
              htmlFor="invite-email"
              className="block text-sm font-medium text-ink"
            >
              Email
            </label>
            <input
              id="invite-email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }))
                }
                if (formServerError) setFormServerError('')
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? 'invite-email-error' : undefined
              }
              disabled={isCreating}
              placeholder="name@clinic.org"
              className="mt-1.5 w-full rounded-xl border border-line bg-cream/50 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 sm:max-w-md"
            />
            {fieldErrors.email && (
              <p
                id="invite-email-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
              >
                <AlertIcon className="h-4 w-4 text-primary-dark" />
                <span>{fieldErrors.email}</span>
              </p>
            )}
          </div>

          <fieldset
            aria-invalid={Boolean(fieldErrors.role)}
            aria-describedby={
              fieldErrors.role ? 'invite-role-error' : undefined
            }
            className="space-y-2.5"
          >
            <legend className="text-sm font-medium text-ink">Role</legend>
            <div className="grid grid-cols-1 gap-2.5 sm:max-w-md sm:grid-cols-2">
              {INVITE_ROLE_OPTIONS.map((option) => {
                const isSelected = role === option.value
                return (
                  <label
                    key={option.value}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
                      isSelected
                        ? 'border-primary bg-primary-soft/60 font-medium text-ink'
                        : 'border-line bg-cream/40 text-ink hover:bg-sand/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="invite-role"
                      value={option.value}
                      checked={isSelected}
                      onChange={() => {
                        setRole(option.value)
                        if (fieldErrors.role) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            role: undefined,
                          }))
                        }
                        if (formServerError) setFormServerError('')
                      }}
                      disabled={isCreating}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{option.label}</span>
                  </label>
                )
              })}
            </div>
            {fieldErrors.role && (
              <p
                id="invite-role-error"
                role="alert"
                className="flex items-center gap-1.5 text-sm text-ink"
              >
                <AlertIcon className="h-4 w-4 text-primary-dark" />
                <span>{fieldErrors.role}</span>
              </p>
            )}
          </fieldset>

          <div>
            <label
              htmlFor="invite-hospital"
              className="block text-sm font-medium text-ink"
            >
              Hospital or health centre
            </label>
            <input
              id="invite-hospital"
              type="text"
              list="admin-hospital-suggestions"
              value={hospital}
              onChange={(event) => {
                setHospital(event.target.value)
                if (fieldErrors.hospital) {
                  setFieldErrors((prev) => ({ ...prev, hospital: undefined }))
                }
                if (formServerError) setFormServerError('')
              }}
              aria-invalid={Boolean(fieldErrors.hospital)}
              aria-describedby={
                fieldErrors.hospital
                  ? 'invite-hospital-hint invite-hospital-error'
                  : 'invite-hospital-hint'
              }
              disabled={isCreating}
              placeholder="e.g. Sample PHC"
              className="mt-1.5 w-full rounded-xl border border-line bg-cream/50 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 sm:max-w-md"
            />
            <datalist id="admin-hospital-suggestions">
              {hospitalSuggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <p
              id="invite-hospital-hint"
              className="mt-1.5 text-xs text-muted"
            >
              Type it exactly as colleagues at the same place have it. Different
              spellings count as different hospitals.
            </p>
            {fieldErrors.hospital && (
              <p
                id="invite-hospital-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-sm text-ink"
              >
                <AlertIcon className="h-4 w-4 text-primary-dark" />
                <span>{fieldErrors.hospital}</span>
              </p>
            )}
          </div>

          {formServerError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
              <span>{formServerError}</span>
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreating ? 'Creating…' : 'Create invitation'}
            </button>
          </div>
        </form>

        {/* One-time invite link panel */}
        {createdPanel && (
          <div
            ref={invitePanelRef}
            tabIndex={-1}
            role="region"
            aria-label={`Invitation link for ${createdPanel.email}`}
            className="mt-6 space-y-3 rounded-2xl border border-line bg-cream/70 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">
                Invitation link for {createdPanel.email}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreatedPanel(null)
                  setCopyStatus('')
                  setCopyError('')
                }}
                className="inline-flex min-h-[36px] items-center rounded-full border border-ink/25 bg-card px-3.5 py-1 text-xs font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Dismiss
              </button>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                aria-label={`Invitation link for ${createdPanel.email}`}
                value={createdPanel.inviteUrl}
                onClick={(event) => event.currentTarget.select()}
                className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 font-mono text-xs text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              />
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Copy
              </button>
            </div>

            {copyStatus && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-semibold text-primary-dark"
              >
                {copyStatus}
              </p>
            )}

            {copyError && (
              <p
                role="alert"
                aria-live="polite"
                className="flex items-center gap-1.5 text-xs font-medium text-ink"
              >
                <AlertIcon className="h-4 w-4 text-primary-dark" />
                <span>{copyError}</span>
              </p>
            )}

            {formatIndianDateTime(createdPanel.expiresAt) && (
              <p className="text-xs text-muted">
                Valid until {formatIndianDateTime(createdPanel.expiresAt)}
              </p>
            )}

            <p className="text-xs leading-relaxed text-ink">
              This link is shown once. Give it only to {createdPanel.email}.
            </p>
          </div>
        )}
      </section>

      {/* Invitations list */}
      <section aria-labelledby="invites-list-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="invites-list-heading"
              className="font-serif text-2xl font-normal text-ink"
            >
              Sent invitations
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {lastLoadedAtMs > 0 && !isLoading && (
              <span className="text-xs text-muted">
                Last updated {formatUpdatedClock(lastLoadedAtMs)}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setCreatedPanel(null)
                setConfirmRevokeId(null)
                setRevokeError('')
                setListStatusNotice('')
                setRefreshTick((tick) => tick + 1)
              }}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter invitations"
        >
          {FILTER_OPTIONS.map((option) => {
            const isSelected = activeFilter === option.id
            return (
              <button
                key={option.id}
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => setActiveFilter(option.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-card text-ink hover:bg-sand/70'
                }`}
              >
                <span>{option.label}</span>
                {fetchState !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      isSelected
                        ? 'bg-card/20 text-white'
                        : 'bg-sand text-muted'
                    }`}
                  >
                    {counts[option.id]}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {listStatusNotice && (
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
            <span>{listStatusNotice}</span>
          </div>
        )}

        {revokeError && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3.5 text-sm text-ink"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
            <span>{revokeError}</span>
          </div>
        )}

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-line bg-card p-6 text-sm text-muted shadow-xs"
          >
            Loading invitations…
          </div>
        )}

        {!isLoading && listError && (
          <div
            role="alert"
            aria-live="polite"
            className="flex flex-col items-start gap-4 rounded-2xl border border-apricot bg-sand/70 p-6 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertIcon className="mt-0.5 h-5 w-5 text-primary-dark" />
              <span>{listError}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshTick((tick) => tick + 1)}
              className="shrink-0 rounded-full border border-ink/25 bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Try again
            </button>
          </div>
        )}

        {!isLoading && !listError && visibleInvites.length === 0 && (
          <div className="rounded-2xl border border-line bg-card p-6 shadow-xs">
            <p className="text-sm font-medium text-ink">
              {activeFilterMeta.emptyTitle}
            </p>
          </div>
        )}

        {!isLoading && !listError && visibleInvites.length > 0 && (
          <ul className="space-y-3" aria-label="Invitations list">
            {visibleInvites.map((invite) => {
              const isPending = invite.status === 'pending'
              const isConfirmOpen = confirmRevokeId === invite.id
              const expiresText = formatIndianDateTime(invite.expiresAt)

              return (
                <li
                  key={invite.id}
                  className="rounded-2xl border border-line bg-card p-5 shadow-xs"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="break-all text-base font-semibold text-ink">
                          {invite.email}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold ${
                            isPending
                              ? 'bg-primary-soft text-primary-dark'
                              : 'bg-sand text-ink'
                          }`}
                        >
                          <StatusIcon status={invite.status} />
                          <span>{STATUS_LABELS[invite.status]}</span>
                        </span>
                      </div>

                      <p className="break-words text-sm text-ink">
                        {ROLE_LABELS[invite.role]} · {invite.hospital}
                      </p>

                      {isPending && expiresText && (
                        <p className="text-xs text-muted">
                          Expires {expiresText}
                        </p>
                      )}
                    </div>

                    {isPending && !isConfirmOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setRevokeError('')
                          setListStatusNotice('')
                          setConfirmRevokeId(invite.id)
                        }}
                        disabled={isRevoking}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-ink/25 bg-cream px-4 py-2 text-xs font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Revoke
                      </button>
                    )}
                  </div>

                  {isPending && isConfirmOpen && (
                    <div
                      ref={revokeConfirmRef}
                      tabIndex={-1}
                      role="region"
                      aria-label="Confirm invitation revocation"
                      className="mt-4 space-y-3 rounded-2xl border border-apricot bg-sand/70 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <p className="text-sm font-medium text-ink">
                        Revoke the invitation for {invite.email}? The link will
                        stop working right away.
                      </p>
                      <div className="flex flex-col gap-2.5 sm:flex-row">
                        <button
                          type="button"
                          onClick={handleConfirmRevoke}
                          disabled={isRevoking}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isRevoking ? 'Revoking…' : 'Yes, revoke'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeId(null)}
                          disabled={isRevoking}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Keep
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
