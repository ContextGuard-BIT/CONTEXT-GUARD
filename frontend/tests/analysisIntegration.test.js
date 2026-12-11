import assert from 'node:assert/strict'
import { setImmediate, setTimeout } from 'node:timers/promises'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { ApiError } from '../src/services/apiErrors.js'
import { proposedAnalysisEndpoints } from '../src/services/apiContract.js'
import { createAnalysisService } from '../src/services/analysisService.js'
import { createAnalysisWorkflow } from '../src/services/analysisWorkflow.js'
import { waitForAnalysis } from '../src/services/analysisPolling.js'
import { multiClaimResponse, resultsFixtures } from './fixtures/analysisResults.js'

const { Response, AbortController } = globalThis
const fixture = (id) => resultsFixtures.find((sample) => sample.id === id).lookup.response
const json = (value, options) => Response.json(value, options)
const request = { input_type: 'text', content: 'A sample claim.', source_url: 'https://example.org/source' }
const queued = { analysis_id: 'job-1', status: 'queued' }
const processing = { analysis_id: 'job-1', status: 'processing', stage: 'semantic_analysis' }
const completed = { ...multiClaimResponse, analysis_id: 'job-1' }
const timing = { intervalMs: 1, maxWaitMs: 5000 }

function mockedService(fetchImpl, details = {}) {
  const client = createApiClient({ baseUrl: '/api/v1', enabled: true, fetchImpl })
  return createAnalysisService({ client, contract: { endpoints: proposedAnalysisEndpoints, ...details } })
}

function recorder(service, options = timing) {
  const changes = []
  return { changes, workflow: createAnalysisWorkflow(service, (state) => changes.push(state), options) }
}

test('keeps every proposed operation inert without a configured mapping', async () => {
  let requests = 0
  const client = createApiClient({ baseUrl: '/api/v1', enabled: true, fetchImpl: () => { requests++ } })
  const service = createAnalysisService({ client })
  for (const call of [
    () => service.checkHealth(), () => service.getCapabilities(), () => service.submit(request),
    () => service.getStatus('job'), () => service.getResult('job'), () => service.cancel('job'),
  ]) {
    await assert.rejects(Promise.resolve().then(call), { code: 'not_configured' })
  }
  assert.deepEqual(await service.checkConnectivity(), { status: 'not_configured' })
  const { workflow, changes } = recorder(service)
  assert.equal((await workflow.submit(request)).status, 'unavailable')
  assert.deepEqual(changes.map(({ status }) => status), ['submitting', 'unavailable'])
  assert.equal(requests, 0)
})

test('normalizes synchronous, asynchronous and incomplete responses without inferring findings', async () => {
  const responses = [multiClaimResponse.result, fixture('insufficient'), fixture('conflicting'), queued, processing,
    { ...processing, stage: 'private unknown status text' }, { ...processing, status: 'cancelled' },
    { ...processing, status: 'failed', error: { code: 'ocr_failed', message: 'private' } }, { status: 'completed', result: [] }]
  const service = mockedService((url, init) => {
    assert.equal(url, '/api/v1/analyses')
    assert.equal(init.method, 'POST')
    assert.deepEqual(JSON.parse(init.body), request)
    return json(responses.shift())
  })
  const sync = await service.submit(request)
  assert.equal(sync.status, 'completed')
  assert.equal(sync.result.claims.length, 5)
  assert.equal(sync.result.claims[1].verdict.score, 0)
  for (const status of ['insufficient_evidence', 'conflicting_evidence']) {
    const verdict = (await service.submit(request)).result.claims[0].verdict
    assert.equal(verdict.status, status)
    assert.equal(verdict.score, undefined)
  }
  assert.deepEqual(await service.submit(request), { status: 'queued', id: 'job-1' })
  assert.deepEqual(await service.submit(request), { ...queuedResponse('processing'), stage: 'semantic_analysis' })
  assert.deepEqual(await service.submit(request), queuedResponse('processing'))
  assert.deepEqual(await service.submit(request), queuedResponse('cancelled'))
  assert.deepEqual(await service.submit(request), { ...queuedResponse('failed'), errorCode: 'ocr_failed' })
  await assert.rejects(service.submit(request), { code: 'invalid_response' })
})

function queuedResponse(status) {
  return { status, id: 'job-1' }
}

test('supports a confirmed split result route and a custom wire adapter', async () => {
  const paths = []
  const service = mockedService((url, init) => {
    paths.push([url, init.method])
    if (init.method === 'POST') return json({ payload: queued }, { status: 202 })
    if (url.endsWith('/details')) return json({ payload: completed })
    return json({ payload: { ...queued, status: 'completed' } })
  }, {
    endpoints: { submit: '/jobs', status: '/jobs/{id}', result: '/jobs/{id}/details' },
    adaptResponse: (value) => value.payload,
  })
  const { workflow, changes } = recorder(service)
  assert.equal((await workflow.submit(request)).status, 'completed')
  assert.deepEqual(paths, [['/api/v1/jobs', 'POST'], ['/api/v1/jobs/job-1', 'GET'], ['/api/v1/jobs/job-1/details', 'GET']])
  assert.deepEqual(changes.map(({ status }) => status), ['submitting', 'queued', 'completed'])
})

test('validates lookup IDs and separates server-confirmed cancellation from a stopped browser wait', async () => {
  const calls = []
  const service = mockedService((url, init) => {
    calls.push([url, init.method])
    return json({ ...queued, status: init.method === 'POST' ? 'cancelled' : 'processing' })
  })
  assert.equal((await service.cancel('job-1')).status, 'cancelled')
  await assert.rejects(service.getResult('job-1'), { code: 'invalid_response' })
  await assert.rejects(service.getStatus('different-id'), { code: 'invalid_response' })
  await assert.rejects(Promise.resolve().then(() => service.getStatus('..')), { code: 'invalid_input' })
  assert.deepEqual(calls, [
    ['/api/v1/analyses/job-1/cancel', 'POST'], ['/api/v1/analyses/job-1', 'GET'], ['/api/v1/analyses/different-id', 'GET'],
  ])
  const withoutCancel = mockedService(() => assert.fail('No request expected'), { endpoints: { status: '/analyses/{id}' } })
  assert.equal(withoutCancel.canCancel, false)
  await assert.rejects(Promise.resolve().then(() => withoutCancel.cancel('job-1')), { code: 'capability_unavailable' })
})

test('checks reachability on demand and keeps capability and unsupported-response states separate', async () => {
  for (const [response, expected] of [
    [() => json({ analysis: true, ocr: false, input_types: ['text', 'image', 'future-mode'] }), 'available'],
    [() => json({ analysis: false }), 'analysis_unavailable'],
    [() => json({ status: 'unexpected' }), 'invalid_response'],
    [() => json({ error: {} }, { status: 503 }), 'unavailable'],
  ]) {
    let calls = 0
    const service = mockedService((url) => {
      calls++
      return url.endsWith('/health') ? json({ status: 'ok' }) : response()
    })
    assert.equal(calls, 0)
    const states = []
    const result = await service.checkConnectivity({ onChange: (state) => states.push(state.status) })
    assert.equal(calls, 2)
    assert.deepEqual(states, ['checking', expected])
    if (expected === 'available') assert.deepEqual(result.capabilities, { analysis: true, ocr: false, inputTypes: ['text', 'image'] })
  }
})

test('polls one read at a time, retries transient GET errors and stops at a terminal state', async () => {
  let calls = 0
  let inFlight = 0
  const updates = []
  const service = { async getStatus() {
    calls++
    assert.equal(++inFlight, 1)
    await setImmediate()
    inFlight--
    if (calls === 1) throw new ApiError('rate_limited', { retryAfterMs: 1 })
    return queuedResponse(calls === 2 ? 'processing' : 'failed')
  } }
  const end = await waitForAnalysis(service, 'job-1', { ...timing, onUpdate: (state) => updates.push(state.status) })
  assert.equal(end.status, 'failed')
  await setTimeout(5)
  assert.equal(calls, 3)
  assert.deepEqual(updates, ['processing'])
})

test('limits consecutive retries and enforces the overall wait limit against an unresponsive read', async () => {
  let tries = 0
  const failures = { async getStatus() { tries++; throw new ApiError('network_error') } }
  await assert.rejects(waitForAnalysis(failures, 'job-1', { ...timing, maxTransientFailures: 1 }), { code: 'network_error' })
  assert.equal(tries, 2)
  let readSignal
  const stalled = { getStatus(id, { signal }) {
    readSignal = signal
    return new Promise(() => {})
  } }
  await assert.rejects(waitForAnalysis(stalled, 'job-1', { immediate: true, maxWaitMs: 20 }), { code: 'poll_timeout' })
  assert.equal(readSignal.aborted, true)
})

test('prevents duplicate submission, ignores a late response after a newer request, and retains the newest state', async () => {
  const posts = []
  const service = { submit(input, { signal }) { return new Promise((resolve) => posts.push({ input, signal, resolve })) } }
  const { changes, workflow } = recorder(service)
  const old = workflow.submit(request)
  assert.equal(workflow.submit(request), undefined)
  await setImmediate()
  assert.equal(posts.length, 1)
  workflow.clear()
  assert.equal(posts[0].signal.aborted, true)
  const newer = workflow.submit({ ...request, content: 'Updated claim.' })
  await setImmediate()
  assert.equal(posts.length, 2)
  posts[1].resolve({ status: 'completed', id: 'new' })
  await newer
  posts[0].resolve({ status: 'completed', id: 'old' })
  await old
  assert.equal(changes.at(-1).id, 'new')
  assert.ok(!changes.some(({ id }) => id === 'old'))
})

test('cleans up polls on navigation and resumes a locally interrupted job with GET only', async () => {
  let posts = 0
  let reads = 0
  let resolveRead
  let beginRead
  const readStarted = new Promise((resolve) => { beginRead = resolve })
  const service = {
    async submit() { posts++; return queuedResponse('queued') },
    getStatus(id, { signal }) {
      reads++
      if (reads === 2) return Promise.resolve(queuedResponse('cancelled'))
      beginRead(signal)
      return new Promise((resolve) => { resolveRead = resolve })
    },
    cancel() { assert.fail('Stopping a browser wait must not call the server cancellation route') },
  }
  const { changes, workflow } = recorder(service)
  const first = workflow.submit(request)
  const signal = await readStarted
  workflow.stopWaiting()
  assert.equal(signal.aborted, true)
  await first
  resolveRead(queuedResponse('completed'))
  const stopped = changes.at(-1)
  assert.equal(stopped.status, 'interrupted')
  assert.equal(stopped.recoverable, true)
  await workflow.resume(stopped.id)
  assert.equal(posts, 1)
  assert.equal(reads, 2)
  assert.equal(changes.at(-1).status, 'cancelled')

  const navigation = recorder({ async submit() { return queuedResponse('queued') }, getStatus() { assert.fail('Polling after navigation') } }, { intervalMs: 100, maxWaitMs: 5000 })
  const pending = navigation.workflow.submit(request)
  await setImmediate()
  navigation.workflow.dispose()
  await pending
  assert.deepEqual(navigation.changes.map(({ status }) => status), ['submitting', 'queued'])
})

test('never retries a POST automatically and exposes a safe ambiguous-acceptance state', async () => {
  let posts = 0
  const { changes, workflow } = recorder({ async submit() { posts++; throw new ApiError('request_timeout') } })
  const state = await workflow.submit(request)
  assert.equal(posts, 1)
  assert.deepEqual(changes.map(({ status }) => status), ['submitting', 'failed'])
  assert.equal(state.acceptanceUnknown, true)
  assert.equal(state.recoverable, false)
})

test('aborts the local polling timer without fetching another status', async () => {
  const stop = new AbortController()
  const waiting = waitForAnalysis({ getStatus() { assert.fail('Read after abort') } }, 'job-1', {
    signal: stop.signal, intervalMs: 100, maxWaitMs: 5000,
  })
  stop.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
})

test('repeated local stops abort an in-flight submission once and preserve ambiguous acceptance', async () => {
  let startPost
  const started = new Promise((resolve) => { startPost = resolve })
  const { workflow, changes } = recorder({
    submit(input, { signal }) {
      return new Promise((resolve) => startPost({ signal, resolve }))
    },
    cancel() { assert.fail('Local stop must never send a cancellation request') },
    getStatus() { assert.fail('No status read is possible before an ID is available') },
  })
  const submitted = workflow.submit(request)
  const post = await started
  workflow.stopWaiting()
  workflow.stopWaiting()
  workflow.dispose()
  assert.equal(post.signal.aborted, true)
  post.resolve(queuedResponse('queued'))
  await submitted
  assert.deepEqual(changes.map(({ status }) => status), ['submitting', 'interrupted'])
  assert.equal(changes[1].acceptanceUnknown, true)
  assert.equal(changes[1].recoverable, false)
})


test('analyzer retains the public page failure reason without suggesting a duplicate submission', async () => {
  const detail = 'The source website returned HTTP 403. ContextGuard could not read the page.'
  const { workflow } = recorder(mockedService(() => json({ detail, error: { code: 'analysis_failure' } }, { status: 502 })))
  const state = await workflow.submit(request)
  assert.equal(state.status, 'failed')
  assert.equal(state.publicReason, detail)
  assert.equal(state.acceptanceUnknown, false)
})

test('analyzer discards unmarked, malformed and excessively long error details', async () => {
  for (const payload of [
    { detail: 'private-error' },
    { detail: 'private-error', error: { code: 'unknown' } },
    { detail: ['private-error'], error: { code: 'analysis_failure' } },
    { detail: 'line one\nprivate-error', error: { code: 'analysis_failure' } },
    { detail: 'x'.repeat(301), error: { code: 'analysis_failure' } },
  ]) {
    const { workflow } = recorder(mockedService(() => json(payload, { status: 422 })))
    const state = await workflow.submit(request)
    assert.equal(state.errorCode, 'invalid_fields')
    assert.equal(state.publicReason, undefined)
  }
})
