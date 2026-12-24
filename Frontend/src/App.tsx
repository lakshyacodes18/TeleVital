import type { ReactNode } from 'react'
import { Link, Navigate, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext.tsx'
import { AlertsProvider } from './alerts/AlertsContext.tsx'
import { ProtectedRoute } from './auth/ProtectedRoute.tsx'
import { AppShell } from './components/app/AppShell.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { Logo } from './components/Logo.tsx'
import { usePageTitle } from './hooks/usePageTitle.ts'
import WelcomePage from './pages/WelcomePage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import JoinPage from './pages/JoinPage.tsx'
import AppHomePage from './pages/AppHomePage.tsx'
import PatientsPage from './pages/PatientsPage.tsx'
import RegisterPatientPage from './pages/RegisterPatientPage.tsx'
import PatientProfilePage from './pages/PatientProfilePage.tsx'
import NewReferralPage from './pages/NewReferralPage.tsx'
import CasesPage from './pages/CasesPage.tsx'
import CaseDetailPage from './pages/CaseDetailPage.tsx'
import FollowUpsPage from './pages/FollowUpsPage.tsx'
import AlertsPage from './pages/AlertsPage.tsx'
import QueuePage from './pages/QueuePage.tsx'
import SpecialistCasePage from './pages/SpecialistCasePage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'

// Restricts Health worker pages so doctor accounts are redirected back to /queue
function HealthWorkerRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth()

  if (user?.role === 'doctor') {
    return <Navigate to="/queue" replace />
  }

  return <AppShell>{children}</AppShell>
}

// Restricts Specialist pages so health worker accounts are redirected back to /home
function DoctorRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth()

  if (user?.role !== 'doctor') {
    return <Navigate to="/home" replace />
  }

  return <AppShell>{children}</AppShell>
}

// Signed-in 404 screen inside ProtectedRoute and AppShell with role-appropriate home links
function SignedInNotFound() {
  const { user } = useAuth()
  usePageTitle('Page not found · TeleVital')

  const isDoctor = user?.role === 'doctor'
  const homePath = isDoctor ? '/queue' : '/home'
  const homeLabel = isDoctor ? 'Go to queue' : 'Go to home'

  return (
    <AppShell>
      <div className="mx-auto max-w-xl py-8 text-center">
        <div className="rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
          <h1 className="font-serif text-3xl font-normal text-ink">
            We can&apos;t find that page.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Check the web address, or return to your workspace.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={homePath}
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {homeLabel}
            </Link>
            {!isDoctor && (
              <Link
                to="/patients"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Patients
              </Link>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  )
}

// Chooses between the signed-in workspace 404 and the public 404 without redirecting guests to /login
function CatchAllNotFound() {
  const { status } = useAuth()

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen flex-col bg-cream text-ink">
        <header className="px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <Logo />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
          >
            <p className="text-base text-ink">Checking your session…</p>
          </div>
        </main>
        <footer className="px-5 py-6 text-center text-xs text-muted">
          © TeleVital
        </footer>
      </div>
    )
  }

  if (status === 'signedIn') {
    return (
      <ProtectedRoute>
        <SignedInNotFound />
      </ProtectedRoute>
    )
  }

  return <NotFoundPage />
}

// Top-level routing configuration for TeleVital
function App() {
  return (
    <AuthProvider>
      <AlertsProvider>
        <ErrorBoundary>
          <Routes>
          {/* Root route and in-page clean URL routes without hash */}
          <Route path="/" element={<WelcomePage />} />
          <Route path="/how" element={<WelcomePage />} />
          <Route path="/people" element={<WelcomePage />} />
          <Route path="/faq" element={<WelcomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route
            path="/home"
            element={
              <ProtectedRoute>
                <AppHomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patients"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <PatientsPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/patients/new"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <RegisterPatientPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/patients/:id"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <PatientProfilePage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/referrals/new"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <NewReferralPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/cases"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <CasesPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/cases/:id"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <CaseDetailPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/follow-ups"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <FollowUpsPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/alerts"
            element={
              <ProtectedRoute>
                <HealthWorkerRoute>
                  <AlertsPage />
                </HealthWorkerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/queue"
            element={
              <ProtectedRoute>
                <DoctorRoute>
                  <QueuePage />
                </DoctorRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/queue/:id"
            element={
              <ProtectedRoute>
                <DoctorRoute>
                  <SpecialistCasePage />
                </DoctorRoute>
              </ProtectedRoute>
            }
          />
          {/* Catch-all route shows workspace 404 when signed in or public 404 when signed out */}
          <Route path="*" element={<CatchAllNotFound />} />
        </Routes>
        </ErrorBoundary>
      </AlertsProvider>
    </AuthProvider>
  )
}

export default App
