import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext.tsx'
import { getHomePathForRole } from '../../data/auth.ts'
import {
  getNavItemsForRole,
  type AppNavIcon,
  type AppNavItem,
} from '../../data/appNavigation.ts'
import { Logo } from '../Logo.tsx'
import { AlertBell } from './AlertBell.tsx'
import { OfflineBanner } from './OfflineBanner.tsx'

function NavItemIcon({
  icon,
  className = 'h-5 w-5',
}: {
  icon: AppNavIcon
  className?: string
}) {
  switch (icon) {
    case 'home':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75"
          />
        </svg>
      )
    case 'patients':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
          />
        </svg>
      )
    case 'referral':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      )
    case 'cases':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z"
          />
        </svg>
      )
    case 'followups':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
          />
        </svg>
      )
    case 'queue':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z"
          />
        </svg>
      )
    case 'staff':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
          />
        </svg>
      )
    case 'invites':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
          />
        </svg>
      )
    case 'alerts':
      return (
        <svg
          className={className}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth="1.75"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>
      )
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const navItems: AppNavItem[] = getNavItemsForRole(user?.role)
  const homePath = getHomePathForRole(user?.role)

  const handleLogout = async () => {
    if (isLoggingOut) return
    setLogoutError('')
    setIsLoggingOut(true)
    const result = await signOut('manual')
    setIsLoggingOut(false)

    if (!result.ok) {
      setLogoutError(result.message)
      return
    }

    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      {/* Top signed-in app header */}
      <header className="sticky top-0 z-40 border-b border-line bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Logo to={homePath} className="shrink-0 text-2xl sm:text-3xl" />

          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            {/* User name and hospital shrink cleanly on narrow phone screens */}
            <div className="min-w-0 text-right">
              <p className="truncate text-sm font-semibold text-ink">
                {user?.name}
              </p>
              <p className="truncate text-xs text-muted">{user?.hospital}</p>
            </div>

            {user?.role === 'paramedic' && <AlertBell />}

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="shrink-0 rounded-full border border-ink/25 bg-cream px-4 py-2 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </div>

        {/* Desktop navigation row directly under the header */}
        <nav
          aria-label="Workspace navigation"
          className="hidden border-t border-line/70 bg-cream/60 md:block"
        >
          <ul className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-2 lg:px-8">
            {navItems.map((item) => {
              const isActive =
                location.pathname === item.href ||
                (item.href !== '/home' &&
                  item.href !== '/admin' &&
                  location.pathname.startsWith(`${item.href}/`))

              if (!item.built) {
                return (
                  <li key={item.label}>
                    {/* Unbuilt sections stay non-interactive spans with aria-disabled so users never hit 404s */}
                    <span
                      aria-disabled="true"
                      className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium text-muted/80"
                    >
                      <NavItemIcon icon={item.icon} className="h-4 w-4" />
                      <span>{item.label}</span>
                      <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-control">
                        Soon
                      </span>
                    </span>
                  </li>
                )
              }

              return (
                <li key={item.label}>
                  <Link
                    to={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      isActive
                        ? 'bg-primary-soft text-primary-dark font-semibold'
                        : 'text-ink hover:bg-sand/70'
                    }`}
                  >
                    <NavItemIcon icon={item.icon} className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </header>

      <OfflineBanner />

      {/* Main page content; extra bottom padding prevents the fixed mobile bar from hiding content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pt-8 md:pb-12 lg:px-8">
        {logoutError && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-apricot bg-sand/70 px-4 py-3 text-sm text-ink"
          >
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
            <span>{logoutError}</span>
          </div>
        )}

        {children}
      </main>

      {/* Quiet footer on desktop; kept clear above mobile nav when visible */}
      <footer className="hidden border-t border-line/60 px-6 py-5 text-center text-xs text-muted md:block">
        © TeleVital
      </footer>

      {/* Fixed bottom navigation bar for phone screens */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur-xs md:hidden"
      >
        <ul className="flex items-stretch px-1 py-1.5">
          {navItems.map((item) => {
            const isActive =
              location.pathname === item.href ||
              (item.href !== '/home' &&
                item.href !== '/admin' &&
                location.pathname.startsWith(`${item.href}/`))

            if (!item.built) {
              return (
                <li key={item.label} className="min-w-0 flex-1">
                  <span
                    aria-disabled="true"
                    className="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-center text-muted/80"
                  >
                    <NavItemIcon icon={item.icon} className="h-5 w-5 shrink-0" />
                    <span className="max-w-full truncate text-[10px] font-medium leading-tight">
                      {item.label}
                    </span>
                    <span className="rounded-full bg-sand px-1.5 py-px text-[9px] font-medium leading-tight text-control">
                      Soon
                    </span>
                  </span>
                </li>
              )
            }

            return (
              <li key={item.label} className="min-w-0 flex-1">
                <Link
                  to={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex h-full flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isActive
                      ? 'bg-primary-soft/80 text-primary-dark font-semibold'
                      : 'text-ink hover:bg-sand/60'
                  }`}
                >
                  <NavItemIcon icon={item.icon} className="h-5 w-5 shrink-0" />
                  <span className="max-w-full truncate text-[10px] font-medium leading-tight">
                    {item.label}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
