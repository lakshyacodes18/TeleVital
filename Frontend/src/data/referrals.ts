import type { CaseStatus } from './caseStatus.ts'
import type { FollowUpResult } from './followUpOptions.ts'
import type { ReferralPriority, VitalKey } from './referralOptions.ts'

export type FollowUpOutcome = {
  result: FollowUpResult
  note: string
  recordedAt: string | null
  recordedBy?: string | null
}

export type ReferralFollowUp = {
  requested: boolean
  dueDate?: string | null
  instruction?: string
  status?: 'Open' | 'Done' | null
  outcome?: FollowUpOutcome | null
}

export type FollowUpItem = {
  id: string
  patient: {
    id: string
    name: string
    age?: number
    gender?: string
    phone?: string
  } | null
  priority: ReferralPriority
  followUp: {
    dueDate: string | null
    instruction: string
    status: 'Open' | 'Done'
    outcome: FollowUpOutcome | null
  }
  completedAt: string
  doctor: { name: string } | null
}

export type ListFollowUpsResult =
  | { ok: true; followUps: FollowUpItem[] }
  | { ok: false; message: string; unauthorized?: boolean }

export type RecordFollowUpResult =
  | { ok: true; message: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      notFound?: boolean
    }

export type ReferralVitals = Partial<Record<VitalKey, number>>

export type NewReferralInput = {
  patient: string
  symptoms: string
  priority: ReferralPriority
  redFlags: string[]
  vitals: ReferralVitals
}

export type CreatedReferral = {
  _id: string
  patient: string
  priority: ReferralPriority
  status: string
  createdAt?: string
}

export type CreateReferralResult =
  | { ok: true; referral: CreatedReferral; message: string }
  | { ok: false; message: string; unauthorized?: boolean }

export type ReferralPatientSummary = {
  _id: string
  name: string
  age?: number
  gender?: string
  phone?: string
  address?: string
  bloodGroup?: string
}

export type ReferralDoctorInfo = {
  _id?: string
  name: string
  hospital?: string
  specialization?: string
  phone?: string
}

export type ReferralRecord = {
  _id: string
  patient: ReferralPatientSummary | null
  symptoms: string
  vitals?: ReferralVitals & { bloodPressure?: string }
  priority: ReferralPriority
  hospital?: string
  redFlags?: string[]
  doctor: ReferralDoctorInfo | null
  status: CaseStatus
  diagnosis?: string | null
  prescription?: string | null
  doctorNotes?: string | null
  followUp?: ReferralFollowUp
  createdAt: string
  assignedAt?: string
  startedAt?: string
  completedAt?: string
  cancelledAt?: string
}

export type ListReferralsResult =
  | { ok: true; referrals: ReferralRecord[] }
  | { ok: false; message: string; unauthorized?: boolean }

export type ReferralDetailResult =
  | { ok: true; referral: ReferralRecord }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      notFound?: boolean
    }

export type CancelReferralResult =
  | { ok: true; message: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      notFound?: boolean
      conflict?: boolean
    }

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.'

const ACTIVE_REFERRAL_BACKEND_MESSAGE =
  'Patient already has an active consultation'

const ACTIVE_REFERRAL_FRIENDLY_MESSAGE =
  'This patient already has an active referral waiting for or under specialist review. You can only send a new referral after the current one is finished or cancelled.'

const CANCEL_CONFLICT_MESSAGE =
  'This referral can no longer be cancelled, it may already be taken by a specialist.'

type ParsedResponse =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; message: string }

async function parseJsonResponse(response: Response): Promise<ParsedResponse> {
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  if (typeof data !== 'object' || data === null) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  return { ok: true, data: data as Record<string, unknown> }
}

function mapServerErrorMessage(rawMessage: unknown): string {
  if (typeof rawMessage !== 'string' || !rawMessage) {
    return NETWORK_ERROR_MESSAGE
  }

  if (rawMessage === ACTIVE_REFERRAL_BACKEND_MESSAGE) {
    return ACTIVE_REFERRAL_FRIENDLY_MESSAGE
  }

  return rawMessage
}

// Sends a new referral to POST /api/consultation; never includes hospital, createdBy, or patient details beyond patient id
export async function createReferral(
  input: NewReferralInput
): Promise<CreateReferralResult> {
  try {
    const response = await fetch('/api/consultation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        patient: input.patient,
        symptoms: input.symptoms,
        priority: input.priority,
        redFlags: input.redFlags,
        vitals: input.vitals,
      }),
    })

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: mapServerErrorMessage(parsed.data.message) }
    }

    const consultation = parsed.data.consultation
    if (typeof consultation !== 'object' || consultation === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Consultation created successfully'

    return {
      ok: true,
      referral: consultation as CreatedReferral,
      message,
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Lists all referrals belonging to the health worker's hospital
export async function listMyReferrals(): Promise<ListReferralsResult> {
  try {
    const response = await fetch('/api/consultation/my-created', {
      method: 'GET',
      credentials: 'include',
    })

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: mapServerErrorMessage(parsed.data.message) }
    }

    const referrals = Array.isArray(parsed.data.consultations)
      ? (parsed.data.consultations as ReferralRecord[])
      : []

    return { ok: true, referrals }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Fetches one case by ID; malformed IDs are treated as not found to match the backend's ObjectId guard
export async function getReferral(id: string): Promise<ReferralDetailResult> {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    return { ok: false, notFound: true, message: "We can't find this case." }
  }

  try {
    const response = await fetch(
      `/api/consultation/${encodeURIComponent(id)}`,
      {
        method: 'GET',
        credentials: 'include',
      }
    )

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    if (response.status === 404 || response.status === 403) {
      return {
        ok: false,
        notFound: true,
        message: "We can't find this case.",
      }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: mapServerErrorMessage(parsed.data.message) }
    }

    const consultation = parsed.data.consultation
    if (typeof consultation !== 'object' || consultation === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return { ok: true, referral: consultation as ReferralRecord }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Atomically cancels a Waiting referral; 404 means it was already accepted or no longer cancellable
export async function cancelReferral(
  id: string
): Promise<CancelReferralResult> {
  try {
    const response = await fetch(
      `/api/consultation/${encodeURIComponent(id)}/cancel`,
      {
        method: 'PATCH',
        credentials: 'include',
      }
    )

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    if (response.status === 404) {
      return {
        ok: false,
        notFound: true,
        message: CANCEL_CONFLICT_MESSAGE,
      }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return {
        ok: false,
        conflict: response.status === 409,
        message: mapServerErrorMessage(parsed.data.message),
      }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Referral cancelled.'

    return { ok: true, message }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Fetches hospital follow-ups ordered Open (dueDate asc) then Done (newest first) by the backend
export async function listFollowUps(): Promise<ListFollowUpsResult> {
  try {
    const response = await fetch('/api/consultation/follow-ups', {
      method: 'GET',
      credentials: 'include',
    })

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: mapServerErrorMessage(parsed.data.message) }
    }

    const followUps = Array.isArray(parsed.data.followUps)
      ? (parsed.data.followUps as FollowUpItem[])
      : []

    return { ok: true, followUps }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Records a health worker's follow-up check outcome; 404 means already recorded
export async function recordFollowUp(
  id: string,
  input: { result: FollowUpResult; note: string }
): Promise<RecordFollowUpResult> {
  try {
    const response = await fetch(
      `/api/consultation/${encodeURIComponent(id)}/follow-up`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          result: input.result,
          note: input.note,
        }),
      }
    )

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    if (response.status === 404) {
      return {
        ok: false,
        notFound: true,
        message: 'This follow-up has already been recorded.',
      }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: mapServerErrorMessage(parsed.data.message) }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Follow-up recorded.'

    return { ok: true, message }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
