import type { ReactNode } from 'react'
import { Navigate, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext.tsx'
import { AlertsProvider } from './alerts/AlertsContext.tsx'
import { ProtectedRoute } from './auth/ProtectedRoute.tsx'
import { AppShell } from './components/app/AppShell.tsx'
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

// Top-level routing configuration for TeleVital
function App() {
  return (
    <AuthProvider>
      <AlertsProvider>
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
          {/* Catch-all route renders the friendly 404 page for unhandled paths */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AlertsProvider>
    </AuthProvider>
  )
}

export default App
