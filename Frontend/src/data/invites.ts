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

import { NETWORK_ERROR_MESSAGE, requestJson } from './request.ts'

function getErrorMessage(data: Record<string, unknown>): string {
  return typeof data.message === 'string' && data.message
    ? data.message
    : NETWORK_ERROR_MESSAGE
}

// Verifies whether an invitation token from the URL is valid, unused, and unexpired
export async function checkInvite(token: string): Promise<CheckInviteResult> {
  const res = await requestJson(`/api/invites/${encodeURIComponent(token)}`, {
    method: 'GET',
    credentials: 'include',
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const invite = res.data.invite
  if (typeof invite === 'object' && invite !== null) {
    return { ok: true, invite: invite as InviteDetails }
  }

  return { ok: false, message: NETWORK_ERROR_MESSAGE }
}

// Submits the user's name, mobile number, and password to claim the invite; email/role/hospital stay server-side
export async function acceptInvite(
  payload: AcceptInviteRequest
): Promise<AcceptInviteResult> {
  const res = await requestJson('/api/invites/accept', {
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

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const message =
    typeof res.data.message === 'string' && res.data.message
      ? res.data.message
      : 'Account created. You can log in now.'

  return { ok: true, message }
}
