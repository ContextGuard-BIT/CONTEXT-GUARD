const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const wordStart = /^[\p{L}\p{N}\p{M}_]/u
const wordEnd = /[\p{L}\p{N}\p{M}_]$/u

function fragmentRange(text, fragment) {
  if (!fragment) return undefined
  const start = text.indexOf(fragment)
  if (start === -1 || text.indexOf(fragment, start + 1) !== -1) return undefined

  const end = start + fragment.length
  if (wordStart.test(fragment) && wordEnd.test(text.slice(0, start))) return undefined
  if (wordEnd.test(fragment) && wordStart.test(text.slice(end))) return undefined
  return { start, end }
}

function isValidRange(text, range, fragment, boundaries) {
  if (!range || !fragment) return false
  const { start, end } = range
  return boundaries.has(start) && boundaries.has(end) && start < end && text.slice(start, end) === fragment
}

export function resolveTextHighlights(text, candidates) {
  if (!candidates.length || !text) return []
  const boundaries = new Set([text.length])
  for (const { index } of segmenter.segment(text)) boundaries.add(index)

  const ranges = candidates.flatMap(({ fragment, range }) => {
    const resolved = range ?? fragmentRange(text, fragment)
    return isValidRange(text, resolved, fragment, boundaries) ? [{ start: resolved.start, end: resolved.end }] : []
  }).sort((a, b) => a.start - b.start || a.end - b.end)

  const combined = []
  for (const range of ranges) {
    const previous = combined.at(-1)
    if (previous && range.start < previous.end) previous.end = Math.max(previous.end, range.end)
    else combined.push(range)
  }
  return combined
}

export function comparisonCandidates(distortions, evidenceId, field) {
  return distortions.flatMap((distortion) => {
    if (!distortion.evidenceIds.includes(evidenceId)) return []
    const spans = distortion.spans.filter((span) => span.field === field)
    if (spans.length) {
      return spans.filter((span) => !span.invalidScope && (!span.evidenceId || span.evidenceId === evidenceId)).map((span) => ({
        fragment: span.fragment,
        range: { start: span.start, end: span.end },
      }))
    }
    const fragment = field === 'claim_text' ? distortion.claimFragment
      : distortion.evidenceIds.length === 1 ? distortion.sourceFragment : undefined
    return fragment ? [{ fragment }] : []
  })
}
