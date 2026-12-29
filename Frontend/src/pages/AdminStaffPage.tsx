import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext.tsx'
import {
  createResetLink,
  listUsers,
  setUserActive,
  type AdminUser,
} from '../data/admin.ts'
import type { UserRole } from '../data/auth.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

type StaffFilter = 'all' | 'active' | 'inactive'

const ROLE_LABELS: Record<UserRole, string> = {
  paramedic: 'Health worker',
  doctor: 'Specialist doctor',
  admin: 'Administrator',
}

const FILTER_OPTIONS: {
  id: StaffFilter
  label: string
  emptyTitle: string
}[] = [
  { id: 'all', label: 'All', emptyTitle: 'No staff accounts found' },
  { id: 'active', label: 'Active', emptyTitle: 'No active staff accounts' },
  {
    id: 'inactive',
    label: 'Inactive',
    emptyTitle: 'No inactive staff accounts',
  },
]

function formatUpdatedClock(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
  }).format(new Date(ms))
}

function formatIndianDateTime(isoDate?: string): string {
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

type FetchState = {
  tick: number
  users: AdminUser[]
  error: string
  lastLoadedAtMs: number
}

type PendingStatusConfirm = {
  userId: string
  userName: string
  nextActive: boolean
}

type ResetLinkPanelState = {
  userId: string
  userName: string
  resetUrl: string
  expiresAt: string
}

export default function AdminStaffPage() {
  usePageTitle('Staff · TeleVital')
  const { user: currentUser, signOut } = useAuth()

  const [searchText, setSearchText] = useState('')
  const [activeFilter, setActiveFilter] = useState<StaffFilter>('all')
  const [refreshTick, setRefreshTick] = useState(0)
  const [fetchState, setFetchState] = useState<FetchState | null>(null)

  const [pendingConfirm, setPendingConfirm] =
    useState<PendingStatusConfirm | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({})
  const [statusNotice, setStatusNotice] = useState('')

  const [creatingLinkForId, setCreatingLinkForId] = useState<string | null>(
    null
  )
  const [activeResetPanel, setActiveResetPanel] =
    useState<ResetLinkPanelState | null>(null)
  const [copyStatus, setCopyStatus] = useState('')
  const [copyError, setCopyError] = useState('')

  const confirmRegionRef = useRef<HTMLDivElement>(null)
  const linkPanelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let isCancelled = false

    listUsers().then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setFetchState({
          tick: refreshTick,
          users: [],
          error: result.message,
          lastLoadedAtMs: Date.now(),
        })
        return
      }

      setFetchState({
        tick: refreshTick,
        users: result.users,
        error: '',
        lastLoadedAtMs: Date.now(),
      })
    })

    return () => {
      isCancelled = true
    }
  }, [refreshTick, signOut])

  useEffect(() => {
    if (pendingConfirm) {
      confirmRegionRef.current?.focus()
    }
  }, [pendingConfirm])

  useEffect(() => {
    if (activeResetPanel) {
      linkPanelRef.current?.focus()
    }
  }, [activeResetPanel])

  const isLoading = fetchState === null || fetchState.tick !== refreshTick
  const errorMessage = !isLoading ? (fetchState?.error ?? '') : ''
  const allUsers = fetchState?.users ?? []
  const lastLoadedAtMs = fetchState?.lastLoadedAtMs ?? 0

  const counts: Record<StaffFilter, number> = {
    all: allUsers.length,
    active: allUsers.filter((u) => u.isActive).length,
    inactive: allUsers.filter((u) => !u.isActive).length,
  }

  const trimmedQuery = searchText.trim().toLowerCase()
  const visibleUsers = allUsers.filter((person) => {
    if (activeFilter === 'active' && !person.isActive) return false
    if (activeFilter === 'inactive' && person.isActive) return false
    if (!trimmedQuery) return true
    return (
      person.name.toLowerCase().includes(trimmedQuery) ||
      person.email.toLowerCase().includes(trimmedQuery)
    )
  })

  const activeFilterMeta =
    FILTER_OPTIONS.find((option) => option.id === activeFilter) ??
    FILTER_OPTIONS[0]

  const handleRefresh = () => {
    // Refresh clears any displayed one-time reset link from memory
    setActiveResetPanel(null)
    setPendingConfirm(null)
    setCardErrors({})
    setStatusNotice('')
    setRefreshTick((tick) => tick + 1)
  }

  const handleConfirmStatusChange = async () => {
    if (!pendingConfirm || isUpdatingStatus) return

    const { userId, userName, nextActive } = pendingConfirm
    setIsUpdatingStatus(true)
    setCardErrors((prev) => ({ ...prev, [userId]: '' }))
    setStatusNotice('')

    const result = await setUserActive(userId, nextActive)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setIsUpdatingStatus(false)
      setPendingConfirm(null)
      setCardErrors((prev) => ({ ...prev, [userId]: result.message }))
      return
    }

    setIsUpdatingStatus(false)
    setPendingConfirm(null)
    setFetchState((prev) =>
      prev
        ? {
            ...prev,
            users: prev.users.map((u) => (u.id === userId ? result.user : u)),
          }
        : prev
    )

    if (!nextActive && activeResetPanel?.userId === userId) {
      setActiveResetPanel(null)
    }

    setStatusNotice(
      nextActive ? `${userName} reactivated.` : `${userName} deactivated.`
    )
  }

  const handleCreateResetLink = async (person: AdminUser) => {
    if (creatingLinkForId || !person.isActive) return

    setCreatingLinkForId(person.id)
    setCardErrors((prev) => ({ ...prev, [person.id]: '' }))
    setCopyStatus('')
    setCopyError('')

    const result = await createResetLink(person.id)

    if (!result.ok) {
      if (result.unauthorized) {
        await signOut()
        return
      }
      setCreatingLinkForId(null)
      setCardErrors((prev) => ({ ...prev, [person.id]: result.message }))
      return
    }

    setCreatingLinkForId(null)
    setActiveResetPanel({
      userId: person.id,
      userName: person.name,
      resetUrl: result.resetUrl,
      expiresAt: result.expiresAt,
    })
  }

  const handleCopyResetLink = async () => {
    if (!activeResetPanel) return
    setCopyStatus('')
    setCopyError('')

    try {
      await navigator.clipboard.writeText(activeResetPanel.resetUrl)
      setCopyStatus('Copied')
    } catch {
      setCopyError('Select the link and copy it manually')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header row with title, last updated time, and Refresh button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
            Staff
          </h1>
          {currentUser?.hospital && (
            <p className="mt-1 text-sm text-muted">{currentUser.hospital}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {lastLoadedAtMs > 0 && !isLoading && (
            <span className="text-xs text-muted">
              Last updated {formatUpdatedClock(lastLoadedAtMs)}
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Client-side search box */}
      <div>
        <label
          htmlFor="staff-search"
          className="block text-sm font-medium text-ink"
        >
          Search by name or email
        </label>
        <input
          id="staff-search"
          type="search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Type a name or email address"
          className="mt-1.5 w-full rounded-xl border border-line bg-card px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:max-w-md"
        />
      </div>

      {/* Filter pills: All / Active / Inactive */}
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter staff"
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

      {statusNotice && (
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
          <span>{statusNotice}</span>
        </div>
      )}

      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-sm text-muted shadow-xs"
        >
          Loading staff…
        </div>
      )}

      {!isLoading && errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-start gap-4 rounded-2xl border border-apricot bg-sand/70 p-6 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertIcon className="mt-0.5 h-5 w-5 text-primary-dark" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="shrink-0 rounded-full border border-ink/25 bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && visibleUsers.length === 0 && (
        <section className="rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h2 className="text-base font-semibold text-ink">
            {trimmedQuery
              ? 'No matching staff found'
              : activeFilterMeta.emptyTitle}
          </h2>
        </section>
      )}

      {!isLoading && !errorMessage && visibleUsers.length > 0 && (
        <ul className="space-y-4" aria-label="Staff list">
          {visibleUsers.map((person) => {
            const isSelf = person.id === currentUser?.id
            const isAdmin = person.role === 'admin'
            const cardError = cardErrors[person.id]
            const isConfirmOpen = pendingConfirm?.userId === person.id
            const isResetOpen = activeResetPanel?.userId === person.id
            const validUntilText = isResetOpen
              ? formatIndianDateTime(activeResetPanel.expiresAt)
              : ''

            return (
              <li
                key={person.id}
                className="rounded-2xl border border-line bg-card p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="min-w-0 break-words text-lg font-semibold text-ink">
                        {person.name}
                      </h2>

                      {/* Status badge using icon + word and neutral colours only */}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold ${
                          person.isActive
                            ? 'bg-primary-soft text-primary-dark'
                            : 'bg-sand text-ink'
                        }`}
                      >
                        {person.isActive ? (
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
                        ) : (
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
                        )}
                        <span>{person.isActive ? 'Active' : 'Inactive'}</span>
                      </span>
                    </div>

                    <p className="break-words text-sm font-medium text-ink">
                      {ROLE_LABELS[person.role]} · {person.hospital}
                    </p>
                    <p className="break-all text-sm text-muted">
                      {person.email}
                    </p>
                  </div>

                  {/* Actions column */}
                  <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                    {isSelf ? (
                      <span className="rounded-full border border-line bg-sand px-3 py-1 text-xs font-semibold text-ink">
                        You
                      </span>
                    ) : isAdmin ? (
                      <span className="text-xs font-medium text-muted">
                        Administrator account
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setCardErrors((prev) => ({
                              ...prev,
                              [person.id]: '',
                            }))
                            setStatusNotice('')
                            setPendingConfirm({
                              userId: person.id,
                              userName: person.name,
                              nextActive: !person.isActive,
                            })
                          }}
                          disabled={
                            isUpdatingStatus ||
                            creatingLinkForId === person.id
                          }
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-cream px-4 py-2 text-xs font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {person.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCreateResetLink(person)}
                          disabled={
                            !person.isActive ||
                            creatingLinkForId === person.id ||
                            isUpdatingStatus
                          }
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {creatingLinkForId === person.id
                            ? 'Creating…'
                            : 'Create reset link'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Card-level error (including 409 open accepted cases on deactivate) */}
                {cardError && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="mt-4 flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
                  >
                    <AlertIcon className="mt-0.5 h-4 w-4 text-primary-dark" />
                    <span>{cardError}</span>
                  </div>
                )}

                {/* Inline deactivate/reactivate confirmation */}
                {isConfirmOpen && pendingConfirm && (
                  <div
                    ref={confirmRegionRef}
                    tabIndex={-1}
                    role="region"
                    aria-label="Confirm status change"
                    className="mt-4 space-y-3 rounded-2xl border border-apricot bg-sand/70 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <p className="text-sm font-medium text-ink">
                      {pendingConfirm.nextActive
                        ? `Reactivate ${person.name}?`
                        : `Deactivate ${person.name}? They will be signed out and can't log in until reactivated.`}
                    </p>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={handleConfirmStatusChange}
                        disabled={isUpdatingStatus}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isUpdatingStatus
                          ? 'Saving…'
                          : pendingConfirm.nextActive
                            ? 'Yes, reactivate'
                            : 'Yes, deactivate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        disabled={isUpdatingStatus}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-card px-5 py-2 text-sm font-semibold text-ink transition hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                )}

                {/* One-time reset link panel (kept in React state only; never stored) */}
                {isResetOpen && activeResetPanel && (
                  <div
                    ref={linkPanelRef}
                    tabIndex={-1}
                    role="region"
                    aria-label={`Reset link for ${activeResetPanel.userName}`}
                    className="mt-4 space-y-3 rounded-2xl border border-line bg-cream/70 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">
                        Reset link for {activeResetPanel.userName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveResetPanel(null)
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
                        aria-label={`Reset link for ${activeResetPanel.userName}`}
                        value={activeResetPanel.resetUrl}
                        onClick={(event) => event.currentTarget.select()}
                        className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 font-mono text-xs text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      />
                      <button
                        type="button"
                        onClick={handleCopyResetLink}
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

                    {validUntilText && (
                      <p className="text-xs text-muted">
                        Valid until {validUntilText}
                      </p>
                    )}

                    <p className="text-xs leading-relaxed text-ink">
                      This link is shown once. Give it only to{' '}
                      {activeResetPanel.userName}. When used, it signs them out
                      everywhere.
                    </p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
