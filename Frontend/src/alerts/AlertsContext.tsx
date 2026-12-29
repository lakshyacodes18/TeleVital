import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { io, type Socket } from 'socket.io-client'
import { useAuth } from '../auth/AuthContext.tsx'
import { getCurrentUser } from '../data/auth.ts'
import {
  listNotifications,
  markNotificationRead,
  normalizeNotification,
  type AppNotification,
  type MarkNotificationReadResult,
} from '../data/notifications.ts'

export type ConnectionStatus = 'live' | 'offline'

type AlertsContextValue = {
  list: AppNotification[]
  unreadCount: number
  isLoading: boolean
  error: string
  lastLoadedAtMs: number
  connectionStatus: ConnectionStatus
  markRead: (id: string) => Promise<MarkNotificationReadResult>
  refresh: () => void
}

const AlertsContext = createContext<AlertsContextValue | null>(null)

export function AlertsProvider({ children }: { children: ReactNode }) {
  const { user, status, signOut } = useAuth()
  const isHealthWorker = status === 'signedIn' && user?.role === 'paramedic'

  const [list, setList] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastLoadedAtMs, setLastLoadedAtMs] = useState(0)
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('offline')
  const [refreshTick, setRefreshTick] = useState(0)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')

  useEffect(() => {
    if (!isHealthWorker) {
      return
    }

    let isCancelled = false

    // Load initial notifications asynchronously inside the fetch callback
    listNotifications().then(async (result) => {
      if (isCancelled) return

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return
        }
        setError(result.message)
        setIsLoading(false)
        return
      }

      setList(result.notifications)
      setUnreadCount(result.unreadCount)
      setError('')
      setLastLoadedAtMs(Date.now())
      setIsLoading(false)
    })

    let sessionCheckInFlight = false

    const verifySessionIfRejected = () => {
      if (isCancelled || sessionCheckInFlight) return
      sessionCheckInFlight = true
      void getCurrentUser().then(async (sessionResult) => {
        sessionCheckInFlight = false
        if (isCancelled) return
        if (
          sessionResult.status === 'signedOut' ||
          (sessionResult.status === 'error' && sessionResult.forbidden)
        ) {
          await signOut('expired')
        }
      })
    }

    // Connect over the same origin (/socket.io proxied with ws: true) so the httpOnly cookie is sent
    const socket: Socket = io({
      withCredentials: true,
    })

    socket.on('connect', () => {
      if (!isCancelled) {
        setConnectionStatus('live')
      }
    })

    socket.on('disconnect', (reason) => {
      if (!isCancelled) {
        setConnectionStatus('offline')
        if (reason === 'io server disconnect') {
          verifySessionIfRejected()
        }
      }
    })

    // Degrade to offline on network failures; only verify session if the server rejected auth
    socket.on('connect_error', (err) => {
      if (!isCancelled) {
        setConnectionStatus('offline')
        if (err?.message === 'Unauthorized') {
          verifySessionIfRejected()
        }
      }
    })

    socket.on('newNotification', (payload: unknown) => {
      if (isCancelled || typeof payload !== 'object' || payload === null) {
        return
      }

      const record = payload as Record<string, unknown>
      const incoming = normalizeNotification(record.notification)
      if (!incoming) return

      setList((prev) => {
        const withoutDuplicate = prev.filter((item) => item._id !== incoming._id)
        return [incoming, ...withoutDuplicate]
      })

      if (typeof record.unreadCount === 'number') {
        setUnreadCount(record.unreadCount)
      } else {
        setUnreadCount((prev) => prev + 1)
      }

      setLastLoadedAtMs(Date.now())
      setLiveAnnouncement(`New alert: ${incoming.message}`)
    })

    // Clean up listeners and close the socket on sign-out or unmount
    return () => {
      isCancelled = true
      socket.off('connect')
      socket.off('disconnect')
      socket.off('connect_error')
      socket.off('newNotification')
      socket.disconnect()
    }
  }, [isHealthWorker, refreshTick, signOut])

  const refresh = useCallback(() => {
    if (!isHealthWorker) return
    setIsLoading(true)
    setError('')
    setRefreshTick((t) => t + 1)
  }, [isHealthWorker])

  const markRead = useCallback(
    async (id: string): Promise<MarkNotificationReadResult> => {
      const target = list.find((item) => item._id === id)
      if (!target || target.isRead) {
        return { ok: true, notificationId: id }
      }

      // Optimistically mark read immediately; roll back if the PATCH call fails
      setList((prev) =>
        prev.map((item) => (item._id === id ? { ...item, isRead: true } : item))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))

      const result = await markNotificationRead(id)

      if (!result.ok) {
        if (result.unauthorized) {
          await signOut()
          return result
        }

        // Roll back the optimistic update
        setList((prev) =>
          prev.map((item) =>
            item._id === id ? { ...item, isRead: false } : item
          )
        )
        setUnreadCount((prev) => prev + 1)
      }

      return result
    },
    [list, signOut]
  )

  const value: AlertsContextValue = isHealthWorker
    ? {
        list,
        unreadCount,
        isLoading: isLoading || (lastLoadedAtMs === 0 && !error),
        error,
        lastLoadedAtMs,
        connectionStatus,
        markRead,
        refresh,
      }
    : {
        list: [],
        unreadCount: 0,
        isLoading: false,
        error: '',
        lastLoadedAtMs: 0,
        connectionStatus: 'offline',
        markRead,
        refresh,
      }

  return (
    <AlertsContext.Provider value={value}>
      {/* Live region announces incoming specialist updates to assistive technology */}
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>
      {children}
    </AlertsContext.Provider>
  )
}

// Keeping useAlerts in the same file as AlertsProvider matches AuthContext.tsx without adding an extra file
// oxlint-disable-next-line react/only-export-components
export function useAlerts(): AlertsContextValue {
  const context = useContext(AlertsContext)
  if (!context) {
    throw new Error('useAlerts must be used inside an AlertsProvider')
  }
  return context
}
