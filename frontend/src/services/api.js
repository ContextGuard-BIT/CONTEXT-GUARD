import { normalizeApiBase } from './apiConfig.js'
import { ApiError, httpApiError, normalizeApiError } from './apiErrors.js'
import { runAbortable } from './requestCancellation.js'

const relativeOrigin = 'https://frontend.invalid'

function requestUrl(base, path) {
  if (typeof path !== 'string' || !/^\/(?!\/)/.test(path) || /[\s\\#]/.test(path)) throw new ApiError('not_configured')
  const prefix = base === '/' ? '' : base
  const endpoint = new URL(prefix + path, relativeOrigin)
  const root = new URL(base, relativeOrigin)
  if (endpoint.origin !== root.origin || !endpoint.pathname.startsWith(root.pathname.replace(/\/$/, '') + '/')) {
    throw new ApiError('not_configured')
  }
  return base.startsWith('/') ? endpoint.pathname + endpoint.search : endpoint.href
}

function retryAfter(header) {
  if (!header) return undefined
  const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now()
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined
}

async function readJson(response) {
  if (response.status === 204 || response.status === 205) return undefined
  try {
    return await response.json()
  } catch {
    if (response.ok) throw new ApiError('invalid_json')
    return undefined
  }
}

export function createApiClient({
  baseUrl, enabled = false, fetchImpl = globalThis.fetch, timeoutMs = 15000,
  credentials = 'same-origin', getHeaders,
} = {}) {
  const base = normalizeApiBase(baseUrl)
  const available = Boolean(enabled && base && typeof fetchImpl === 'function')
  const timeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? Math.min(timeoutMs, 2147483647) : 15000

  async function request(path, { method = 'GET', body, signal, decode } = {}) {
    if (!available) throw new ApiError('not_configured')
    const url = requestUrl(base, path)
    const timeLimit = new AbortController()
    const requestSignal = signal ? AbortSignal.any([signal, timeLimit.signal]) : timeLimit.signal
    const timer = setTimeout(() => timeLimit.abort(new ApiError('request_timeout')), timeout)
    try {
      return await runAbortable(async () => {
        const headers = new Headers(await getHeaders?.(requestSignal))
        headers.set('Accept', 'application/json')
        let payload
        if (body instanceof FormData) {
          headers.delete('Content-Type')
          payload = body
        } else if (body !== undefined) {
          headers.set('Content-Type', 'application/json')
          payload = JSON.stringify(body)
        }
        requestSignal.throwIfAborted()
        const response = await fetchImpl(url, {
          method, headers, body: payload, credentials, signal: requestSignal, redirect: 'error', cache: 'no-store',
        })
        const data = await readJson(response)
        if (!response.ok) throw httpApiError(response.status, data, retryAfter(response.headers.get('Retry-After')))
        try {
          return decode ? decode(data) : data
        } catch {
          throw new ApiError('invalid_response')
        }
      }, requestSignal)
    } catch (error) {
      if (timeLimit.signal.aborted) throw timeLimit.signal.reason
      if (requestSignal.aborted) throw new ApiError('request_cancelled')
      throw normalizeApiError(error)
    } finally {
      clearTimeout(timer)
    }
  }

  return { available, request }
}
