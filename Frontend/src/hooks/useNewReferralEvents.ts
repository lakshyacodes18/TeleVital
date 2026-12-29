import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useAuth } from '../auth/AuthContext.tsx'
import { getCurrentUser } from '../data/auth.ts'
import type { ReferralPriority } from '../data/referralOptions.ts'

export type NewReferralEvent = {
  id: string
  priority: ReferralPriority
  createdAt: string
}

export type QueueUpdatedEvent = {
  id: string
}

export type NewReferralConnectionStatus = 'live' | 'offline'

// Keeps socket connection and live event subscription out of page components so pages stay easy to read
export function useNewReferralEvents(
  onNewReferral: (event: NewReferralEvent) => void,
  onQueueUpdated?: (event: QueueUpdatedEvent) => void
): { connectionStatus: NewReferralConnectionStatus } {
  const { user, status, signOut } = useAuth()
  const isDoctor = status === 'signedIn' && user?.role === 'doctor'

  const [socketStatus, setSocketStatus] =
    useState<NewReferralConnectionStatus>('offline')

  // Hold the latest callback in a ref so updating parent handlers never tears down and reopens the socket
  const onNewReferralRef = useRef(onNewReferral)
  useEffect(() => {
    onNewReferralRef.current = onNewReferral
  }, [onNewReferral])

  const onQueueUpdatedRef = useRef(onQueueUpdated)
  useEffect(() => {
    onQueueUpdatedRef.current = onQueueUpdated
  }, [onQueueUpdated])

  useEffect(() => {
    if (!isDoctor) {
      return
    }

    let isCancelled = false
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

    // Same-origin Socket.IO request uses the Vite ws proxy and carries the httpOnly session cookie
    const socket: Socket = io({
      withCredentials: true,
    })

    socket.on('connect', () => {
      if (!isCancelled) {
        setSocketStatus('live')
      }
    })

    socket.on('disconnect', (reason) => {
      if (!isCancelled) {
        setSocketStatus('offline')
        if (reason === 'io server disconnect') {
          verifySessionIfRejected()
        }
      }
    })

    // Socket errors silently fall back to offline mode; only verify session if the server rejected auth
    socket.on('connect_error', (err) => {
      if (!isCancelled) {
        setSocketStatus('offline')
        if (err?.message === 'Unauthorized') {
          verifySessionIfRejected()
        }
      }
    })

    socket.on('newReferral', (payload: unknown) => {
      if (isCancelled || typeof payload !== 'object' || payload === null) {
        return
      }

      const raw = payload as Record<string, unknown>
      if (
        typeof raw.id === 'string' &&
        typeof raw.priority === 'string' &&
        typeof raw.createdAt === 'string'
      ) {
        onNewReferralRef.current({
          id: raw.id,
          priority: raw.priority as ReferralPriority,
          createdAt: raw.createdAt,
        })
      }
    })

    socket.on('queueUpdated', (payload: unknown) => {
      if (isCancelled || typeof payload !== 'object' || payload === null) {
        return
      }

      const raw = payload as Record<string, unknown>
      if (typeof raw.id === 'string') {
        onQueueUpdatedRef.current?.({
          id: raw.id,
        })
      }
    })

    return () => {
      isCancelled = true
      socket.off('newReferral')
      socket.off('queueUpdated')
      socket.disconnect()
    }
  }, [isDoctor, signOut])

  // Derive offline whenever no specialist is signed in so sign-out needs no synchronous state reset
  return {
    connectionStatus: isDoctor ? socketStatus : 'offline',
  }
}
