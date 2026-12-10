import { validateWebUrl } from './analysisRequest.js'

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function exactText(value) {
  return typeof value === 'string' && value.trim() ? value : undefined
}

export function text(value) {
  return exactText(value)?.trim()
}

export function strings(values) {
  return Array.isArray(values) ? [...new Set(values.map(text).filter(Boolean))] : []
}

export function inRange(value, max, min = 0) {
  return Number.isFinite(value) && value >= min && value <= max ? value : undefined
}

export function sourceUrl(value) {
  const url = text(value)
  return url && !validateWebUrl(url, 'the source URL') ? url : undefined
}

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function timestamp(value) {
  const iso = text(value)
  if (!iso || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(iso)) return undefined
  return isCalendarDate(iso.slice(0, 10)) && Number.isFinite(Date.parse(iso)) ? iso : undefined
}

export function publicationDate(value) {
  const date = text(value)
  return date && isCalendarDate(date) ? date : timestamp(date)
}
