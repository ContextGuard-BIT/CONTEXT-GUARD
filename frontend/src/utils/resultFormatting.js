const confidenceFormatter = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 })
const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const publicationDateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
const measurementFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 })
const reportedNumberFormatter = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 21 })
const snippetSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

export function formatConfidence(confidence) {
  if (confidence > 0 && confidence < 0.0001) return '<0.01%'
  if (confidence > 0.9999 && confidence < 1) return '>99.99%'
  return confidenceFormatter.format(confidence)
}

export function formatAnalysisDate(timestamp) {
  return dateFormatter.format(new Date(timestamp))
}

export function formatPublicationDate(iso) {
  return publicationDateFormatter.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))
}

export function formatMeasurement(value) {
  return typeof value === 'number' ? measurementFormatter.format(value) : value
}

export function formatReportedNumber({ value, unit }) {
  const formatted = typeof value === 'number' ? reportedNumberFormatter.format(value) : value
  return unit && unit !== '%' ? `${formatted} ${unit}` : `${formatted}${unit ?? ''}`
}

export function shortenText(text, length) {
  let count = 0
  for (const { index } of snippetSegmenter.segment(text)) {
    if (count === length) return `${text.slice(0, index).trimEnd()}…`
    count += 1
  }
  return text
}
