import type { UserRole } from './auth.ts'

export type AdminUser = {
  id: string
  name: string
  email: string
  role: UserRole
  hospital: string
  phone: string
  isActive: boolean
  createdAt: string
}

export type AdminInviteRole = 'paramedic' | 'doctor'

export type AdminInviteStatus = 'pending' | 'used' | 'revoked' | 'expired'

export type AdminInvite = {
  id: string
  email: string
  role: AdminInviteRole
  hospital: string
  expiresAt: string
  usedAt: string | null
  revokedAt: string | null
  createdAt: string
  status: AdminInviteStatus
}

export type CreateInviteInput = {
  email: string
  role: AdminInviteRole
  hospital: string
}

export type ListUsersResult =
  | { ok: true; users: AdminUser[] }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      rateLimited?: boolean
    }

export type UpdateUserStatusResult =
  | { ok: true; user: AdminUser }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      conflict?: boolean
      notFound?: boolean
      rateLimited?: boolean
    }

export type CreateResetLinkResult =
  | { ok: true; resetUrl: string; expiresAt: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      conflict?: boolean
      notFound?: boolean
      rateLimited?: boolean
    }

export type ListInvitesResult =
  | { ok: true; invites: AdminInvite[] }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      rateLimited?: boolean
    }

export type CreateInviteResult =
  | {
      ok: true
      invite: {
        id: string
        email: string
        role: AdminInviteRole
        hospital: string
        expiresAt: string
      }
      inviteUrl: string
    }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      conflict?: boolean
      rateLimited?: boolean
    }

export type RevokeInviteResult =
  | { ok: true; message: string }
  | {
      ok: false
      message: string
      unauthorized?: boolean
      forbidden?: boolean
      notFound?: boolean
      rateLimited?: boolean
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

function buildErrorFlags(status: number) {
  return {
    forbidden: status === 403,
    notFound: status === 404 || status === 400,
    conflict: status === 409,
    rateLimited: status === 429,
  }
}

export async function listUsers(): Promise<ListUsersResult> {
  try {
    const response = await fetch('/api/admin/users', {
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
      return {
        ok: false,
        forbidden: response.status === 403,
        rateLimited: response.status === 429,
        message: getErrorMessage(parsed.data),
      }
    }

    const users = Array.isArray(parsed.data.users)
      ? (parsed.data.users as AdminUser[])
      : []

    return { ok: true, users }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

export async function setUserActive(
  id: string,
  isActive: boolean
): Promise<UpdateUserStatusResult> {
  try {
    const response = await fetch(
      `/api/admin/users/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ isActive }),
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
        ...buildErrorFlags(response.status),
        message: getErrorMessage(parsed.data),
      }
    }

    const user = parsed.data.user
    if (typeof user !== 'object' || user === null) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return { ok: true, user: user as AdminUser }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

export async function createResetLink(
  id: string
): Promise<CreateResetLinkResult> {
  try {
    const response = await fetch(
      `/api/admin/users/${encodeURIComponent(id)}/reset-link`,
      {
        method: 'POST',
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
        ...buildErrorFlags(response.status),
        message: getErrorMessage(parsed.data),
      }
    }

    const resetUrl =
      typeof parsed.data.resetUrl === 'string' ? parsed.data.resetUrl : ''
    const expiresAt =
      typeof parsed.data.expiresAt === 'string' ? parsed.data.expiresAt : ''

    if (!resetUrl) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return { ok: true, resetUrl, expiresAt }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

export async function listInvites(): Promise<ListInvitesResult> {
  try {
    const response = await fetch('/api/admin/invites', {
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
      return {
        ok: false,
        forbidden: response.status === 403,
        rateLimited: response.status === 429,
        message: getErrorMessage(parsed.data),
      }
    }

    const invites = Array.isArray(parsed.data.invites)
      ? (parsed.data.invites as AdminInvite[])
      : []

    return { ok: true, invites }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

export async function createInvite(
  input: CreateInviteInput
): Promise<CreateInviteResult> {
  try {
    const response = await fetch('/api/admin/invites', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        email: input.email,
        role: input.role,
        hospital: input.hospital,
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
      return {
        ok: false,
        ...buildErrorFlags(response.status),
        message: getErrorMessage(parsed.data),
      }
    }

    const invite = parsed.data.invite
    const inviteUrl =
      typeof parsed.data.inviteUrl === 'string' ? parsed.data.inviteUrl : ''

    if (typeof invite !== 'object' || invite === null || !inviteUrl) {
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return {
      ok: true,
      invite: invite as {
        id: string
        email: string
        role: AdminInviteRole
        hospital: string
        expiresAt: string
      },
      inviteUrl,
    }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

export async function revokeInvite(id: string): Promise<RevokeInviteResult> {
  try {
    const response = await fetch(
      `/api/admin/invites/${encodeURIComponent(id)}/revoke`,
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
        ...buildErrorFlags(response.status),
        message: getErrorMessage(parsed.data),
      }
    }

    const message =
      typeof parsed.data.message === 'string' && parsed.data.message
        ? parsed.data.message
        : 'Invitation revoked.'

    return { ok: true, message }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
