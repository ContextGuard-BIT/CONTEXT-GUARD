import assert from 'node:assert/strict'
import test from 'node:test'
import { File } from 'node:buffer'
import { decodeAnalysisResponse } from '../src/schemas/analysisResponse.js'
import { adaptFastApiResult } from '../src/schemas/fastApiResult.js'
import { confirmedAnalysisContract as contract } from '../src/services/apiContract.js'
import { serializeAnalysisRequest } from '../src/services/analysisSerialization.js'

const request = { input_type: 'text', content: '🌱 grew' }
const payload = {
  status: 'classified', label: 'context_preserved', analyzed_claim: request.content,
  explanation: 'The wording is preserved.', mode: 'model', score: 0, confidence: 1,
  evidence_passages: [{ passage: '🌱 grew' }], evidence_index: 0, evidence: 'grew',
  source_span: { start: 2, end: 6 }, claim_span: { start: 2, end: 6 },
}

test('maps the live verdict and code point highlights without inventing a distortion or analysis ID', () => {
  const result = decodeAnalysisResponse(adaptFastApiResult(payload, request))
  assert.equal(result.id, undefined)
  const [claim] = result.result.claims
  assert.deepEqual(claim.distortions, [])
  assert.equal(claim.verdict.category, 'preserved')
  assert.equal(claim.verdict.score, 0)
  assert.equal(claim.verdict.confidence, 1)
  assert.equal(claim.verdict.sourceFragment, 'grew')
  for (const span of claim.verdict.spans) assert.deepEqual([span.start, span.end, span.fragment], [3, 7, 'grew'])
})

test('retains uncertainty and missing measurements and rejects an unsupported classified label', () => {
  const uncertain = { ...payload, status: 'conflicting_evidence', label: null, confidence: null, score: null }
  const claim = decodeAnalysisResponse(adaptFastApiResult(uncertain, request)).result.claims[0]
  assert.equal(claim.verdict.status, 'conflicting_evidence')
  assert.equal(claim.verdict.confidence, undefined)
  assert.throws(() => adaptFastApiResult({ ...payload, label: 'unknown' }, request))
})

test('sends only FastAPI field names, including the optional source passage and citation', () => {
  const source = { source_passage: 'A passage', source_url: 'https://example.org/reference' }
  for (const mode of ['text', 'headline', 'url']) {
    const content = mode === 'url' ? 'https://example.org/article' : 'Sample'
    const value = serializeAnalysisRequest({ input_type: mode, content, ...source }, contract)
    assert.deepEqual(value, { [mode === 'url' ? 'url' : 'claim']: content, ...source })
  }
  const file = new File(['image'], 'scan.png', { type: 'image/png' })
  const body = serializeAnalysisRequest({ input_type: 'image', file, ...source }, contract)
  assert.deepEqual([...body.keys()], ['image', 'source_url', 'source_passage'])
  assert.equal(body.get('image'), file)
})

for (const [name, changes] of [
  ['missing classified quote', { evidence: null, evidence_index: null, source_span: null }],
  ['missing passage', { evidence_passages: [{ title: 'Only a title' }] }],
  ['nonexistent selected passage', { evidence_index: 3 }],
  ['quote from a different passage', { evidence: 'a different quote', source_span: null }],
  ['highlight selects different words', { source_span: { start: 0, end: 1 } }],
  ['explicit invalid highlight', { source_span: { start: 6, end: 10 } }],
]) {
  test(`rejects a malformed live result with ${name}`, () => {
    assert.throws(() => adaptFastApiResult({ ...payload, ...changes }, request))
  })
}

test('accepts an exact repeated quote with no supplied position', () => {
  const adapted = adaptFastApiResult({ ...payload, evidence_passages: [{ passage: 'grew grew' }], source_span: null }, request)
  const verdict = decodeAnalysisResponse(adapted).result.claims[0].verdict
  assert.equal(verdict.sourceFragment, 'grew')
  assert.ok(!verdict.spans.some(span => span.field === 'passage'))
})
