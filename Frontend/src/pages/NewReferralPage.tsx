import { Link, useSearchParams } from 'react-router-dom'
import { ReferralForm } from '../components/app/ReferralForm.tsx'
import { usePageTitle } from '../hooks/usePageTitle.ts'

export default function NewReferralPage() {
  usePageTitle('New referral · TeleVital')
  const [searchParams] = useSearchParams()
  const initialPatientId = searchParams.get('patient')?.trim() ?? ''

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to={initialPatientId ? `/patients/${initialPatientId}` : '/patients'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">←</span>
          <span>{initialPatientId ? 'Back to patient' : 'Patients'}</span>
        </Link>
        <h1 className="mt-2 font-serif text-3xl font-normal text-ink sm:text-4xl">
          New referral
        </h1>
      </div>

      <ReferralForm
        key={initialPatientId || 'search'}
        initialPatientId={initialPatientId}
      />
    </div>
  )
}
