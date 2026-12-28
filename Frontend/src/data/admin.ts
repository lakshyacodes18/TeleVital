import type { UserRole } from './auth.ts'
import { NETWORK_ERROR_MESSAGE, requestJson } from './request.ts'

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

const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.'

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
  const res = await requestJson('/api/admin/users', {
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
    return {
      ok: false,
      forbidden: res.status === 403,
      rateLimited: res.status === 429,
      message: getErrorMessage(res.data),
    }
  }

  const users = Array.isArray(res.data.users)
    ? (res.data.users as AdminUser[])
    : []

  return { ok: true, users }
}

export async function setUserActive(
  id: string,
  isActive: boolean
): Promise<UpdateUserStatusResult> {
  const res = await requestJson(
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

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      ok: false,
      ...buildErrorFlags(res.status),
      message: getErrorMessage(res.data),
    }
  }

  const user = res.data.user
  if (typeof user !== 'object' || user === null) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  return { ok: true, user: user as AdminUser }
}

export async function createResetLink(
  id: string
): Promise<CreateResetLinkResult> {
  const res = await requestJson(
    `/api/admin/users/${encodeURIComponent(id)}/reset-link`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      ok: false,
      ...buildErrorFlags(res.status),
      message: getErrorMessage(res.data),
    }
  }

  const resetUrl =
    typeof res.data.resetUrl === 'string' ? res.data.resetUrl : ''
  const expiresAt =
    typeof res.data.expiresAt === 'string' ? res.data.expiresAt : ''

  if (!resetUrl) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }

  return { ok: true, resetUrl, expiresAt }
}

export async function listInvites(): Promise<ListInvitesResult> {
  const res = await requestJson('/api/admin/invites', {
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
    return {
      ok: false,
      forbidden: res.status === 403,
      rateLimited: res.status === 429,
      message: getErrorMessage(res.data),
    }
  }

  const invites = Array.isArray(res.data.invites)
    ? (res.data.invites as AdminInvite[])
    : []

  return { ok: true, invites }
}

export async function createInvite(
  input: CreateInviteInput
): Promise<CreateInviteResult> {
  const res = await requestJson('/api/admin/invites', {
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

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      ok: false,
      ...buildErrorFlags(res.status),
      message: getErrorMessage(res.data),
    }
  }

  const invite = res.data.invite
  const inviteUrl =
    typeof res.data.inviteUrl === 'string' ? res.data.inviteUrl : ''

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
}

export async function revokeInvite(id: string): Promise<RevokeInviteResult> {
  const res = await requestJson(
    `/api/admin/invites/${encodeURIComponent(id)}/revoke`,
    {
      method: 'PATCH',
      credentials: 'include',
    }
  )

  if (!res.ok) {
    return { ok: false, message: res.message }
  }

  if (res.status === 401) {
    return { ok: false, unauthorized: true, message: SESSION_ENDED_MESSAGE }
  }

  if (res.status < 200 || res.status >= 300) {
    return {
      ok: false,
      ...buildErrorFlags(res.status),
      message: getErrorMessage(res.data),
    }
  }

  const message =
    typeof res.data.message === 'string' && res.data.message
      ? res.data.message
      : 'Invitation revoked.'

  return { ok: true, message }
}
