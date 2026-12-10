import { ApiError, normalizeApiError } from './apiErrors.js'
import { runAbortable, waitForNextRead } from './requestCancellation.js'

const pendingStates = new Set(['queued', 'processing'])
const retryable = new Set(['network_error', 'request_timeout', 'rate_limited', 'bad_gateway', 'service_unavailable', 'gateway_timeout'])

export function isPendingAnalysis(state) {
  return pendingStates.has(state.status)
}

export function canResumeAnalysis(code) {
  return retryable.has(code) || code === 'poll_timeout' || code === 'request_cancelled'
}

export async function waitForAnalysis(service, id, {
  signal, onUpdate, immediate = false,
  intervalMs = 1500, maxWaitMs = 120000, maxTransientFailures = 2,
} = {}) {
  const budget = Number.isFinite(maxWaitMs) && maxWaitMs > 0 ? Math.min(maxWaitMs, 2147483647) : 120000
  const interval = Number.isFinite(intervalMs) && intervalMs > 0 ? Math.max(1, Math.min(intervalMs, budget)) : 1500
  const retries = Number.isInteger(maxTransientFailures) && maxTransientFailures >= 0 ? maxTransientFailures : 2
  const deadline = new AbortController()
  const pollingSignal = signal ? AbortSignal.any([deadline.signal, signal]) : deadline.signal
  const timer = setTimeout(() => deadline.abort(new ApiError('poll_timeout')), budget)
  let delay = immediate ? 0 : interval
  let consecutiveFailures = 0

  try {
    for (;;) {
      if (delay) await waitForNextRead(delay, pollingSignal)
      try {
        const state = await runAbortable(() => service.getStatus(id, { signal: pollingSignal }), pollingSignal)
        if (!isPendingAnalysis(state)) {
          if (!state.resultPending) return state
          return await runAbortable(() => service.getResult(id, { signal: pollingSignal }), pollingSignal)
        }
        consecutiveFailures = 0
        delay = interval
        onUpdate?.(state)
      } catch (error) {
        pollingSignal.throwIfAborted()
        const failure = normalizeApiError(error)
        if (!retryable.has(failure.code) || consecutiveFailures >= retries) throw failure
        consecutiveFailures++
        delay = Math.max(interval, failure.retryAfterMs ?? 0)
      }
    }
  } finally {
    clearTimeout(timer)
  }
}
