function padTwo(value: number): string {
  return String(value).padStart(2, '0')
}

function formatYmdFromLocalDate(date: Date): string {
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`
}

// Returns the user's current local calendar date as "YYYY-MM-DD"
export function todayLocal(): string {
  return formatYmdFromLocalDate(new Date())
}

// Returns the user's local calendar date shifted by `days` as "YYYY-MM-DD"
export function addDaysLocal(days: number): string {
  const now = new Date()
  const shifted = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days
  )
  return formatYmdFromLocalDate(shifted)
}

export function isValidYmd(dateString: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(year, month - 1, day)

  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  )
}

// Formats "YYYY-MM-DD" as "24 Dec 2026" without shifting via UTC midnight
export function formatDueDate(dateString?: string | null): string {
  if (!dateString) return 'Not set'
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim())
  if (!match) return dateString

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const localDate = new Date(year, month - 1, day)

  if (
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day
  ) {
    return dateString
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(localDate)
}

// Zero-padded YYYY-MM-DD strings compare cleanly in chronological order without timezone conversion
export function isOverdue(dueDate?: string | null): boolean {
  if (!dueDate) return false
  return dueDate < todayLocal()
}
