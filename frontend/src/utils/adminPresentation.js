import { sourceUrl } from '../schemas/responseValues.js'

export const adminPageSize = 5
export const unavailable = 'Unavailable'

export function adminLabel(value) {
  if (!value) return unavailable
  const label = value.replaceAll('_', ' ')
  return label[0].toUpperCase() + label.slice(1)
}

export function visibleAdminRows(rows, { query = '', filters = {}, sortKey, direction = 1, page = 1, pageSize = adminPageSize } = {}) {
  const search = query.trim().toLocaleLowerCase()
  let filtered = rows.filter((row) => (
    Object.entries(filters).every(([key, value]) => !value || String(row[key]) === value) &&
    (!search || Object.values(row).some((value) => (
      ['string', 'number'].includes(typeof value) && String(value).toLocaleLowerCase().includes(search)
    )))
  ))
  if (sortKey) {
    filtered = filtered.toSorted((left, right) => {
      const a = left[sortKey]
      const b = right[sortKey]
      if (a === undefined) return b === undefined ? 0 : 1
      if (b === undefined) return -1
      const order = typeof a === 'number' && typeof b === 'number' ? a - b :
        String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
      return direction * order
    })
  }
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(Math.max(page, 1), pageCount)
  return { rows: filtered.slice((current - 1) * pageSize, current * pageSize), total: filtered.length, current, pageCount }
}

export function evaluationsComparable(a, b) {
  const required = ['comparison_key', 'dataset', 'dataset_version', 'methodology', 'sample_count']
  return Boolean(a && b && a.id !== b.id && required.every((key) => a[key] !== undefined && a[key] === b[key]))
}

const formats = { source: ['pdf', 'txt'], dataset: ['csv', 'json', 'jsonl'] }

export function validateAdminDraft(kind, values, { editing = false } = {}) {
  const issues = {}
  if (!values.name?.trim()) issues.name = kind === 'source' ? 'Enter a source title.' : 'Enter a dataset name.'
  if (kind === 'dataset' && !values.version?.trim()) issues.version = 'Enter a version.'
  if (kind === 'source' && values.url?.trim() && !sourceUrl(values.url)) issues.url = 'Enter a complete HTTP or HTTPS URL without credentials.'
  if (kind === 'source' && !editing && !values.url?.trim() && !values.file) issues.url = 'Provide a source URL or choose a reference document.'
  if (kind === 'dataset' && !values.file) issues.file = 'Choose a dataset file.'
  if (values.file) {
    const extension = /\.([^.]+)$/.exec(values.file.name)?.[1].toLowerCase()
    if (!formats[kind].includes(extension)) issues.file = `Choose a ${formats[kind].join(', ').toUpperCase()} file.`
    else if (!Number.isSafeInteger(values.file.size) || values.file.size <= 0 || values.file.size > 10 * 1024 * 1024) {
      issues.file = 'Choose a non-empty file up to 10 MB.'
    }
  }
  return issues
}
