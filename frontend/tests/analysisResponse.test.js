import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeAnalysisResponse, resolveResultsState } from '../src/schemas/analysisResponse.js'
import { formatAnalysisDate, formatConfidence, shortenText } from '../src/utils/resultFormatting.js'
import { categories } from '../src/constants/categories.js'
import { multiClaimResponse, resultsFixtures } from './fixtures/analysisResults.js'

const getSample = (id) => resolveResultsState({ lookup: resultsFixtures.find((sample) => sample.id === id).lookup })

test('decodes all five classified categories with independent score and confidence values', () => {
  const state = getSample('categories')
  assert.equal(state.status, 'completed')
  assert.deepEqual(new Set(state.result.claims.map(({ verdict }) => verdict.category)), new Set(categories.map(({ id }) => id)))
  assert.deepEqual(state.result.claims.map(({ verdict }) => verdict.score), [46, 0, 71.4, 100, 79])
  assert.deepEqual(state.result.claims.map(({ verdict }) => verdict.confidence), [0.91, 1, 0.8735, 0.96, 0.934])
  assert.equal(decodeAnalysisResponse(multiClaimResponse, multiClaimResponse.analysis_id).id, multiClaimResponse.analysis_id)
})

test('retains evidence references, multiple distortions, fragments and limitations per claim', () => {
  const { claims } = getSample('categories').result
  assert.equal(claims[0].distortions.length, 2)
  assert.equal(claims[0].distortions[0].claimFragment, undefined)
  assert.equal(claims[0].distortions[0].sourceFragment, 'for riders at three central stops')
  assert.deepEqual(claims[0].evidenceIds, ['example-passage-1', 'example-passage-2'])
  assert.equal(claims[0].limitations.length, 1)
  assert.deepEqual(claims[1].distortions, [])
  assert.deepEqual(claims[1].evidenceIds, [])
  assert.deepEqual(claims[1].limitations, [])
})

test('shows uncertain outcomes independently and drops all model metrics or categories', () => {
  for (const [fixture, status] of [['insufficient', 'insufficient_evidence'], ['conflicting', 'conflicting_evidence']]) {
    const [{ verdict, limitations, evidenceIds }] = getSample(fixture).result.claims
    assert.equal(verdict.status, status)
    assert.ok(verdict.explanation)
    assert.ok(limitations.length)
    assert.ok(evidenceIds.length)
    for (const key of ['category', 'score', 'confidence']) assert.equal(verdict[key], undefined)
  }
  assert.equal(getSample('conflicting').result.ocrText, 'First Saturday service, 9 a.m.')
})

test('distinguishes missing, malformed, and genuine zero metrics and refuses unknown categories', () => {
  const { claims, submittedContent, inputType } = getSample('partial').result
  for (const { verdict } of claims) {
    assert.equal(verdict.score, undefined)
    assert.equal(verdict.confidence, undefined)
  }
  assert.equal(claims[2].verdict.status, 'invalid')
  assert.equal(claims[2].verdict.category, undefined)
  assert.equal(submittedContent, undefined)
  assert.equal(inputType, undefined)

  const [claim] = multiClaimResponse.result.claims
  for (const value of [NaN, Infinity, -0.1, 101, '0', null]) {
    const { result } = decodeAnalysisResponse({ claims: [{ ...claim, verdict: { ...claim.verdict, collapse_score: value, confidence: value } }] })
    assert.equal(result.claims[0].verdict.score, undefined)
    assert.equal(result.claims[0].verdict.confidence, undefined)
  }
  const { result } = decodeAnalysisResponse({ claims: [{ ...claim, verdict: { ...claim.verdict, collapse_score: 0, confidence: 0 } }] })
  assert.equal(result.claims[0].verdict.score, 0)
  assert.equal(result.claims[0].verdict.confidence, 0)
})

test('returns invalid for malformed responses, missing required IDs and ambiguous claims', () => {
  const [claim] = multiClaimResponse.result.claims
  for (const input of [null, false, {}, { status: 'unknown' }, { status: 'processing' }, { status: 'completed', result: { claims: [] } }, { claims: [claim, claim] }, { claims: [{ ...claim, claim_text: '  ' }] }, { claims: [{ ...claim, claim_id: 3 }] }]) {
    assert.equal(decodeAnalysisResponse(input).status, 'invalid')
  }
  assert.equal(decodeAnalysisResponse(multiClaimResponse, 'different-id').status, 'invalid')
  assert.equal(getSample('invalid').status, 'invalid')
})

test('supports job states and distinguishes a disconnected lookup from a confirmed missing result', () => {
  for (const status of ['empty', 'loading', 'queued', 'processing', 'failed', 'cancelled', 'unavailable']) {
    assert.equal(getSample(status).status, status)
  }
  assert.equal(resolveResultsState({ analysisId: 'some-id' }).status, 'unavailable')
  assert.equal(resolveResultsState({ analysisId: 'some-id', lookup: { status: 'not_found' } }).status, 'not_found')
})

test('validates optional link and timestamp before exposing them to the dashboard', () => {
  const { result } = getSample('categories')
  assert.equal(result.sourceUrl, 'https://example.org/transit/pilot-report')
  assert.ok(formatAnalysisDate(result.analyzedAt))
  const unsafe = decodeAnalysisResponse({
    ...multiClaimResponse.result, source_url: 'javascript:alert(1)', analyzed_at: '2026-02-30T10:00:00Z',
    normalized_text: 7, ocr_text: [],
  }).result
  assert.equal(unsafe.sourceUrl, undefined)
  assert.equal(unsafe.analyzedAt, undefined)
  assert.equal(unsafe.normalizedText, undefined)
  assert.equal(unsafe.ocrText, undefined)
})

test('formats confidence as a percentage without presenting fractional extremes as zero or 100', () => {
  const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 })
  for (const value of [0, 0.8735, 1]) assert.equal(formatConfidence(value), percent.format(value))
  assert.equal(formatConfidence(0.000003), '<0.01%')
  assert.equal(formatConfidence(0.999999), '>99.99%')
})

test('shortens result snippets at whole grapheme boundaries, including combined accents and emoji', () => {
  assert.equal(shortenText('🛰️A short claim', 1), '🛰️…')
  assert.equal(shortenText('👩‍🔬e\u0301🧪 report', 2), '👩‍🔬e\u0301…')
  assert.equal(shortenText('👩‍🔬e\u0301', 2), '👩‍🔬e\u0301')
  assert.equal(shortenText('', 0), '')
})
