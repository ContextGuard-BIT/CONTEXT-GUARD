import assert from 'node:assert/strict'
import test from 'node:test'
import { adminSections, adminSectionUrl, findAdminSection, trainedCategories } from '../src/constants/admin.js'
import { normalizeAdminSection, normalizeConfusionMatrix } from '../src/schemas/adminResponse.js'
import { createApiClient } from '../src/services/api.js'
import { integrationConfig } from '../src/services/apiConfig.js'
import { createAdminService, resolveAdminAccess } from '../src/services/adminService.js'
import { ApiError } from '../src/services/apiErrors.js'
import { evaluationsComparable, validateAdminDraft, visibleAdminRows } from '../src/utils/adminPresentation.js'

test('admin navigation resolves the normal routes, login alias and unknown sections', () => {
  assert.equal(adminSections.length, 8)
  for (const section of adminSections) {
    assert.equal(findAdminSection(section.path), section)
    assert.equal(adminSectionUrl('/admin', section.path), section.path ? '/admin/' + section.path : '/admin')
  }
  assert.equal(findAdminSection('login')?.id, 'overview')
  assert.equal(findAdminSection('other'), undefined)
})

test('unconfigured admin service makes no requests and has no write methods', async () => {
  const request = test.mock.fn()
  const service = createAdminService({ client: { available: true, request } })
  assert.equal(service.configured, false)
  assert.equal(await service.checkAccess(), 'not_configured')
  await assert.rejects(service.read('overview'), { code: 'not_configured' })
  assert.deepEqual(Object.keys(service), ['configured', 'checkAccess', 'read'])
  assert.equal(request.mock.callCount(), 0)
})

test('admin access requires explicit authorization and valid session expiry', () => {
  assert.equal(resolveAdminAccess({ session: { admin_authorized: true } }), 'not_configured')
  assert.equal(resolveAdminAccess({ configured: true, checking: true }), 'checking')
  assert.equal(resolveAdminAccess({ configured: true }), 'unauthorized')
  assert.equal(resolveAdminAccess({ configured: true, session: { admin_authorized: 'true' } }), 'unauthorized')
  assert.equal(resolveAdminAccess({ configured: true, session: { admin_authorized: true, expires_at: 'tomorrow' } }), 'unauthorized')
  assert.equal(resolveAdminAccess({ configured: true, session: { admin_authorized: true, expires_at: '2025-01-01T00:00:00Z' }, now: Date.parse('2025-01-01T00:00:00Z') }), 'expired')
  assert.equal(resolveAdminAccess({ configured: true, session: { status: 'expired' } }), 'expired')
  assert.equal(resolveAdminAccess({ configured: true, session: { admin_authorized: true } }), 'authorized')
  assert.equal(resolveAdminAccess({ configured: true, error: new ApiError('forbidden', { status: 403 }) }), 'unauthorized')
  assert.equal(resolveAdminAccess({ configured: true, error: new ApiError('service_unavailable', { status: 503 }) }), 'unavailable')
})

test('future scoped reads require a confirmed endpoint and server-side session response', async () => {
  const contract = { endpoints: { session: '/session', reads: { overview: '/overview' } } }
  const env = { VITE_API_BASE_URL: '/api/v1', VITE_API_INTEGRATION_ENABLED: 'true' }
  const calls = []
  let session = { admin_authorized: false }
  const client = createApiClient({
    ...integrationConfig(env, contract),
    fetchImpl: async (path, { method }) => {
      calls.push([method, path])
      return globalThis.Response.json(path.endsWith('/session') ? session : { analyses_total: 0 })
    },
  })
  const service = createAdminService({ client, contract })
  await assert.rejects(service.read('sources'), { code: 'capability_unavailable' })
  await assert.rejects(service.read('overview'), { code: 'forbidden' })
  assert.deepEqual(calls, [['GET', '/api/v1/session']])
  session = { admin_authorized: true }
  assert.deepEqual(await service.read('overview'), { analyses_total: 0 })
  assert.deepEqual(calls, [['GET', '/api/v1/session'], ['GET', '/api/v1/session'], ['GET', '/api/v1/overview']])
})

test('counts, uncertain outcomes and independent service states distinguish zero from missing', () => {
  assert.deepEqual(normalizeAdminSection('overview', null), {})
  assert.deepEqual(normalizeAdminSection('overview', {
    analyses_total: 0, analyses_completed: -1, source_count: Infinity, dataset_count: 1.5,
    updated_at: '2025-02-30T10:00:00Z', services: { api: 'available', ml: 'other' },
    distribution: { preserved: 0, omitted: null, conflicting_evidence: 12 },
    uncertain: { insufficient_evidence: 2, conflicting_evidence: 0 },
  }), {
    analyses_total: 0, services: { api: 'available' }, distribution: { preserved: 0 },
    uncertain: { insufficient_evidence: 2, conflicting_evidence: 0 },
  })
})

test('catalogs require unique identifiers, discard unsafe links and accept safe source URLs', () => {
  const values = normalizeAdminSection('sources', { items: [
    { title: 'Missing identifier' }, { id: 'unsafe', title: 'Unsafe', url: 'javascript:alert(1)', domain: 'example.org' },
    { id: 'credentialed', url: 'https://name:pass@example.org/' },
    { id: 'valid', title: 'Valid', url: 'https://archive.example.org/item' }, { id: 'valid' },
  ] })
  assert.deepEqual(values.items, [
    { id: 'unsafe', title: 'Unsafe' }, { id: 'credentialed' },
    { id: 'valid', title: 'Valid', url: 'https://archive.example.org/item', domain: 'archive.example.org' },
  ])
  assert.deepEqual(normalizeAdminSection('datasets', { items: [{ id: 'ds', test_count: 0, train_count: '18' }] }),
    { items: [{ id: 'ds', test_count: 0 }] })
})

test('logs and index metadata use explicitly sanitized public fields', () => {
  assert.deepEqual(normalizeAdminSection('logs', { items: [{
    id: 'event', severity: 'error', public_message: 'Index refresh failed.', message: 'raw', stack: 'raw', token: 'raw',
  }] }), { items: [{ id: 'event', severity: 'error', public_message: 'Index refresh failed.' }] })
  assert.deepEqual(normalizeAdminSection('retrieval', { index: { id: 'index', error: 'raw', dimension: 0, document_count: 0 } }),
    { runs: [], index: { id: 'index', document_count: 0 } })
})

test('catalog filtering combines query and status, sorting keeps missing values last and pagination clamps', () => {
  const rows = [
    { title: 'Transit record', status: 'ready', count: 10 }, { title: 'transit update', status: 'ready', count: 2 },
    { title: 'Transit draft', status: 'pending', count: 3 }, { title: 'Transit notice', status: 'ready' },
    { title: 'Other notice', status: 'ready', count: 0 },
  ]
  const criteria = { query: ' TRANSIT ', filters: { status: 'ready' }, sortKey: 'count', pageSize: 2 }
  const first = visibleAdminRows(rows, criteria)
  assert.deepEqual(first, { rows: [rows[1], rows[0]], total: 3, current: 1, pageCount: 2 })
  assert.deepEqual(visibleAdminRows(rows, { ...criteria, direction: -1, page: 8 }), {
    rows: [rows[3]], total: 3, current: 2, pageCount: 2,
  })
  assert.equal(visibleAdminRows(rows, { query: 'absent' }).total, 0)
  assert.deepEqual(rows.map(({ count }) => count), [10, 2, 3, undefined, 0])
})

test('classification and retrieval metrics retain valid ratios and units without inferring missing values', () => {
  assert.deepEqual(normalizeAdminSection('evaluation', {}).runs, [])
  const [evaluation] = normalizeAdminSection('evaluation', { runs: [{
    id: 'a', metrics: { accuracy: 1, f1: 0, macro_f1: 1.1, micro_f1: '0.8', recall: -1 },
    per_class: { preserved: { f1: 0, support: 0 }, conflicting_evidence: { support: 5 } },
  }] }).runs
  assert.deepEqual(evaluation.metrics, { accuracy: 1, f1: 0 })
  assert.deepEqual(evaluation.per_class, { preserved: { f1: 0, support: 0 } })
  assert.deepEqual(evaluation.matrix, { status: 'missing' })
  const [retrieval] = normalizeAdminSection('retrieval', { runs: [{
    id: 'r', recall_at: { 0: .4, 5: 0, 10: .8, 20: 1.2, '05': .1 }, precision: .2, mrr: -1, latency_ms: 0,
  }] }).runs
  assert.deepEqual(retrieval, { id: 'r', recall_at: { 5: 0, 10: .8 }, precision: .2, latency_ms: 0 })
})

test('confusion matrix preserves service axes, order and cells and rejects invalid dimensions', () => {
  const labels = trainedCategories.map(({ id }) => id)
  const values = Array.from({ length: 5 }, (_, row) => Array.from({ length: 5 }, (_, col) => row * 5 + col))
  const raw = { row_axis: 'predicted', column_axis: 'actual', row_labels: labels.toReversed(), column_labels: labels, cells: values }
  assert.deepEqual(normalizeConfusionMatrix(raw), {
    status: 'ready', rowAxis: 'predicted', columnAxis: 'actual', rows: labels.toReversed(), columns: labels, cells: values,
  })
  for (const value of [
    { ...raw, row_axis: 'actual' }, { ...raw, cells: values.slice(1) }, { ...raw, cells: [[], ...values.slice(1)] },
    { ...raw, cells: [[-1, 1, 2, 3, 4], ...values.slice(1)] },
    { ...raw, row_labels: ['conflicting_evidence', ...labels.slice(1)] }, { ...raw, row_labels: Array(5).fill(labels[0]) },
  ]) assert.deepEqual(normalizeConfusionMatrix(value), { status: 'invalid' })
  assert.deepEqual(normalizeConfusionMatrix(), { status: 'missing' })
})

test('evaluation comparison requires distinct runs and matching protocol, dataset version and support', () => {
  const base = { id: 'a', comparison_key: 'fixed', dataset: 'test', dataset_version: '1', methodology: 'same split', sample_count: 25 }
  assert.equal(evaluationsComparable(base, { ...base, id: 'b' }), true)
  assert.equal(evaluationsComparable(base, base), false)
  for (const field of ['comparison_key', 'dataset', 'dataset_version', 'methodology', 'sample_count']) {
    assert.equal(evaluationsComparable(base, { ...base, id: 'b', [field]: undefined }), false)
  }
})

test('draft validation checks source URLs and file metadata without submitting or opening files', () => {
  assert.deepEqual(Object.keys(validateAdminDraft('source', {})), ['name', 'url'])
  assert.ok(validateAdminDraft('source', { name: 'Source', url: 'https://name:pass@example.org/' }).url)
  assert.deepEqual(validateAdminDraft('source', { name: 'Source', url: 'https://example.org/' }), {})
  assert.deepEqual(validateAdminDraft('source', { name: 'Metadata only' }, { editing: true }), {})
  assert.ok(validateAdminDraft('dataset', { name: 'Dataset', file: { name: 'file.json', size: 0 } }).file)
  assert.ok(validateAdminDraft('dataset', { name: 'Dataset', version: '1', file: { name: 'file.exe', size: 100 } }).file)
  assert.deepEqual(validateAdminDraft('dataset', { name: 'Dataset', version: '1', file: { name: 'file.JSONL', size: 100 } }), {})
})
