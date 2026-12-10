import { categories } from '../constants/categories.js'
import { analysisStageLabels } from '../constants/analysisStages.js'
import { knownServiceCode } from '../services/apiErrors.js'
import { countIds, normalizeEvidence, normalizeNumber, normalizeSpans, normalizeTechnical } from './evidenceResponse.js'
import { exactText, inRange, isRecord, sourceUrl, strings, text, timestamp } from './responseValues.js'

const categoryIds = new Set(categories.map(({ id }) => id))
const uncertainStates = new Set(['insufficient_evidence', 'conflicting_evidence'])
const terminalStates = new Set(['failed', 'cancelled'])
const inputTypes = new Set(['text', 'headline', 'url', 'image'])

function normalizeVerdict(value) {
  const verdict = isRecord(value) ? value : {}
  const common = {
    explanation: text(verdict.explanation), evidenceIds: strings(verdict.evidence_ids),
    sourceFragment: exactText(verdict.source_fragment), spans: normalizeSpans(verdict.spans),
  }
  if (uncertainStates.has(verdict.status)) return { ...common, status: verdict.status }
  if (verdict.status !== 'classified' || !categoryIds.has(verdict.category)) return { ...common, status: 'invalid' }

  return {
    ...common,
    status: 'classified',
    category: verdict.category,
    score: inRange(verdict.collapse_score, 100),
    confidence: inRange(verdict.confidence, 1),
  }
}

function normalizeNumericalChange(value) {
  if (!isRecord(value)) return undefined
  const claim = normalizeNumber(value.claim)
  const source = normalizeNumber(value.source)
  const explanation = text(value.explanation)
  return claim || source || explanation ? { claim, source, explanation } : undefined
}

function normalizeDistortions(values, evidence) {
  if (!Array.isArray(values)) return []
  const records = values.filter(isRecord)
  const counts = countIds(records.map((record) => text(record.distortion_id)))
  return records.map((value, index) => {
    const wireId = text(value.distortion_id)
    const stableId = counts.get(wireId) === 1 ? wireId : undefined
    const reverseIds = stableId ? evidence.filter((item) => item.distortionIds.includes(stableId)).map(({ id }) => id) : []
    return {
      key: stableId ? `id:${stableId}` : `local:${index}`,
      type: text(value.type),
      description: text(value.description),
      claimFragment: exactText(value.claim_fragment),
      sourceFragment: exactText(value.source_fragment),
      evidenceIds: [...new Set([...strings(value.evidence_ids), ...reverseIds])],
      spans: normalizeSpans(value.spans),
      numericalChange: normalizeNumericalChange(value.numerical_change),
    }
  }).filter(({ type, description, claimFragment, sourceFragment, evidenceIds, spans, numericalChange }) => (
    type || description || claimFragment || sourceFragment || evidenceIds.length || spans.length || numericalChange
  ))
}

function normalizeClaim(value) {
  if (!isRecord(value)) return null
  const id = text(value.claim_id)
  const claimText = exactText(value.claim_text)
  if (!id || !claimText) return null

  const verdict = normalizeVerdict(value.verdict)
  const evidence = normalizeEvidence(value.evidence)
  const distortions = normalizeDistortions(value.distortions, evidence)
  return {
    id, text: claimText, verdict, distortions, evidence,
    technical: normalizeTechnical(value),
    limitations: strings(value.limitations),
    evidenceIds: [...new Set([...verdict.evidenceIds, ...distortions.flatMap(({ evidenceIds }) => evidenceIds)])],
  }
}

function normalizeResult(value) {
  if (!isRecord(value) || !Array.isArray(value.claims) || !value.claims.length) return null
  const claims = value.claims.map(normalizeClaim)
  if (claims.some((claim) => !claim) || new Set(claims.map(({ id }) => id)).size !== claims.length) return null

  return {
    inputType: inputTypes.has(value.input_type) ? value.input_type : undefined,
    submittedContent: text(value.submitted_content),
    normalizedText: text(value.normalized_text),
    ocrText: text(value.ocr_text),
    sourceUrl: sourceUrl(value.source_url),
    analyzedAt: timestamp(value.analyzed_at),
    modelVersion: text(value.model_version),
    claims,
  }
}

export function decodeAnalysisResponse(payload, expectedId) {
  if (!isRecord(payload)) return { status: 'invalid' }

  const id = text(payload.analysis_id)
  if (expectedId && id !== expectedId) return { status: 'invalid' }

  const status = payload.status === undefined && Array.isArray(payload.claims) ? 'completed' : payload.status
  if (status === 'queued' || status === 'processing') {
    const stage = typeof payload.stage === 'string' && Object.hasOwn(analysisStageLabels, payload.stage) ? { stage: payload.stage } : {}
    return id ? { id, status, ...stage } : { status: 'invalid' }
  }
  if (terminalStates.has(status)) {
    const errorCode = status === 'failed' ? knownServiceCode(payload.error?.code) : undefined
    return errorCode ? { id, status, errorCode } : { id, status }
  }
  if (status !== 'completed') return { status: 'invalid' }

  const result = normalizeResult(payload.status === undefined ? payload : payload.result)
  return result ? { status, id, result } : { status: 'invalid' }
}

export function resolveResultsState({ analysisId, lookup } = {}) {
  if (lookup?.status === 'received') return decodeAnalysisResponse(lookup.response, analysisId)
  if (lookup?.status === 'loading' || lookup?.status === 'unavailable' || lookup?.status === 'not_found') {
    return { status: lookup.status }
  }
  return { status: analysisId ? 'unavailable' : 'empty' }
}
