import type { UserRole } from './auth.ts'

export type InviteDetails = {
  email: string
  role: UserRole
  hospital: string
}

export type CheckInviteResult =
  | { ok: true; invite: InviteDetails }
  | { ok: false; message: string }

export type AcceptInviteRequest = {
  token: string
  name: string
  phone: string
  password: string
}

export type AcceptInviteResult =
  | { ok: true; message: string }
  | { ok: false; message: string }

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

type ParsedResponse =
  | { ok: true; status: number; data: Record<string, unknown> }
  | { ok: false; message: string }

// Parses fetch responses safely so non-JSON proxy errors or offline states yield a single friendly message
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

  return { ok: true, status: response.status, data: data as Record<string, unknown> }
}

function getErrorMessage(data: Record<string, unknown>): string {
  return typeof data.message === 'string' && data.message
    ? data.message
    : NETWORK_ERROR_MESSAGE
}

// Verifies whether an invitation token from the URL is valid, unused, and unexpired
export async function checkInvite(token: string): Promise<CheckInviteResult> {
  try {
    const response = await fetch(`/api/invites/${encodeURIComponent(token)}`, {
      method: 'GET',
      credentials: 'include',
    })

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: getErrorMessage(parsed.data) }
    }

    const invite = parsed.data.invite
    if (typeof invite === 'object' && invite !== null) {
      return { ok: true, invite: invite as InviteDetails }
    }

    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Submits the user's name, mobile number, and password to claim the invite; email/role/hospital stay server-side
export async function acceptInvite(
  payload: AcceptInviteRequest
): Promise<AcceptInviteResult> {
  try {
    const response = await fetch('/api/invites/accept', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        token: payload.token,
        name: payload.name,
        phone: payload.phone,
        password: payload.password,
      }),
    })

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: getErrorMessage(parsed.data) }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Account created. You can log in now.'

    return { ok: true, message }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
