import { useEffect, useState } from 'react'

function getInitialOnlineState(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true
}

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(getInitialOnlineState)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (isOnline) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-line bg-sand px-4 py-2.5 text-center text-sm font-medium text-ink"
    >
      You&apos;re offline. Changes can&apos;t be sent until you reconnect.
    </div>
  )
}
