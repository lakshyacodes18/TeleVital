export type UserRole = 'paramedic' | 'doctor'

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

export type LoginSuccessResponse = {
  user: AuthUser
}

// Discriminated union lets callers check `result.ok` instead of catching thrown errors
export type LoginResult =
  | { ok: true; user: AuthUser }
  | { ok: false; message: string }

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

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

    // Parse JSON inside its own try/catch so HTML error pages from a down server or proxy do not crash
    let data: unknown = null
    try {
      data = await response.json()
    } catch {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    if (!response.ok) {
      const serverMessage =
        typeof data === 'object' &&
        data !== null &&
        'message' in data &&
        typeof (data as { message: unknown }).message === 'string'
          ? (data as { message: string }).message
          : NETWORK_ERROR_MESSAGE

      return { ok: false, message: serverMessage }
    }

    if (
      typeof data === 'object' &&
      data !== null &&
      'user' in data &&
      typeof (data as { user: unknown }).user === 'object' &&
      (data as { user: unknown }).user !== null
    ) {
      return {
        ok: true,
        user: (data as LoginSuccessResponse).user,
      }
    }

    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
