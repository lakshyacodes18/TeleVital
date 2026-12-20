export type PatientGender = 'Male' | 'Female' | 'Other'

export type ConsentBasis = 'patient' | 'family' | 'emergency'

export type Patient = {
  _id: string
  name: string
  age: number
  gender: PatientGender
  phone: string
  address?: string
  bloodGroup?: string
  medicalHistory?: string
  abhaNumber?: string
}

export type NewPatientInput = {
  name: string
  age: number
  gender: PatientGender
  phone: string
  address: string
  bloodGroup?: string
  medicalHistory?: string
  abhaNumber?: string
  consentGiven: boolean
  consentBasis: ConsentBasis
}

export type ListPatientsResult =
  | { ok: true; patients: Patient[] }
  | { ok: false; message: string; unauthorized?: boolean }

export type SearchPatientsResult =
  | { ok: true; patients: Patient[] }
  | { ok: false; message: string; unauthorized?: boolean }

export type CreatePatientResult =
  | { ok: true; patient: Patient; message: string }
  | { ok: false; message: string; unauthorized?: boolean }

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

// Loads patients belonging to the signed-in user's hospital
export async function listPatients(): Promise<ListPatientsResult> {
  try {
    const response = await fetch('/api/patient', {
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

    const patients = Array.isArray(parsed.data.patients)
      ? (parsed.data.patients as Patient[])
      : []

    return { ok: true, patients }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Searches up to 10 matching patients within the user's hospital
export async function searchPatients(
  query: string
): Promise<SearchPatientsResult> {
  try {
    const response = await fetch(
      `/api/search?q=${encodeURIComponent(query)}`,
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
      return { ok: false, message: getErrorMessage(parsed.data) }
    }

    const patients = Array.isArray(parsed.data.patients)
      ? (parsed.data.patients as Patient[])
      : []

    return { ok: true, patients }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Registers a patient; hospital, createdBy, and consent timestamp/recorder are set on the server
export async function createPatient(
  input: NewPatientInput
): Promise<CreatePatientResult> {
  try {
    const body: Record<string, unknown> = {
      name: input.name,
      age: input.age,
      gender: input.gender,
      phone: input.phone,
      address: input.address,
      consentGiven: input.consentGiven,
      consentBasis: input.consentBasis,
    }

    if (input.bloodGroup) body.bloodGroup = input.bloodGroup
    if (input.medicalHistory) body.medicalHistory = input.medicalHistory
    if (input.abhaNumber) body.abhaNumber = input.abhaNumber

    const response = await fetch('/api/patient', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(body),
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

    const patient = parsed.data.patient
    if (typeof patient !== 'object' || patient === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Patient created successfully'

    return {
      ok: true,
      patient: patient as Patient,
      message,
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
