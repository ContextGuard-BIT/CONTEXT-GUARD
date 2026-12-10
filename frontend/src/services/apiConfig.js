export function normalizeApiBase(value) {
  if (typeof value !== 'string' || /[\s\\?#]/.test(value)) return undefined
  if (!/^\/(?!\/)|^https?:\/\//i.test(value)) return undefined
  let parsed
  try {
    parsed = new URL(value, 'https://frontend.invalid')
  } catch {
    return undefined
  }
  if (parsed.username || parsed.password || !['http:', 'https:'].includes(parsed.protocol)) return undefined
  const path = parsed.pathname.replace(/\/+$/, '')
  return value.startsWith('/') ? path || '/' : parsed.origin + path
}

export function integrationConfig(env, contract) {
  const baseUrl = normalizeApiBase(env.VITE_API_BASE_URL)
  const enabled = env.VITE_API_INTEGRATION_ENABLED === 'true' && Boolean(baseUrl && contract?.endpoints)
  return { baseUrl, enabled }
}

export function developmentApiProxy(env, contract) {
  const { baseUrl, enabled } = integrationConfig(env, contract)
  const target = normalizeApiBase(env.API_PROXY_TARGET)
  if (!enabled || !baseUrl.startsWith('/') || baseUrl === '/' || !target || target.startsWith('/')) return undefined
  const origin = new URL(target).origin
  if (origin !== target) return undefined
  const prefix = baseUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return { [`^${prefix}(?:/|$)`]: { target: origin, changeOrigin: true } }
}
