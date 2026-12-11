import { isRecord } from './responseValues.js'

const categories = {
  context_preserved: 'preserved', context_omitted: 'omitted',
  context_exaggerated: 'exaggerated', context_contradicted: 'contradicted',
  numerical_distortion: 'numerical_distortion',
}

function highlight(text, range, field, evidenceId) {
  if (range == null) return undefined
  if (typeof text !== 'string') throw new Error('Missing highlight text')
  const points = Array.from(text)
  const { start, end } = range
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > points.length) throw new Error('Invalid highlight range')
  const fragment = points.slice(start, end).join('')
  const offset = points.slice(0, start).join('').length
  return { field, evidence_id: evidenceId, fragment, start: offset, end: offset + fragment.length }
}

export function adaptFastApiResult(data, request) {
  if (!isRecord(data) || !['classified', 'insufficient_evidence', 'conflicting_evidence'].includes(data.status) ||
      typeof data.analyzed_claim !== 'string' || !data.analyzed_claim.trim() || !Array.isArray(data.evidence_passages) ||
      !data.evidence_passages.every(item => isRecord(item) && typeof item.passage === 'string' && item.passage.trim()) ||
      typeof data.explanation !== 'string' || (data.status === 'classified' && !Object.hasOwn(categories, data.label))) {
    throw new Error('Invalid analysis response')
  }
  // Keys only associate evidence inside this response. They are never sent to a lookup endpoint.
  const evidence = data.evidence_passages.map((item, index) => ({
    evidence_id: `passage-${index + 1}`, title: item.title, passage: item.passage, url: item.source_url,
  }))
  const selected = Number.isInteger(data.evidence_index) ? evidence[data.evidence_index] : undefined
  if (data.evidence != null) {
    if (typeof data.evidence !== 'string' || !data.evidence.trim() || !selected?.passage.includes(data.evidence)) {
      throw new Error('Evidence must occur in the selected passage')
    }
  } else if (data.status === 'classified' || data.evidence_index != null || data.source_span != null) {
    throw new Error('Missing quoted evidence')
  }
  const sourceHighlight = highlight(selected?.passage, data.source_span, 'passage', selected?.evidence_id)
  if (sourceHighlight && sourceHighlight.fragment !== data.evidence) throw new Error('Source highlight and evidence disagree')
  const evidenceIds = selected ? [selected.evidence_id] : []
  const spans = [
    highlight(data.analyzed_claim, data.claim_span, 'claim_text', selected?.evidence_id),
    sourceHighlight,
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
