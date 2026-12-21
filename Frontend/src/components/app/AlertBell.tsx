import { Link } from 'react-router-dom'
import { useAlerts } from '../../alerts/AlertsContext.tsx'

export function AlertBell() {
  const { unreadCount } = useAlerts()

  const badgeText = unreadCount > 9 ? '9+' : String(unreadCount)
  const accessibleLabel =
    unreadCount > 0 ? `Alerts, ${unreadCount} unread` : 'Alerts'

  return (
    <Link
      to="/alerts"
      aria-label={accessibleLabel}
      className="relative inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-line bg-cream text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="1.85"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
        />
      </svg>

      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 inline-flex min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white"
        >
          {badgeText}
        </span>
      )}
    </Link>
  )
}
