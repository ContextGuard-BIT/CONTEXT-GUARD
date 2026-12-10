import { isRecord } from './responseValues.js'

const categories = {
  context_preserved: 'preserved', context_omitted: 'omitted',
  context_exaggerated: 'exaggerated', context_contradicted: 'contradicted',
  numerical_distortion: 'numerical_distortion',
}

function highlight(text, range, field, evidenceId) {
  if (!range || typeof text !== 'string') return undefined
  const points = Array.from(text)
  const { start, end } = range
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > points.length) return undefined
  const fragment = points.slice(start, end).join('')
  const offset = points.slice(0, start).join('').length
  return { field, evidence_id: evidenceId, fragment, start: offset, end: offset + fragment.length }
}

export function adaptFastApiResult(data, request) {
  if (!isRecord(data) || !['classified', 'insufficient_evidence', 'conflicting_evidence'].includes(data.status) ||
      typeof data.analyzed_claim !== 'string' || !data.analyzed_claim.trim() || !Array.isArray(data.evidence_passages) ||
      typeof data.explanation !== 'string' || (data.status === 'classified' && !Object.hasOwn(categories, data.label))) {
    throw new Error('Invalid analysis response')
  }
  // Keys only associate evidence inside this response. They are never sent to a lookup endpoint.
  const evidence = data.evidence_passages.map((item, index) => ({
    evidence_id: `passage-${index + 1}`, title: item.title, passage: item.passage, url: item.source_url,
  }))
  const selected = Number.isInteger(data.evidence_index) ? evidence[data.evidence_index] : undefined
  const evidenceIds = selected ? [selected.evidence_id] : []
  const spans = [
    highlight(data.analyzed_claim, data.claim_span, 'claim_text', selected?.evidence_id),
    highlight(selected?.passage, data.source_span, 'passage', selected?.evidence_id),
  ].filter(Boolean)
  return {
    input_type: request.input_type, submitted_content: request.content ?? request.file?.name,
    source_url: request.source_url,
    ocr_text: request.input_type === 'image' ? data.extracted_claim : undefined,
    claims: [{
      claim_id: 'claim-1', claim_text: data.analyzed_claim,
      verdict: { status: data.status, category: categories[data.label], confidence: data.confidence,
        collapse_score: data.score, explanation: data.explanation, evidence_ids: evidenceIds,
        source_fragment: data.evidence, spans },
      evidence,
      entities: data.structured_claim?.entities, numbers: data.structured_claim?.numeric_values,
      claim_strength: data.structured_claim?.claim_strength,
      limitations: data.mode === 'demo' ? ['The backend ran in demo mode. No trained model prediction was produced.'] : [],
    }],
  }
}
