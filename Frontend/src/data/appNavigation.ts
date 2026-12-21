import type { UserRole } from './auth.ts'

export type AppNavIcon =
  | 'home'
  | 'patients'
  | 'referral'
  | 'cases'
  | 'followups'
  | 'alerts'
  | 'queue'

export type AppNavItem = {
  label: string
  href: string
  icon: AppNavIcon
  // Flip `built` to true as each workspace page is implemented so it turns into a real link
  built: boolean
}

// Single source of truth for Health worker workspace navigation across desktop and mobile bars
export const healthWorkerNavItems: AppNavItem[] = [
  { label: 'Home', href: '/home', icon: 'home', built: true },
  { label: 'Patients', href: '/patients', icon: 'patients', built: true },
  {
    label: 'New referral',
    href: '/referrals/new',
    icon: 'referral',
    built: true,
  },
  { label: 'Cases', href: '/cases', icon: 'cases', built: true },
  { label: 'Follow-ups', href: '/follow-ups', icon: 'followups', built: false },
  { label: 'Alerts', href: '/alerts', icon: 'alerts', built: true },
]

// Single source of truth for Specialist workspace navigation
export const doctorNavItems: AppNavItem[] = [
  { label: 'Queue', href: '/queue', icon: 'queue', built: true },
  { label: 'Alerts', href: '/alerts', icon: 'alerts', built: false },
]

export function getNavItemsForRole(role?: UserRole): AppNavItem[] {
  return role === 'doctor' ? doctorNavItems : healthWorkerNavItems
}
