const errorMessages = {
  not_configured: 'Live analysis requires a backend connection. Your claim or image was not sent.',
  capability_unavailable: 'The analysis service is reachable, but this feature is unavailable.',
  invalid_input: 'Review the claim and source fields before submitting again.',
  unauthorized: 'Sign in to access this analysis.',
  forbidden: 'You do not have access to this analysis.',
  not_found: 'The requested analysis could not be found.',
  payload_too_large: 'The submission exceeds the service’s upload limit.',
  invalid_fields: 'The service could not accept one or more fields. Review your input and try again.',
  rate_limited: 'The service is receiving too many requests. Wait before trying again.',
  server_error: 'The analysis service could not complete the request.',
  bad_gateway: 'The analysis service could not reach a required service.',
  service_unavailable: 'The analysis service is currently unavailable.',
  gateway_timeout: 'A service involved in the analysis took too long to respond.',
  http_error: 'The analysis service could not accept this request.',
  network_error: 'The analysis service could not be reached. Check your connection and try again.',
  request_timeout: 'The analysis service did not respond before the request timed out.',
  poll_timeout: 'The wait limit was reached. The analysis may still be running.',
  request_cancelled: 'This browser stopped waiting for the request. The server job may still be running.',
  invalid_json: 'The analysis service returned an unreadable response.',
  invalid_response: 'The analysis service returned an unsupported response.',
  ocr_failed: 'The service could not read text from the screenshot. Try a clearer image or paste the text.',
  url_extraction_failed: 'The service could not read content from that link. Try pasting the relevant text.',
  search_provider_failed: 'The evidence search service is currently unavailable.',
  model_unavailable: 'The analysis model is currently unavailable.',
}

const serviceCodes = new Set(['ocr_failed', 'url_extraction_failed', 'search_provider_failed', 'model_unavailable'])
const statusCodes = {
  400: 'invalid_input',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  413: 'payload_too_large',
  422: 'invalid_fields',
  429: 'rate_limited',
  500: 'server_error',
  502: 'bad_gateway',
  503: 'service_unavailable',
  504: 'gateway_timeout',
}

export class ApiError extends Error {
  constructor(code, { status, retryAfterMs, publicReason } = {}) {
    const safeCode = Object.hasOwn(errorMessages, code) ? code : 'http_error'
    super(errorMessages[safeCode])
    this.name = 'ApiError'
    this.code = safeCode
    this.status = status
    this.retryAfterMs = retryAfterMs
    if (publicReason) this.publicReason = publicReason
  }
}

export function apiErrorMessage(code) {
  return Object.hasOwn(errorMessages, code) ? errorMessages[code] : errorMessages.http_error
}

export function normalizeApiError(error) {
  if (error instanceof ApiError) return error
  return new ApiError(error?.name === 'AbortError' ? 'request_cancelled' : 'network_error')
}

export function knownServiceCode(value) {
  return serviceCodes.has(value) ? value : undefined
}

export function httpApiError(status, body, retryAfterMs) {
  const serviceCode = [400, 422, 500, 502, 503, 504].includes(status) ? knownServiceCode(body?.error?.code) : undefined
  const detail = body?.detail
  const publicReason = [413, 415, 422, 502, 503, 504].includes(status) &&
    body?.error?.code === 'analysis_failure' && typeof detail === 'string' &&
    detail.length <= 300 && !Array.from(detail).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
    ? detail.trim() : undefined
  return new ApiError(serviceCode ?? statusCodes[status] ?? 'http_error', { status, retryAfterMs, publicReason })
}
