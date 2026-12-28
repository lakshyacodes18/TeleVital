import type { CaseStatus } from './caseStatus.ts'
import type { ReferralPriority } from './referralOptions.ts'
import type {
  ReferralDoctorInfo,
  ReferralFollowUp,
  ReferralPatientSummary,
  ReferralVitals,
} from './referrals.ts'

export type SpecialistFollowUpInput = {
  dueDate: string
  instruction: string
}

export type SpecialistAdviceInput = {
  diagnosis: string
  prescription: string
  doctorNotes: string
  followUp?: SpecialistFollowUpInput
}

export type SpecialistQueueItem = {
  // Backend uses `id` on /waiting and `_id` on /my and /completed; normalize to `id` here
  id: string
  priority: ReferralPriority
  symptoms: string
  hospital: string | null
  status: CaseStatus
  patient: {
    name?: string
    age?: number
    gender?: string
  } | null
  createdAt?: string
  startedAt?: string
  completedAt?: string
}

export type SpecialistCaseParamedic = {
  _id?: string
  name?: string
  hospital?: string
  phone?: string
}

export type SpecialistCaseDetail = {
  id: string
  status: CaseStatus
  priority: ReferralPriority
  symptoms: string
  redFlags?: string[]
  vitals?: ReferralVitals & { bloodPressure?: string }
  hospital: string | null
  patient: ReferralPatientSummary | null
  paramedic: SpecialistCaseParamedic | null
  doctor: ReferralDoctorInfo | null
  diagnosis?: string | null
  prescription?: string | null
  doctorNotes?: string | null
  followUp?: ReferralFollowUp
  createdAt?: string
  assignedAt?: string
  startedAt?: string
  completedAt?: string
}

export type SpecialistQueueResult =
  | { ok: true; items: SpecialistQueueItem[] }
  | { ok: false; message: string; unauthorized?: boolean }

export type SpecialistCaseResult =
  | { ok: true; consultation: SpecialistCaseDetail }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      notFound?: boolean
    }

export type AcceptCaseResult =
  | { ok: true; message: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      conflict?: boolean
      notFound?: boolean
    }

export type ReleaseReason =
  | 'unavailable'
  | 'outside_expertise'
  | 'accepted_by_mistake'

export type ReleaseCaseResult =
  | { ok: true; message: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      conflict?: boolean
      notFound?: boolean
    }

export type CompleteCaseResult =
  | {
      ok: true
      message: string
      diagnosis: string
      prescription: string
      doctorNotes: string
      followUp?: ReferralFollowUp
      completedAt: string
    }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      conflict?: boolean
      notFound?: boolean
    }

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.'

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

function getErrorMessage(data: Record<string, unknown>): string {
  return typeof data.message === 'string' && data.message
    ? data.message
    : NETWORK_ERROR_MESSAGE
}

function normalizeQueueItem(
  raw: Record<string, unknown>,
  fallbackStatus: CaseStatus
): SpecialistQueueItem {
  const paramedic =
    typeof raw.paramedic === 'object' && raw.paramedic !== null
      ? (raw.paramedic as { hospital?: unknown })
      : null

  const rawPatient =
    typeof raw.patient === 'object' && raw.patient !== null
      ? (raw.patient as Record<string, unknown>)
      : null

  const hospital =
    typeof raw.hospital === 'string' && raw.hospital
      ? raw.hospital
      : typeof paramedic?.hospital === 'string' && paramedic.hospital
        ? paramedic.hospital
        : null

  return {
    id:
      typeof raw.id === 'string'
        ? raw.id
        : typeof raw._id === 'string'
          ? raw._id
          : '',
    priority: raw.priority as ReferralPriority,
    symptoms: typeof raw.symptoms === 'string' ? raw.symptoms : '',
    hospital,
    status:
      typeof raw.status === 'string'
        ? (raw.status as CaseStatus)
        : fallbackStatus,
    patient: rawPatient
      ? {
          name:
            typeof rawPatient.name === 'string' ? rawPatient.name : undefined,
          age: typeof rawPatient.age === 'number' ? rawPatient.age : undefined,
          gender:
            typeof rawPatient.gender === 'string'
              ? rawPatient.gender
              : undefined,
        }
      : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
    startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : undefined,
    completedAt:
      typeof raw.completedAt === 'string' ? raw.completedAt : undefined,
  }
}

function normalizeCaseDetail(
  raw: Record<string, unknown>
): SpecialistCaseDetail {
  const paramedic =
    typeof raw.paramedic === 'object' && raw.paramedic !== null
      ? (raw.paramedic as SpecialistCaseParamedic)
      : null

  const hospital =
    typeof raw.hospital === 'string' && raw.hospital
      ? raw.hospital
      : typeof paramedic?.hospital === 'string' && paramedic.hospital
        ? paramedic.hospital
        : null

  return {
    id:
      typeof raw.id === 'string'
        ? raw.id
        : typeof raw._id === 'string'
          ? raw._id
          : '',
    status: raw.status as CaseStatus,
    priority: raw.priority as ReferralPriority,
    symptoms: typeof raw.symptoms === 'string' ? raw.symptoms : '',
    redFlags: Array.isArray(raw.redFlags)
      ? raw.redFlags.filter((item): item is string => typeof item === 'string')
      : undefined,
    vitals:
      typeof raw.vitals === 'object' && raw.vitals !== null
        ? (raw.vitals as ReferralVitals & { bloodPressure?: string })
        : undefined,
    hospital,
    patient:
      typeof raw.patient === 'object' && raw.patient !== null
        ? (raw.patient as ReferralPatientSummary)
        : null,
    paramedic,
    doctor:
      typeof raw.doctor === 'object' && raw.doctor !== null
        ? (raw.doctor as ReferralDoctorInfo)
        : null,
    diagnosis: typeof raw.diagnosis === 'string' ? raw.diagnosis : null,
    prescription:
      typeof raw.prescription === 'string' ? raw.prescription : null,
    doctorNotes: typeof raw.doctorNotes === 'string' ? raw.doctorNotes : null,
    followUp:
      typeof raw.followUp === 'object' && raw.followUp !== null
        ? (raw.followUp as ReferralFollowUp)
        : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
    assignedAt: typeof raw.assignedAt === 'string' ? raw.assignedAt : undefined,
    startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : undefined,
    completedAt:
      typeof raw.completedAt === 'string' ? raw.completedAt : undefined,
  }
}

async function fetchQueueList(
  url: string,
  listKey: string,
  fallbackStatus: CaseStatus
): Promise<SpecialistQueueResult> {
  try {
    const response = await fetch(url, {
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
      return { ok: false, message: getErrorMessage(parsed.data) }
    }

    const rawItems = Array.isArray(parsed.data[listKey])
      ? (parsed.data[listKey] as Record<string, unknown>[])
      : []

    return {
      ok: true,
      items: rawItems.map((item) => normalizeQueueItem(item, fallbackStatus)),
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Fetches waiting referrals already ranked Critical -> Urgent -> Routine, then oldest first
export function listWaiting(): Promise<SpecialistQueueResult> {
  return fetchQueueList(
    '/api/consultation/waiting',
    'waitingConsultations',
    'Waiting'
  )
}

export function listMyActive(): Promise<SpecialistQueueResult> {
  return fetchQueueList('/api/consultation/my', 'consultations', 'Accepted')
}

export function listMyCompleted(): Promise<SpecialistQueueResult> {
  return fetchQueueList(
    '/api/consultation/completed',
    'consultations',
    'Completed'
  )
}

// Loads a referral for review; 403 means another specialist owns it, 400/404 means missing or invalid id
export async function getSpecialistCase(
  id: string
): Promise<SpecialistCaseResult> {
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

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return {
        ok: false,
        forbidden: response.status === 403,
        notFound: response.status === 400 || response.status === 404,
        message: getErrorMessage(parsed.data),
      }
    }

    const rawConsultation = parsed.data.consultation
    if (typeof rawConsultation !== 'object' || rawConsultation === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return {
      ok: true,
      consultation: normalizeCaseDetail(
        rawConsultation as Record<string, unknown>
      ),
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Atomically claims a waiting referral; 409 means another specialist took it first
export async function acceptCase(id: string): Promise<AcceptCaseResult> {
  try {
    const response = await fetch(
      `/api/consultation/${encodeURIComponent(id)}/accept`,
      {
        method: 'PATCH',
        credentials: 'include',
      }
    )

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return {
        ok: false,
        conflict: response.status === 409,
        notFound: response.status === 400 || response.status === 404,
        message: getErrorMessage(parsed.data),
      }
    }

    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string' && parsed.data.message
          ? parsed.data.message
          : 'Referral accepted.',
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Returns an Accepted case to the Waiting queue with a reason
export async function releaseCase(
  id: string,
  reason: ReleaseReason
): Promise<ReleaseCaseResult> {
  try {
    const response = await fetch(
      `/api/consultation/${encodeURIComponent(id)}/release`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ reason }),
      }
    )

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return {
        ok: false,
        forbidden: response.status === 403,
        conflict: response.status === 409,
        notFound: response.status === 400 || response.status === 404,
        message: getErrorMessage(parsed.data),
      }
    }

    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string' && parsed.data.message
          ? parsed.data.message
          : 'Referral returned to the queue',
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Submits diagnosis, advice/prescription, and optional notes to close the case
export async function completeCase(
  id: string,
  advice: SpecialistAdviceInput
): Promise<CompleteCaseResult> {
  try {
    const response = await fetch(
      `/api/consultation/${encodeURIComponent(id)}/complete`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          diagnosis: advice.diagnosis,
          prescription: advice.prescription,
          doctorNotes: advice.doctorNotes,
          ...(advice.followUp ? { followUp: advice.followUp } : {}),
        }),
      }
    )

    if (response.status === 401) {
      return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return {
        ok: false,
        forbidden: response.status === 403,
        conflict: response.status === 409,
        notFound: response.status === 400 || response.status === 404,
        message: getErrorMessage(parsed.data),
      }
    }

    const rawConsultation =
      typeof parsed.data.consultation === 'object' &&
      parsed.data.consultation !== null
        ? (parsed.data.consultation as Record<string, unknown>)
        : {}

    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string' && parsed.data.message
          ? parsed.data.message
          : 'Advice sent.',
      diagnosis:
        typeof rawConsultation.diagnosis === 'string'
          ? rawConsultation.diagnosis
          : advice.diagnosis.trim(),
      prescription:
        typeof rawConsultation.prescription === 'string'
          ? rawConsultation.prescription
          : advice.prescription.trim(),
      doctorNotes:
        typeof rawConsultation.doctorNotes === 'string'
          ? rawConsultation.doctorNotes
          : advice.doctorNotes.trim(),
      followUp:
        typeof rawConsultation.followUp === 'object' &&
        rawConsultation.followUp !== null
          ? (rawConsultation.followUp as ReferralFollowUp)
          : advice.followUp
            ? {
                requested: true,
                dueDate: advice.followUp.dueDate,
                instruction: advice.followUp.instruction,
                status: 'Open',
                outcome: null,
              }
            : undefined,
      completedAt:
        typeof rawConsultation.completedAt === 'string'
          ? rawConsultation.completedAt
          : new Date().toISOString(),
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
