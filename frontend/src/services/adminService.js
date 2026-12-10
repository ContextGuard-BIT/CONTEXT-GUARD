import { timestamp } from '../schemas/responseValues.js'
import { normalizeAdminSection } from '../schemas/adminResponse.js'
import { ApiError, normalizeApiError } from './apiErrors.js'

// Populate only after the backend's admin session and read contracts are verified.
export const confirmedAdminContract = null

export function resolveAdminAccess({ configured = false, checking = false, session, error, now = Date.now() } = {}) {
  if (!configured) return 'not_configured'
  if (checking) return 'checking'
  if (error) {
    const { status } = normalizeApiError(error)
    if (status === 401 || status === 403) return 'unauthorized'
    return 'unavailable'
  }
  if (session?.status === 'expired') return 'expired'
  if (session?.admin_authorized !== true) return 'unauthorized'
  if (session.expires_at !== undefined) {
    const expires = timestamp(session.expires_at)
    if (!expires) return 'unauthorized'
    if (Date.parse(expires) <= now) return 'expired'
  }
  return 'authorized'
}

export function createAdminService({ client, contract = confirmedAdminContract } = {}) {
  const { session: sessionPath, reads = {} } = contract?.endpoints ?? {}
  const configured = Boolean(client?.available && typeof sessionPath === 'string' && sessionPath)
  async function checkAccess({ signal } = {}) {
    if (!configured) return 'not_configured'
    try {
      const session = await client.request(sessionPath, { signal })
      signal?.throwIfAborted()
      return resolveAdminAccess({ configured, session })
    } catch (error) {
      if (signal?.aborted) throw error
      return resolveAdminAccess({ configured, error })
    }
  }
  return {
    configured,
    checkAccess,
    async read(section, { signal } = {}) {
      if (!configured) throw new ApiError('not_configured')
      const endpoint = Object.hasOwn(reads, section) ? reads[section] : undefined
      if (!endpoint) throw new ApiError('capability_unavailable')
      const access = await checkAccess({ signal })
      if (access !== 'authorized') throw new ApiError(access === 'unavailable' ? 'service_unavailable' : 'forbidden')
      return client.request(endpoint, {
        signal,
        decode(payload) {
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new ApiError('invalid_response')
          const result = normalizeAdminSection(section, contract.adaptRead ? contract.adaptRead(section, payload) : payload)
          if (!result) throw new ApiError('invalid_response')
          return result
        },
      })
    },
  }
}
