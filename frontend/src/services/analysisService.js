import { decodeAnalysisResponse } from '../schemas/analysisResponse.js'
import { isRecord } from '../schemas/responseValues.js'
import { ApiError, normalizeApiError } from './apiErrors.js'
import { serializeAnalysisRequest } from './analysisSerialization.js'

const capabilityKeys = ['analysis', 'cancellation', 'history', 'ocr', 'search', 'progress']
const supportedInputTypes = new Set(['text', 'headline', 'url', 'image'])

function decodeHealth(payload) {
  if (!isRecord(payload) || payload.status !== 'ok') throw new ApiError('invalid_response')
  return { status: 'ok' }
}

function decodeCapabilities(payload) {
  if (!isRecord(payload)) throw new ApiError('invalid_response')
  const supported = capabilityKeys.filter((key) => typeof payload[key] === 'boolean')
  const inputTypes = Array.isArray(payload.input_types) ? [...new Set(payload.input_types.filter((mode) => supportedInputTypes.has(mode)))] : undefined
  if (!supported.length && !inputTypes) throw new ApiError('invalid_response')
  const capabilities = Object.fromEntries(supported.map((key) => [key, payload[key]]))
  return inputTypes ? { ...capabilities, inputTypes } : capabilities
}

export function createAnalysisService({ client, contract } = {}) {
  const endpoints = contract?.endpoints
  const connected = Boolean(client?.available && endpoints)
  const hasRoute = (name) => connected && typeof endpoints[name] === 'string' && endpoints[name].startsWith('/')

  function route(name, id) {
    if (!connected) throw new ApiError('not_configured')
    if (!hasRoute(name)) throw new ApiError('capability_unavailable')
    const path = endpoints[name]
    if (id === undefined && !path.includes('{id}')) return path
    if (typeof id !== 'string' || !id.trim() || id === '.' || id === '..' || !path.includes('{id}')) throw new ApiError('invalid_input')
    try {
      return path.replaceAll('{id}', encodeURIComponent(id))
    } catch {
      throw new ApiError('invalid_input')
    }
  }

  function adapt(payload, operation, request) {
    return contract.adaptResponse ? contract.adaptResponse(payload, operation, request) : payload
  }

  function requestAnalysis(name, { id, signal, method, body, request } = {}) {
    const operation = name === 'submit' ? contract.submitOperations?.[request?.input_type] ?? name : name
    const path = route(operation, id)
    if (name !== 'submit' && id === undefined) throw new ApiError('invalid_input')
    return client.request(path, {
      signal, method, body,
      decode(payload) {
        const adapted = adapt(payload, name, request)
        const separateResult = (name === 'status' || name === 'submit') && hasRoute('result') &&
          adapted?.status === 'completed' && adapted.result === undefined && typeof adapted.analysis_id === 'string' &&
          adapted.analysis_id.trim() && (id === undefined || adapted.analysis_id === id)
        if (separateResult) return { status: 'completed', id: adapted.analysis_id, resultPending: true }
        const result = decodeAnalysisResponse(adapted, id)
        if (result.status === 'invalid') throw new ApiError('invalid_response')
        if (name === 'result' && result.status !== 'completed') throw new ApiError('invalid_response')
        return result
      },
    })
  }

  async function checkHealth({ signal } = {}) {
    const path = route('health')
    return client.request(path, { signal, decode: (payload) => decodeHealth(adapt(payload, 'health')) })
  }

  async function getCapabilities({ signal } = {}) {
    const path = route('capabilities')
    return client.request(path, { signal, decode: (payload) => decodeCapabilities(adapt(payload, 'capabilities')) })
  }

  async function checkConnectivity({ signal, onChange } = {}) {
    const report = (state) => {
      if (!signal?.aborted) onChange?.(state)
      return state
    }
    if (!connected || (!hasRoute('health') && !hasRoute('capabilities'))) return report({ status: 'not_configured' })
    report({ status: 'checking' })
    try {
      if (hasRoute('health')) await checkHealth({ signal })
      const capabilities = hasRoute('capabilities') ? await getCapabilities({ signal }) : undefined
      const status = capabilities?.analysis === false || !hasRoute('submit') ? 'analysis_unavailable' : 'available'
      return report({ status, capabilities })
    } catch (error) {
      const { code } = normalizeApiError(error)
      if (code === 'request_cancelled') throw error
      const status = code === 'invalid_response' || code === 'invalid_json' ? 'invalid_response' : 'unavailable'
      return report({ status, errorCode: code })
    }
  }

  async function submit(request, { signal } = {}) {
    route('submit')
    const body = serializeAnalysisRequest(request, {
      encoding: contract.encodings?.[request?.input_type], limits: contract.limits, mapFields: contract.mapFields,
    })
    return requestAnalysis('submit', { method: 'POST', body, signal, request })
  }

  function getStatus(id, { signal } = {}) {
    return requestAnalysis(hasRoute('status') ? 'status' : 'result', { id, signal })
  }

  async function getResult(id, { signal } = {}) {
    const result = await requestAnalysis(hasRoute('result') ? 'result' : 'status', { id, signal })
    if (result.status !== 'completed' || result.resultPending) throw new ApiError('invalid_response')
    return result
  }

  function cancel(id, { signal } = {}) {
    return requestAnalysis('cancel', { id, signal, method: 'POST' })
  }

  return {
    canSubmit: hasRoute('submit'),
    canLookup: hasRoute('status') || hasRoute('result'),
    canCancel: hasRoute('cancel'),
    canCheckConnectivity: hasRoute('health') || hasRoute('capabilities'),
    checkHealth, getCapabilities, checkConnectivity, submit, getStatus, getResult, cancel,
  }
}
