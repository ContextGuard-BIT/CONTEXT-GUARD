import { evidenceSorts, evidenceStances } from '../constants/evidence.js'

// Encode untrusted IDs as stable HTML IDs without placing raw source text in selectors.
export function reviewTargetId(kind, value) {
  const codePoints = Array.from(value, (character) => character.codePointAt(0).toString(16))
  return `${kind}-${codePoints.join('-')}`
}

function canonicalSourceUrl(url) {
  if (!url) return undefined
  const parsed = new URL(url)
  parsed.hash = ''
  return parsed.href
}

export function summarizeEvidence(evidence) {
  const stanceCounts = Object.fromEntries(evidenceStances.map(({ id }) => [id, 0]))
  const sourceIdsByUrl = new Map()
  const sources = new Set()
  let passages = 0
  let unknownStance = 0
  let confirmedOriginal = false

  for (const { sourceId, url, passage, stance, sourceRole } of evidence) {
    if (sourceId) {
      sources.add(`id:${sourceId}`)
      const canonical = canonicalSourceUrl(url)
      if (canonical) {
        if (!sourceIdsByUrl.has(canonical)) sourceIdsByUrl.set(canonical, new Set())
        sourceIdsByUrl.get(canonical).add(sourceId)
      }
    }
    if (sourceRole === 'confirmed_original') confirmedOriginal = true
    if (passage) {
      passages++
      if (stance) stanceCounts[stance]++
      else unknownStance++
    }
  }

  for (const { sourceId, url } of evidence) {
    const canonical = sourceId ? undefined : canonicalSourceUrl(url)
    if (canonical && !sourceIdsByUrl.has(canonical)) sources.add(`url:${canonical}`)
  }

  return {
    passages, stanceCounts, unknownStance, confirmedOriginal,
    metadataOnly: evidence.length - passages,
    identifiedSources: sources.size,
  }
}

export function filterEvidence(evidence, filter) {
  return filter === 'all' ? evidence : evidence.filter(({ passage, stance }) => passage && stance === filter)
}

export function availableEvidenceSorts(evidence) {
  return evidenceSorts.filter(({ field }) => !field || evidence.some((item) => item[field] !== undefined))
}

export function sortEvidence(evidence, order) {
  const option = evidenceSorts.find(({ id }) => id === order)
  if (!option?.field) return evidence

  const { field, direction } = option
  return evidence.toSorted((first, second) => {
    const a = first[field]
    const b = second[field]
    if (a === undefined) return b === undefined ? 0 : 1
    if (b === undefined) return -1
    const difference = field === 'publicationDate' ? Date.parse(a) - Date.parse(b) : a - b
    return direction * difference
  })
}
