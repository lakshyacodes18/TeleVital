import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import {
  listPatients,
  searchPatients,
  type Patient,
} from '../data/patients.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'

type FetchState = {
  query: string
  tick: number
  patients: Patient[]
  error: string
}

export default function PatientsPage() {
  usePageTitle('Patients · TeleVital')
  const { user, signOut } = useAuth()

  const [searchText, setSearchText] = useState('')
  const [retryTick, setRetryTick] = useState(0)
  // Store query & retryTick alongside the response so loading state derives cleanly during render
  const [fetchState, setFetchState] = useState<FetchState | null>(null)

  const trimmedQuery = searchText.trim()

  useEffect(() => {
    let isCancelled = false
    // Wait 300 ms after typing stops so we don't fire a search request on every keystroke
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
        setFetchState({
          query: trimmedQuery,
          tick: retryTick,
          patients: [],
          error: result.message,
        })
        return
      }

      setFetchState({
        query: trimmedQuery,
        tick: retryTick,
        patients: result.patients,
        error: '',
      })
    }, delay)

    return () => {
      isCancelled = true
      window.clearTimeout(timerId)
    }
  }, [trimmedQuery, retryTick, signOut])

  const isLoading =
    fetchState === null ||
    fetchState.query !== trimmedQuery ||
    fetchState.tick !== retryTick

  const errorMessage = !isLoading ? fetchState.error : ''
  const patients = !isLoading ? fetchState.patients : []

  return (
    <div className="space-y-6">
      {/* Header row with title, hospital subtitle, and primary register pill */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
            Patients
          </h1>
          <p className="mt-1 text-base text-muted">{user?.hospital}</p>
        </div>

        <Link
          to="/patients/new"
          className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Register a patient
        </Link>
      </div>

      {/* Search bar */}
      <div className="rounded-2xl border border-line bg-card p-4 shadow-xs sm:p-5">
        <label
          htmlFor="patient-search"
          className="block text-sm font-medium text-ink"
        >
          Search by name or phone
        </label>
        <input
          id="patient-search"
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Type a name or mobile number"
          className="mt-1.5 w-full rounded-xl border border-line bg-cream/40 px-4 py-3 text-base text-ink placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
        {trimmedQuery && (
          <p className="mt-2 text-xs text-muted">Showing up to 10 matches</p>
        )}
      </div>

      {/* Loading state */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs"
        >
          <p className="text-base text-ink">
            {trimmedQuery ? 'Searching patients…' : 'Loading patients…'}
          </p>
        </div>
      )}

      {/* Error state */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-2xl border border-line bg-card p-6 shadow-xs"
        >
          <div className="flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3.5 text-sm text-ink">
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-primary-dark"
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
            <span>{errorMessage}</span>
          </div>

          <button
            type="button"
            onClick={() => setRetryTick((prev) => prev + 1)}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty list when no search query is entered */}
      {!isLoading && !errorMessage && !trimmedQuery && patients.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8">
          <p className="text-base text-ink">No patients registered yet</p>
          <Link
            to="/patients/new"
            className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Register a patient
          </Link>
        </div>
      )}

      {/* No search matches */}
      {!isLoading && !errorMessage && trimmedQuery && patients.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8">
          <p className="text-base text-ink">
            No patient found. Check the spelling, or register a new patient.
          </p>
          <Link
            to="/patients/new"
            className="mt-4 inline-flex items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Register a patient
          </Link>
        </div>
      )}

      {/* Patient result cards */}
      {!isLoading && !errorMessage && patients.length > 0 && (
        <ul aria-label="Registered patients" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {patients.map((patient) => (
            <li key={patient._id}>
              <Link
                to={`/patients/${patient._id}`}
                className="block h-full rounded-2xl border border-line bg-card p-5 shadow-xs transition hover:border-primary/50 hover:bg-sand/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <h2 className="min-w-0 break-words font-serif text-xl font-normal text-ink">
                  {patient.name}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {patient.age}, {patient.gender}
                </p>
                <p className="mt-3 text-sm font-medium text-ink">
                  {patient.phone}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
