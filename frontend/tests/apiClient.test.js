import assert from 'node:assert/strict'
import { File } from 'node:buffer'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { developmentApiProxy, integrationConfig } from '../src/services/apiConfig.js'
import { confirmedAnalysisContract, proposedAnalysisEndpoints } from '../src/services/apiContract.js'
import { serializeAnalysisRequest } from '../src/services/analysisSerialization.js'

const { AbortController, FormData, Request, Response } = globalThis
const enabledEnv = { VITE_API_INTEGRATION_ENABLED: 'true', VITE_API_BASE_URL: '/api/v1', API_PROXY_TARGET: 'http://127.0.0.1:8000' }
const confirmedForTest = { endpoints: proposedAnalysisEndpoints }
const options = { baseUrl: '/api/v1', enabled: true }
const json = (value, options) => Response.json(value, options)
const stalled = () => new Promise(() => {})

test('requires both an enable flag and a confirmed mapping before configuring transport or proxy', async () => {
  assert.equal(integrationConfig(enabledEnv, confirmedAnalysisContract).enabled, true)
  assert.deepEqual(integrationConfig(enabledEnv, null), { baseUrl: '/api/v1', enabled: false })
  assert.equal(developmentApiProxy(enabledEnv, null), undefined)
  assert.equal(integrationConfig({ ...enabledEnv, VITE_API_INTEGRATION_ENABLED: 'false' }, confirmedForTest).enabled, false)
  assert.equal(integrationConfig({ ...enabledEnv, VITE_API_BASE_URL: 'javascript:alert(1)' }, confirmedForTest).enabled, false)
  assert.equal(integrationConfig({ ...enabledEnv, VITE_API_BASE_URL: 'https://user:secret@example.org' }, confirmedForTest).enabled, false)
  assert.deepEqual(developmentApiProxy(enabledEnv, confirmedForTest), { '^/api/v1(?:/|$)': { target: 'http://127.0.0.1:8000', changeOrigin: true } })
  assert.equal(developmentApiProxy({ ...enabledEnv, VITE_API_BASE_URL: 'https://api.example.org/api/v1' }, confirmedForTest), undefined)
  let calls = 0
  const client = createApiClient({ ...integrationConfig(enabledEnv, null), fetchImpl: () => { calls++ } })
  await assert.rejects(client.request('/analyses'), { code: 'not_configured' })
  assert.equal(calls, 0)
})

test('combines confirmed relative endpoints with the configured base and sends JSON through Fetch', async () => {
  const client = createApiClient({ ...options, baseUrl: 'https://backend.example.org/api/v1/', getHeaders: () => ({ 'X-Example': 'checked' }), fetchImpl: async (url, init) => {
    assert.equal(url, 'https://backend.example.org/api/v1/analyses')
    assert.equal(init.method, 'POST')
    assert.equal(init.headers.get('Accept'), 'application/json')
    assert.equal(init.headers.get('Content-Type'), 'application/json')
    assert.equal(init.headers.get('X-Example'), 'checked')
    assert.equal(init.credentials, 'same-origin')
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    assert.deepEqual(JSON.parse(init.body), { input_type: 'url', content: 'https://example.org/content' })
    return json({ status: 'ok' })
  } })
  assert.equal(await client.request('/analyses', {
    method: 'POST', body: { input_type: 'url', content: 'https://example.org/content' }, decode: (body) => body.status,
  }), 'ok')
  for (const path of ['https://example.net/elsewhere', '//example.net/outside', '/../../outside', '/%2e%2e/outside']) {
    await assert.rejects(client.request(path), { code: 'not_configured' })
  }
})

test('serializes all four formats and keeps original source distinct from content URL', async () => {
  for (const [input_type, content] of [['text', 'A claim'], ['headline', 'A headline'], ['url', 'http://example.org/page']]) {
    const raw = { input_type, content, source_url: 'https://example.org/original', ignored: 'not sent', file: 'blob:preview' }
    assert.deepEqual(serializeAnalysisRequest(raw), { input_type, content, source_url: raw.source_url })
    assert.deepEqual([...serializeAnalysisRequest(raw, { encoding: 'multipart' }).entries()], [
      ['input_type', input_type], ['content', content], ['source_url', raw.source_url],
    ])
  }

  const file = new File([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)], 'claim.png', { type: 'image/png' })
  const payload = serializeAnalysisRequest({ input_type: 'image', file, content: 'garbage', source_url: 'https://example.org/source' })
  assert.ok(payload instanceof FormData)
  assert.equal(payload.get('input_type'), 'image')
  assert.equal(payload.get('file'), file)
  assert.equal(payload.get('source_url'), 'https://example.org/source')
  assert.equal(payload.has('content'), false)
  assert.throws(() => serializeAnalysisRequest({ input_type: 'image', file: 'blob:preview' }), { code: 'invalid_input' })
  assert.throws(() => serializeAnalysisRequest({ input_type: 'image', file }, { encoding: 'json' }), { code: 'not_configured' })
  assert.throws(() => serializeAnalysisRequest({ input_type: 'text', content: 'over limit' }, { limits: { text: 3 } }), { code: 'invalid_input' })
  assert.throws(() => serializeAnalysisRequest({ input_type: 'headline', content: 'x'.repeat(301) }, { limits: { text: 3 } }), { code: 'invalid_input' })

  const client = createApiClient({ ...options, getHeaders: () => ({ 'Content-Type': 'application/json' }), fetchImpl: async (url, init) => {
    assert.equal(init.headers.has('Content-Type'), false)
    const request = new Request('https://backend.example.org' + url, init)
    assert.match(request.headers.get('Content-Type'), /^multipart\/form-data; boundary=/)
    const decoded = await request.formData()
    assert.equal(decoded.get('file').name, 'claim.png')
    assert.deepEqual(await decoded.get('file').bytes(), await file.bytes())
    return json({ status: 'queued' }, { status: 202 })
  } })
  assert.deepEqual(await client.request('/analyses', { method: 'POST', body: payload }), { status: 'queued' })
})

test('serialization applies the same credential-free URL policy as the analyzer form', () => {
  const credentialUrl = 'https://reader:sample@example.org/article'
  assert.throws(() => serializeAnalysisRequest({ input_type: 'url', content: credentialUrl }), { code: 'invalid_input' })
  assert.throws(() => serializeAnalysisRequest({
    input_type: 'headline', content: 'A headline', source_url: credentialUrl,
  }), { code: 'invalid_input' })
})

test('normalizes HTTP codes and never exposes private messages or stack traces', async () => {
  const cases = {
    400: 'invalid_input', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 413: 'payload_too_large',
    422: 'invalid_fields', 429: 'rate_limited', 500: 'server_error', 502: 'bad_gateway',
    503: 'service_unavailable', 504: 'gateway_timeout',
  }
  for (const [status, code] of Object.entries(cases)) {
    const client = createApiClient({ ...options, fetchImpl: () => json({
      error: { code: 'arbitrary_server_error', message: 'private-detail', traceback: 'private-stack' },
    }, { status: Number(status), headers: { 'Retry-After': '2' } }) })
    await assert.rejects(client.request('/analyses'), (error) => (
      error.code === code && error.status === Number(status) && error.retryAfterMs === 2000 &&
      !String(error).includes('private-') && !Object.hasOwn(error, 'cause')
    ))
  }
  for (const code of ['ocr_failed', 'url_extraction_failed', 'search_provider_failed', 'model_unavailable']) {
    const client = createApiClient({ ...options, fetchImpl: () => json({ error: { code } }, { status: 422 }) })
    await assert.rejects(client.request('/analyses'), { code })
  }
})

test('distinguishes network failure, malformed JSON, schema failure and an empty success response', async () => {
  const network = createApiClient({ ...options, fetchImpl() { throw new TypeError('private connection details') } })
  const html = createApiClient({ ...options, fetchImpl: () => new Response('<html>private server stack</html>') })
  const invalid = createApiClient({ ...options, fetchImpl: () => json({ arbitrary: true }) })
  const empty = createApiClient({ ...options, fetchImpl: () => new Response(null, { status: 204 }) })
  await assert.rejects(network.request('/health'), { code: 'network_error' })
  await assert.rejects(html.request('/health'), { code: 'invalid_json' })
  await assert.rejects(invalid.request('/health', { decode() { throw new Error('private schema details') } }), { code: 'invalid_response' })
  assert.equal(await empty.request('/health'), undefined)
})

test('enforces the timeout even when Fetch or response decoding stops responding', async () => {
  for (const fetchImpl of [stalled, () => ({ ok: true, status: 200, json: stalled })]) {
    let signal
    const client = createApiClient({ ...options, timeoutMs: 15, fetchImpl: (url, init) => {
      signal = init.signal
      return fetchImpl()
    } })
    await assert.rejects(client.request('/health'), { code: 'request_timeout' })
    assert.equal(signal.aborted, true)
  }
})

test('cancels before sending and during a request without leaking abort reasons', async () => {
  let calls = 0
  const before = new AbortController()
  const during = new AbortController()
  const client = createApiClient({ ...options, fetchImpl() {
    calls++
    globalThis.queueMicrotask(() => during.abort(new Error('private cancel reason')))
    return stalled()
  } })
  before.abort()
  await assert.rejects(client.request('/health', { signal: before.signal }), { code: 'request_cancelled' })
  assert.equal(calls, 0)
  await assert.rejects(client.request('/health', { signal: during.signal }), { code: 'request_cancelled' })
  assert.equal(calls, 1)
})
