import { evidenceStances, sourceRoleLabels } from '../constants/evidence.js'
import { exactText, inRange, isRecord, publicationDate, sourceUrl, strings, text } from './responseValues.js'

const stanceIds = new Set(evidenceStances.map(({ id }) => id))

function normalizeNli(value) {
  if (!isRecord(value)) return undefined
  const nli = {
    label: text(value.label),
    entailment: inRange(value.entailment, 1),
    neutrality: inRange(value.neutrality, 1),
    contradiction: inRange(value.contradiction, 1),
  }
  return Object.values(nli).some((entry) => entry !== undefined) ? nli : undefined
}

export function countIds(values) {
  const counts = new Map()
  for (const value of values) {
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}

export function normalizeEvidence(values) {
  if (!Array.isArray(values)) return []
  const records = values.filter(isRecord)
  const counts = countIds(records.map((record) => text(record.evidence_id)))
  return records.flatMap((record) => {
    const id = text(record.evidence_id)
    if (counts.get(id) !== 1) return []
    const url = sourceUrl(record.url)
    return [{
      id,
      sourceId: text(record.source_id),
      title: text(record.title),
      publisher: text(record.publisher),
      url,
      domain: url ? new URL(url).hostname : undefined,
      publicationDate: publicationDate(record.publication_date),
      sourceRole: typeof record.source_role === 'string' && Object.hasOwn(sourceRoleLabels, record.source_role) ? record.source_role : undefined,
      sourceType: text(record.source_type),
      passage: exactText(record.passage),
      stance: stanceIds.has(record.stance) ? record.stance : undefined,
      relevance: inRange(record.relevance_score, 1),
      credibility: inRange(record.credibility_score, 1),
      credibilityAssessment: text(record.credibility_assessment),
      credibilityReasons: strings(record.credibility_reasons),
      authority: text(record.source_authority),
      publisherReputation: text(record.publisher_reputation),
      limitations: strings(record.limitations),
      semanticSimilarity: inRange(record.semantic_similarity, 1, -1),
      nli: normalizeNli(record.nli),
      distortionIds: strings(record.distortion_ids),
    }]
  })
}

export function normalizeNumber(value) {
  const record = isRecord(value) ? value : { value }
  const numberValue = Number.isFinite(record.value) ? record.value : text(record.value)
  return numberValue === undefined ? undefined : { value: numberValue, unit: text(record.unit), label: text(record.label) }
}

function normalizeEntity(value) {
  const name = isRecord(value) ? text(value.text) : text(value)
  return name ? { name, type: text(value?.type) } : undefined
}

function normalizeFeatures(values) {
  if (Array.isArray(values)) return strings(values).map((name) => ({ name }))
  if (!isRecord(values)) return []
  return Object.entries(values).flatMap(([key, value]) => {
    const name = text(key)
    const featureValue = typeof value === 'boolean' || Number.isFinite(value) ? value : text(value)
    return name && featureValue !== undefined ? [{ name, value: featureValue }] : []
  })
}

export function normalizeTechnical(claim) {
  return {
    entities: Array.isArray(claim.entities) ? claim.entities.map(normalizeEntity).filter(Boolean) : [],
    numbers: Array.isArray(claim.numbers) ? claim.numbers.map(normalizeNumber).filter(Boolean) : [],
    features: normalizeFeatures(claim.distortion_features),
    claimStrength: text(claim.claim_strength),
  }
}

export function normalizeSpans(values) {
  if (!Array.isArray(values)) return []
  return values.filter(isRecord).flatMap((value) => {
    if (value.field !== 'claim_text' && value.field !== 'passage') return []
    const evidenceId = text(value.evidence_id)
    const invalidScope = (value.field === 'passage' || value.evidence_id !== undefined) && !evidenceId
    return [{ field: value.field, evidenceId, invalidScope, start: value.start, end: value.end, fragment: exactText(value.fragment) }]
  })
}
