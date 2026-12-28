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

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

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

async function parseJsonResponse(
  response: Response
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; message: string }> {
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

// Loads up to 20 recent notifications plus the total unread count for the signed-in user
export async function listNotifications(): Promise<ListNotificationsResult> {
  try {
    const response = await fetch('/api/notifications', {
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
      const serverMessage =
        typeof parsed.data.message === 'string' && parsed.data.message
          ? parsed.data.message
          : NETWORK_ERROR_MESSAGE
      return { ok: false, message: serverMessage }
    }

    const rawList = Array.isArray(parsed.data.notifications)
      ? parsed.data.notifications
      : []

    const notifications: AppNotification[] = []
    for (const item of rawList) {
      const normalized = normalizeNotification(item)
      if (normalized) notifications.push(normalized)
    }

    const unreadCount =
      typeof parsed.data.unreadCount === 'number'
        ? parsed.data.unreadCount
        : notifications.filter((n) => !n.isRead).length

    return { ok: true, notifications, unreadCount }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}

// Marks one notification as read; backend does not provide a bulk "mark all as read" route
export async function markNotificationRead(
  notificationId: string
): Promise<MarkNotificationReadResult> {
  try {
    const response = await fetch(
      `/api/notifications/${encodeURIComponent(notificationId)}/read`,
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
      const serverMessage =
        typeof parsed.data.message === 'string' && parsed.data.message
          ? parsed.data.message
          : NETWORK_ERROR_MESSAGE
      return { ok: false, message: serverMessage }
    }

    return { ok: true, notificationId }
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  }
}
