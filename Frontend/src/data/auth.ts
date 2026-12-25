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
  | { status: 'error'; message: string }

export type LogoutResult =
  | { ok: true; message: string }
  | { ok: false; message: string }

export type ResetPasswordResult =
  | { ok: true; message: string }
  | { ok: false; message: string; rateLimited?: boolean }

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

type ParsedResponse =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; message: string }

async function parseJsonResponse(response: Response): Promise<ParsedResponse> {
  // Parse JSON safely so HTML error pages from a down server or proxy do not crash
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
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      // Tells the browser to accept and store the httpOnly session cookie returned by the server
      credentials: 'include',
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
        keepSignedIn: payload.keepSignedIn,
      }),
    })

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return { ok: false, message: getErrorMessage(parsed.data) }
    }

    const user = normalizeUser(parsed.data.user)
    if (!user) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return { ok: true, user }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Checks the current httpOnly session cookie with the server; 401 means signed out, network/non-JSON means error
export async function getCurrentUser(): Promise<GetCurrentUserResult> {
  try {
    const response = await fetch('/api/auth/profile', {
      method: 'GET',
      credentials: 'include',
    })

    if (response.status === 401) {
      return { status: 'signedOut' }
    }

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return { status: 'error', message: parsed.message }
    }

    if (!response.ok) {
      return { status: 'error', message: getErrorMessage(parsed.data) }
    }

    const user = normalizeUser(parsed.data.user)
    if (!user) {
      return { status: 'error', message: NETWORK_ERROR_MESSAGE }
    }

    return { status: 'signedIn', user }
  } catch {
    return { status: 'error', message: NETWORK_ERROR_MESSAGE }
  }
}

// Clears the httpOnly session cookie on the server
export async function logoutUser(): Promise<LogoutResult> {
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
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
        : 'User logged out successfully'

    return { ok: true, message }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Completes a password reset using the one-time token from the URL
export async function resetPassword(
  token: string,
  password: string
): Promise<ResetPasswordResult> {
  try {
    const response = await fetch(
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

    const parsed = await parseJsonResponse(response)
    if (!parsed.ok) {
      return parsed
    }

    if (!response.ok) {
      return {
        ok: false,
        rateLimited: response.status === 429,
        message: getErrorMessage(parsed.data),
      }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Password reset successful. You can now sign in.'

    return { ok: true, message }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
