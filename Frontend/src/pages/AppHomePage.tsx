import { useAuth } from '../auth/AuthContext.tsx'
import { AppShell } from '../components/app/AppShell.tsx'
import { HealthWorkerHome } from './HealthWorkerHome.tsx'

export default function AppHomePage() {
  const { user } = useAuth()

  if (!user) {
    return null
  }

  return (
    <AppShell>
      {user.role === 'paramedic' ? (
        <HealthWorkerHome user={user} />
      ) : (
        <section className="mx-auto max-w-xl rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h1 className="font-serif text-3xl font-normal text-ink">
            Hello, {user.name}
          </h1>
          <p className="mt-1 text-base text-muted">{user.hospital}</p>
          <p className="mt-5 rounded-xl border border-line bg-sand/70 px-4 py-3 text-base text-ink">
            Specialist workspace is coming soon
          </p>
        </section>
      )}
    </AppShell>
  )
}
