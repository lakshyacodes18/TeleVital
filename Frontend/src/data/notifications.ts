export type NotificationType =
  | 'CONSULTATION_CREATED'
  | 'CONSULTATION_ACCEPTED'
  | 'CONSULTATION_RELEASED'
  | 'CONSULTATION_COMPLETED'
  | 'CRITICAL_ALERT'

export type AppNotification = {
  _id: string
  type: NotificationType | string
  message: string
  isRead: boolean
  createdAt: string
  consultationId: string | null
}

export type ListNotificationsResult =
  | { ok: true; notifications: AppNotification[]; unreadCount: number }
  | { ok: false; message: string; unauthorized?: boolean }

export type MarkNotificationReadResult =
  | { ok: true; notificationId: string }
  | { ok: false; message: string; unauthorized?: boolean }

import { NETWORK_ERROR_MESSAGE, requestJson } from './request.ts'

const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.'

// Normalizes notifications from GET /api/notifications and live Socket.IO payloads
export function normalizeNotification(raw: unknown): AppNotification | null {
  if (typeof raw !== 'object' || raw === null) {
    return null
  }

  const record = raw as Record<string, unknown>
  const _id = typeof record._id === 'string' ? record._id : ''
  const type = typeof record.type === 'string' ? record.type : ''
  const message = typeof record.message === 'string' ? record.message : ''
  const isRead = Boolean(record.isRead)
  const createdAt =
    typeof record.createdAt === 'string'
      ? record.createdAt
      : new Date().toISOString()

  let consultationId: string | null = null
  if (typeof record.consultation === 'string') {
    consultationId = record.consultation
  } else if (
    typeof record.consultation === 'object' &&
    record.consultation !== null &&
    typeof (record.consultation as Record<string, unknown>)._id === 'string'
  ) {
    consultationId = (record.consultation as Record<string, unknown>)
      ._id as string
  }

  if (!_id || !message) {
    return null
  }

  return {
    _id,
    type,
    message,
    isRead,
    createdAt,
    consultationId,
  }
}

// Loads up to 20 recent notifications plus the total unread count for the signed-in user
export async function listNotifications(): Promise<ListNotificationsResult> {
  const res = await requestJson('/api/notifications', {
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
    const serverMessage =
      typeof res.data.message === 'string' && res.data.message
        ? res.data.message
        : NETWORK_ERROR_MESSAGE
    return { ok: false, message: serverMessage }
  }

  const rawList = Array.isArray(res.data.notifications)
    ? res.data.notifications
    : []

  const notifications: AppNotification[] = []
  for (const item of rawList) {
    const normalized = normalizeNotification(item)
    if (normalized) notifications.push(normalized)
  }

  const unreadCount =
    typeof res.data.unreadCount === 'number'
      ? res.data.unreadCount
      : notifications.filter((n) => !n.isRead).length

  return { ok: true, notifications, unreadCount }
}

// Marks one notification as read; backend does not provide a bulk "mark all as read" route
export async function markNotificationRead(
  notificationId: string
): Promise<MarkNotificationReadResult> {
  const res = await requestJson(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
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
    const serverMessage =
      typeof res.data.message === 'string' && res.data.message
        ? res.data.message
        : NETWORK_ERROR_MESSAGE
    return { ok: false, message: serverMessage }
  }

  return { ok: true, notificationId }
}
