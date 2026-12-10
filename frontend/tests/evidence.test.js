import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeAnalysisResponse, resolveResultsState } from '../src/schemas/analysisResponse.js'
import { comparisonCandidates, resolveTextHighlights } from '../src/utils/evidenceHighlights.js'
import { availableEvidenceSorts, filterEvidence, sortEvidence, summarizeEvidence } from '../src/utils/evidencePresentation.js'
import { formatPublicationDate, formatReportedNumber } from '../src/utils/resultFormatting.js'
import { multiClaimResponse, resultsFixtures } from './fixtures/analysisResults.js'

const categories = decodeAnalysisResponse(multiClaimResponse).result.claims
const [omitted, preserved, , , numerical] = categories
const getClaim = (id) => resolveResultsState({ lookup: resultsFixtures.find((sample) => sample.id === id).lookup }).result.claims[0]
const ids = (records) => records.map(({ id }) => id)
const toHighlights = (value, candidates) => resolveTextHighlights(value, candidates).map(({ start, end }) => value.slice(start, end))

test('counts actual passages by stance, preserves unknowns, and distinguishes passages from sources', () => {
  assert.deepEqual(summarizeEvidence(omitted.evidence), {
    passages: 5,
    stanceCounts: { supports: 1, opposes: 1, mixed: 1, inconclusive: 1 },
    unknownStance: 1,
    confirmedOriginal: true,
    metadataOnly: 1,
    identifiedSources: 3,
  })
  assert.equal(summarizeEvidence(preserved.evidence).confirmedOriginal, false)
})

test('groups source IDs and canonical URLs without treating different pages on a domain as the same source', () => {
  const sources = [
    { sourceId: 'registered', url: 'https://example.org/report#metrics' },
    { url: 'https://example.org/report#summary' },
    { url: 'https://example.org/different-report' },
    { url: 'https://EXAMPLE.org/different-report#top' },
    {},
  ]
  assert.equal(summarizeEvidence(sources).identifiedSources, 2)
})

test('filters all four stances, leaves undetermined records in All, and resets naturally with a new claim array', () => {
  assert.deepEqual(ids(filterEvidence(omitted.evidence, 'supports')), ['example-supporting'])
  assert.deepEqual(ids(filterEvidence(omitted.evidence, 'opposes')), ['example-passage-1'])
  assert.deepEqual(ids(filterEvidence(omitted.evidence, 'mixed')), ['example-passage-2'])
  assert.deepEqual(ids(filterEvidence(omitted.evidence, 'inconclusive')), ['example-unclear'])
  assert.deepEqual(filterEvidence(preserved.evidence, 'opposes'), [])
  assert.ok(ids(filterEvidence(omitted.evidence, 'all')).includes('example-unknown'))
})

test('sorts only on available metadata, with stable ties and missing values last', () => {
  const original = ids(omitted.evidence)
  assert.deepEqual(ids(sortEvidence(omitted.evidence, 'backend')), original)
  assert.deepEqual(ids(sortEvidence(omitted.evidence, 'relevance')).slice(0, 4), ['example-passage-1', 'example-passage-2', 'example-supporting', 'example-unclear'])
  assert.deepEqual(ids(sortEvidence(omitted.evidence, 'credibility')).slice(0, 3), ['example-passage-1', 'example-passage-2', 'example-supporting'])
  assert.equal(sortEvidence(omitted.evidence, 'newest')[0].id, 'example-supporting')
  assert.equal(sortEvidence(omitted.evidence, 'oldest')[0].id, 'example-passage-1')
  assert.equal(sortEvidence(omitted.evidence, 'oldest').at(-1).id, 'example-meta-only')
  assert.deepEqual(ids(omitted.evidence), original)
  assert.deepEqual(ids(availableEvidenceSorts(getClaim('partial-evidence').evidence)), ['backend'])
})

test('rejects unsafe URLs and duplicate evidence IDs while preserving usable text and other fields', () => {
  const omittedRecord = omitted.evidence.find(({ id }) => id === 'example-unknown')
  assert.equal(omittedRecord.title, '<img src="https://example.org/illustrative.svg">')
  assert.equal(omittedRecord.url, undefined)
  assert.equal(omittedRecord.domain, undefined)
  assert.equal(omittedRecord.publicationDate, undefined)
  assert.equal(omittedRecord.relevance, undefined)
  assert.equal(omittedRecord.credibility, undefined)
  assert.equal(omittedRecord.stance, undefined)
  assert.equal(getClaim('partial-evidence').evidence[0].url, undefined)
  assert.deepEqual(ids(getClaim('partial-evidence').evidence), ['example-partial'])

  const invalidUrl = 'https://user:password@example.org/'
  const claim = decodeAnalysisResponse({ claims: [{ claim_id: 'id', claim_text: 'example', evidence: [
    { evidence_id: 'a', url: invalidUrl, source_role: ['confirmed_original'] },
    { evidence_id: 'b', url: 'ftp://example.org/', publication_date: '2026-13-01' },
    { evidence_id: 'c', url: 'HTTP://example.org/path' },
    { title: 'no identifier', passage: 'Not resolvable' },
  ] }] }).result.claims[0]
  assert.deepEqual(claim.evidence.map(({ url }) => url), [undefined, undefined, 'HTTP://example.org/path'])
  assert.equal(claim.evidence[0].sourceRole, undefined)
  assert.equal(claim.evidence[1].publicationDate, undefined)
})

test('links explicit forward and reverse references within a claim and leaves missing IDs unresolved', () => {
  assert.deepEqual(omitted.distortions[0].evidenceIds, ['example-passage-1'])
  assert.deepEqual(omitted.distortions[1].evidenceIds, ['example-passage-2'])
  const partial = getClaim('partial-evidence')
  assert.deepEqual(partial.distortions[1].evidenceIds, ['example-partial', 'example-duplicate', 'example-missing-passage'])
  assert.ok(!partial.evidence.some(({ id }) => id === 'example-missing-passage'))

  const { distortions } = decodeAnalysisResponse({ claims: [{ claim_id: 'id', claim_text: 'example',
    evidence: [{ evidence_id: 'e', distortion_ids: ['duplicate'] }],
    distortions: [{ distortion_id: 'duplicate', type: 'First' }, { distortion_id: 'duplicate', type: 'Second' }],
  }] }).result.claims[0]
  assert.deepEqual(distortions.map(({ evidenceIds }) => evidenceIds), [[], []])
})

test('validates offsets, rejects repeated or unmatched fragments, and avoids substring guesses', () => {
  const text = 'Saturday or Saturday. Wait changed to 18%.'
  assert.deepEqual(resolveTextHighlights(text, [{ fragment: 'Saturday' }, { fragment: 'Sunday' }, { fragment: '8%' }]), [])
  assert.deepEqual(toHighlights(text, [{ fragment: 'Saturday', range: { start: 12, end: 20 } }]), ['Saturday'])
  assert.deepEqual(resolveTextHighlights(text, [
    { fragment: 'Wait', range: { start: 0, end: 4 } },
    { fragment: 'Wait', range: { start: '22', end: '26' } },
    { fragment: '18%', range: { start: -1, end: 200 } },
    { fragment: 'Saturday', range: { start: 12.5, end: 20 } },
  ]), [])
})

test('merges valid overlapping ranges and preserves Unicode grapheme boundaries', () => {
  const text = 'A 👩‍💻 reviewed Cafe\u0301 and Cafe\u0301.'
  const first = text.indexOf('Cafe')
  const second = text.lastIndexOf('Cafe')
  assert.deepEqual(resolveTextHighlights(text, [{ fragment: '👩', range: { start: 2, end: 4 } }, { fragment: 'Cafe', range: { start: first, end: first + 4 } }]), [])
  assert.deepEqual(toHighlights(text, [
    { fragment: 'reviewed', range: { start: text.indexOf('reviewed'), end: text.indexOf('reviewed') + 8 } },
    { fragment: 'reviewed Cafe\u0301', range: { start: text.indexOf('reviewed'), end: first + 5 } },
    { fragment: 'Cafe\u0301', range: { start: second, end: second + 5 } },
  ]), ['reviewed Cafe\u0301', 'Cafe\u0301'])
})

test('uses scoped backend findings only and never falls back after invalid ranges', () => {
  const [source, timing] = omitted.evidence
  assert.deepEqual(toHighlights(source.passage, comparisonCandidates(omitted.distortions, source.id, 'passage')), ['for riders at three central stops'])
  assert.deepEqual(toHighlights(timing.passage, comparisonCandidates(omitted.distortions, timing.id, 'passage')), ['a short survey period'])
  assert.deepEqual(comparisonCandidates(omitted.distortions, 'unrelated', 'passage'), [])
  assert.deepEqual(comparisonCandidates(preserved.distortions, preserved.evidence[0].id, 'passage'), [])
  assert.deepEqual(toHighlights(numerical.evidence[0].passage, comparisonCandidates(numerical.distortions, 'example-passage-1', 'passage')), ['8%'])
  const partial = getClaim('partial-evidence')
  assert.deepEqual(toHighlights(partial.evidence[0].passage, comparisonCandidates(partial.distortions, 'example-partial', 'passage')), [])
  assert.deepEqual(comparisonCandidates([{ evidenceIds: ['a', 'b'], spans: [], sourceFragment: 'scope' }], 'a', 'passage'), [])
})

test('preserves uncertainty, technical ranges and backend numerical values without inference', () => {
  for (const preview of ['insufficient', 'conflicting']) {
    const claim = getClaim(preview)
    assert.ok(claim.evidence.length)
    assert.equal(claim.verdict.score, undefined)
    assert.equal(claim.verdict.confidence, undefined)
  }
  const partial = getClaim('partial-evidence')
  assert.equal(partial.evidence[0].semanticSimilarity, -0.35)
  assert.equal(partial.evidence[0].nli.entailment, undefined)
  assert.equal(partial.evidence[0].nli.neutrality, 0.84)
  assert.ok(omitted.technical.features.some(({ value }) => value === false))
  assert.ok(omitted.technical.features.some(({ value }) => value === 0))
  assert.equal(formatReportedNumber(numerical.distortions[0].numericalChange.claim), '80%')
  assert.equal(formatReportedNumber(numerical.distortions[0].numericalChange.source), '8%')
  assert.equal(formatReportedNumber({ value: 0.00001, unit: 's' }), `${new Intl.NumberFormat(undefined, { maximumSignificantDigits: 21 }).format(0.00001)} s`)
  assert.equal(formatPublicationDate('2026-10-16T23:30:00-05:00'), formatPublicationDate('2026-10-16'))
})
