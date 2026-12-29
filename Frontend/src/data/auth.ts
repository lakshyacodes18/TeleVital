export type UserRole = 'paramedic' | 'doctor' | 'admin'

export function getHomePathForRole(role?: UserRole): string {
  switch (role) {
    case 'doctor':
      return '/queue'
    case 'admin':
      return '/admin'
    case 'paramedic':
      return '/home'
    default:
      return '/'
  }
}

export type AuthUser = {
  id: string
  name: string
  email: string
  role: UserRole
  hospital: string
}

export type LoginRequest = {
  email: string
  password: string
  keepSignedIn: boolean
}

// Discriminated union lets callers check `result.ok` instead of catching thrown errors
export type LoginResult =
  | { ok: true; user: AuthUser }
  | { ok: false; message: string }

export type GetCurrentUserResult =
  | { status: 'signedIn'; user: AuthUser }
  | { status: 'signedOut' }
  | { status: 'error'; message: string; forbidden?: boolean }

export type LogoutResult =
  | { ok: true; message: string }
  | { ok: false; message: string }

export type ResetPasswordResult =
  | { ok: true; message: string }
  | { ok: false; message: string; rateLimited?: boolean }

import {
  GET_TIMEOUT_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  requestJson,
} from './request.ts'

function getErrorMessage(data: Record<string, unknown>): string {
  return typeof data.message === 'string' && data.message
    ? data.message
    : NETWORK_ERROR_MESSAGE
}

// Normalises user objects from both /login (`id`) and /profile (`_id` from Mongoose)
function normalizeUser(raw: unknown): AuthUser | null {
  if (typeof raw !== 'object' || raw === null) {
    return null
  }

  const record = raw as Record<string, unknown>
  const rawId = record.id ?? record._id
  const id = typeof rawId === 'string' ? rawId : ''
  const name = typeof record.name === 'string' ? record.name : ''
  const email = typeof record.email === 'string' ? record.email : ''
  const role =
    record.role === 'paramedic' ||
    record.role === 'doctor' ||
    record.role === 'admin'
      ? record.role
      : null
  const hospital = typeof record.hospital === 'string' ? record.hospital : ''

  if (!id || !name || !email || !role) {
    return null
  }

  return { id, name, email, role, hospital }
}

// Sends credentials to the backend over a relative /api URL so the cookie stays same-origin in dev
export async function loginUser(payload: LoginRequest): Promise<LoginResult> {
  const res = await requestJson('/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    // Tells the browser to accept and store the httpOnly session cookie returned by the server
    credentials: 'include',
    timeoutMessage: GET_TIMEOUT_MESSAGE,
    body: JSON.stringify({
      email: payload.email,
      password: payload.password,
      keepSignedIn: payload.keepSignedIn,
    }),
  })

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status < 200 || res.status >= 300) {
    return { ok: false, message: getErrorMessage(res.data) }
  }

  const user = normalizeUser(res.data.user)
  if (!user) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  return { ok: true, user }
}

// Checks the current httpOnly session cookie with the server; 401 means signed out, network/non-JSON means error
export async function getCurrentUser(): Promise<GetCurrentUserResult> {
  const res = await requestJson('/api/auth/profile', {
    method: 'GET',
    credentials: 'include',
  })

  if (!res.ok) {
    return { status: 'error', message: res.message }
  }

  if (res.status === 401) {
    return { status: 'signedOut' }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      status: 'error',
      forbidden: res.status === 403,
      message: getErrorMessage(res.data),
    }
  }

  const user = normalizeUser(res.data.user)
  if (!user) {
    return { status: 'error', message: NETWORK_ERROR_MESSAGE }
  }

  return { status: 'signedIn', user }
}

// Clears the httpOnly session cookie on the server
export async function logoutUser(): Promise<LogoutResult> {
  const res = await requestJson('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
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
      : 'User logged out successfully'

  return { ok: true, message }
}

// Completes a password reset using the one-time token from the URL
export async function resetPassword(
  token: string,
  password: string
): Promise<ResetPasswordResult> {
  const res = await requestJson(
    `/api/auth/reset-password/${encodeURIComponent(token)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ password }),
    }
  )

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      ok: false,
      rateLimited: res.status === 429,
      message: getErrorMessage(res.data),
    }
  }

  const message =
    typeof res.data.message === 'string' && res.data.message
      ? res.data.message
      : 'Password reset successful. You can now sign in.'

  return { ok: true, message }
}
