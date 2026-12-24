import { Link } from 'react-router-dom'
import { PatientForm } from '../components/app/PatientForm.tsx'
import { usePageTitle } from '../hooks/usePageTitle.ts'

export default function RegisterPatientPage() {
  usePageTitle('Register patient · TeleVital')
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to="/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">←</span>
          <span>Back to patients</span>
        </Link>
        <h1 className="mt-2 font-serif text-3xl font-normal text-ink sm:text-4xl">
          Register a patient
        </h1>
      </div>

      <PatientForm />
    </div>
  )
}
