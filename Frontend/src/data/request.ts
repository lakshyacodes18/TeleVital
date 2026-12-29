export const REQUEST_TIMEOUT_MS = 20000

export const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again."

export const GET_TIMEOUT_MESSAGE =
  'The connection is too slow. Please try again.'

export const WRITE_TIMEOUT_MESSAGE =
  'The connection timed out. This may have been saved. Refresh and check before trying again.'

export type TimeoutRequestOptions = RequestInit & {
  timeoutMessage?: string
}

export type RequestJsonResult =
  | { ok: true; status: number; data: Record<string, unknown> }
  | { ok: false; message: string; timedOut?: boolean }

function getDefaultTimeoutMessage(method: string): string {
  return method === 'GET' ? GET_TIMEOUT_MESSAGE : WRITE_TIMEOUT_MESSAGE
}

// Wraps fetch + JSON body reading with a 20s AbortController timeout while preserving any caller signal
export async function requestJson(
  url: string,
  options: TimeoutRequestOptions = {}
): Promise<RequestJsonResult> {
  const { timeoutMessage, signal: callerSignal, ...fetchInit } = options
  const method = (fetchInit.method ?? 'GET').toUpperCase()
  const resolvedTimeoutMessage =
    timeoutMessage ?? getDefaultTimeoutMessage(method)

  const controller = new AbortController()
  let didTimeout = false

  const handleCallerAbort = () => {
    controller.abort(callerSignal?.reason)
  }

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason)
    } else {
      callerSignal.addEventListener('abort', handleCallerAbort, { once: true })
    }
  }

  const timerId = window.setTimeout(() => {
    didTimeout = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      ...fetchInit,
      credentials: fetchInit.credentials ?? 'include',
      signal: controller.signal,
    })

    let data: unknown = null
    try {
      data = await response.json()
    } catch {
      if (didTimeout) {
        return { ok: false, timedOut: true, message: resolvedTimeoutMessage }
      }
      if (
        response.status === 401 ||
        response.status === 403 ||
        response.status === 404
      ) {
        return { ok: true, status: response.status, data: {} }
      }
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    if (typeof data !== 'object' || data === null) {
      if (
        response.status === 401 ||
        response.status === 403 ||
        response.status === 404
      ) {
        return { ok: true, status: response.status, data: {} }
      }
      return { ok: false, message: NETWORK_ERROR_MESSAGE }
    }

    return {
      ok: true,
      status: response.status,
      data: data as Record<string, unknown>,
    }
  } catch {
    if (didTimeout) {
      return { ok: false, timedOut: true, message: resolvedTimeoutMessage }
    }
    return { ok: false, message: NETWORK_ERROR_MESSAGE }
  } finally {
    window.clearTimeout(timerId)
    callerSignal?.removeEventListener('abort', handleCallerAbort)
  }
}
