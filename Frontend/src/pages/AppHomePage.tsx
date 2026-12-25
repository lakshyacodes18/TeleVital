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

  // Redirect non-paramedic roles straight to their own workspace home
  if (user.role === 'doctor') {
    return <Navigate to="/queue" replace />
  }

  if (user.role === 'admin') {
    return <Navigate to="/admin" replace />
  }

  if (user.role !== 'paramedic') {
    return <Navigate to="/" replace />
  }

  return (
    <AppShell>
      <HealthWorkerHome user={user} />
    </AppShell>
  )
}
