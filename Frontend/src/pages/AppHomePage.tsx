import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.tsx'
import { AppShell } from '../components/app/AppShell.tsx'
import { HealthWorkerHome } from './HealthWorkerHome.tsx'
import { usePageTitle } from '../hooks/usePageTitle.ts'

export default function AppHomePage() {
  usePageTitle('Home · TeleVital')
  const { user } = useAuth()

  if (!user) {
    return null
  }

  // Specialists land directly on the Referral queue workspace
  if (user.role === 'doctor') {
    return <Navigate to="/queue" replace />
  }

  return (
    <AppShell>
      <HealthWorkerHome user={user} />
    </AppShell>
  )
}
