import type { ReferralPriority, VitalKey } from './referralOptions.ts'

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

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.'

const ACTIVE_REFERRAL_BACKEND_MESSAGE =
  'Patient already has an active consultation'

const ACTIVE_REFERRAL_FRIENDLY_MESSAGE =
  'This patient already has an active referral waiting for or under specialist review. You can only send a new referral after the current one is finished or cancelled.'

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

    let data: unknown = null
    try {
      data = await response.json()
    } catch {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    if (typeof data !== 'object' || data === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    const record = data as Record<string, unknown>

    if (!response.ok) {
      return { ok: false, message: mapServerErrorMessage(record.message) }
    }

    const consultation = record.consultation
    if (typeof consultation !== 'object' || consultation === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    const message =
      typeof record.message === 'string' && record.message
        ? record.message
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
