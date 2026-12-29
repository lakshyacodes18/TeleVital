import { NETWORK_ERROR_MESSAGE, requestJson } from './request.ts'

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
  consentGiven?: boolean
  consentBasis?: ConsentBasis
  consentRecordedAt?: string
  updatedAt?: string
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

export type UpdatePatientInput = {
  name: string
  age: number
  gender: PatientGender
  phone: string
  address: string
  bloodGroup?: string
  medicalHistory?: string
  abhaNumber?: string
  updatedAt?: string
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

export type PatientResult =
  | { ok: true; patient: Patient; message?: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      notFound?: boolean
      conflict?: boolean
    }

const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.'

function getErrorMessage(data: Record<string, unknown>): string {
  return typeof data.message === 'string' && data.message
    ? data.message
    : NETWORK_ERROR_MESSAGE
}

// Loads patients belonging to the signed-in user's hospital
export async function listPatients(): Promise<ListPatientsResult> {
  const res = await requestJson('/api/patient', {
    method: 'GET',
    credentials: 'include',
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const patients = Array.isArray(res.data.patients)
    ? (res.data.patients as Patient[])
    : []

  return { ok: true, patients }
}

// Searches up to 10 matching patients within the user's hospital
export async function searchPatients(
  query: string
): Promise<SearchPatientsResult> {
  const res = await requestJson(`/api/search?q=${encodeURIComponent(query)}`, {
    method: 'GET',
    credentials: 'include',
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const patients = Array.isArray(res.data.patients)
    ? (res.data.patients as Patient[])
    : []

  return { ok: true, patients }
}

// Registers a patient; hospital, createdBy, and consent timestamp/recorder are set on the server
export async function createPatient(
  input: NewPatientInput
): Promise<CreatePatientResult> {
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

  const res = await requestJson('/api/patient', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const patient = res.data.patient
  if (typeof patient !== 'object' || patient === null) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  const message =
    typeof res.data.message === 'string' && res.data.message
      ? res.data.message
      : 'Patient created successfully'

  return {
    ok: true,
    patient: patient as Patient,
    message,
  }
}

// Fetches one patient record by ID within the signed-in user's hospital
export async function getPatient(id: string): Promise<PatientResult> {
  const res = await requestJson(`/api/patient/${encodeURIComponent(id)}`, {
    method: 'GET',
    credentials: 'include',
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status === 404 || res.status === 400) {
    return {
      ok: false,
      notFound: true,
      message: "We can't find this patient.",
    }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const patient = res.data.patient
  if (typeof patient !== 'object' || patient === null) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  return { ok: true, patient: patient as Patient }
}

// Updates editable patient fields only; hospital, createdBy, and consent fields stay untouched on the server
export async function updatePatient(
  id: string,
  input: UpdatePatientInput
): Promise<PatientResult> {
  const res = await requestJson(`/api/patient/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      name: input.name,
      age: input.age,
      gender: input.gender,
      phone: input.phone,
      address: input.address,
      bloodGroup: input.bloodGroup ?? '',
      medicalHistory: input.medicalHistory ?? '',
      abhaNumber: input.abhaNumber ?? '',
      updatedAt: input.updatedAt ?? '',
    }),
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status === 404) {
    return {
      ok: false,
      notFound: true,
      message: "We can't find this patient.",
    }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      ok: false,
      conflict: res.status === 409,
      message: getErrorMessage(res.data),
    }
  }

  const patient = res.data.patient
  if (typeof patient !== 'object' || patient === null) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  const message =
    typeof res.data.message === 'string' && res.data.message
      ? res.data.message
      : 'Patient updated successfully'

  return { ok: true, patient: patient as Patient, message }
}
