import { capabilityLabels, modelMetrics, serviceLabels, trainedCategories, uncertainOutcomes } from '../constants/admin.js'
import { inRange, isRecord, publicationDate, sourceUrl, strings, text, timestamp } from './responseValues.js'

const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : undefined
const positive = (value) => count(value) > 0 ? value : undefined
const ratio = (value) => inRange(value, 1)
const nonnegative = (value) => inRange(value, Infinity)
const flag = (value) => typeof value === 'boolean' ? value : undefined
const choice = (...allowed) => (value) => allowed.includes(value) ? value : undefined
const states = choice('available', 'degraded', 'unavailable')
const indexing = choice('queued', 'building', 'indexed', 'ready', 'not_indexed', 'failed', 'stale')
const categoryIds = trainedCategories.map(({ id }) => id)
const passThroughCounts = ['analyses_total', 'analyses_completed', 'analyses_failed', 'analyses_pending', 'source_count', 'dataset_count']
const lookup = (keys, read) => Object.fromEntries(keys.map((key) => [key, read]))

function fields(value, validators) {
  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(validators).flatMap(([key, read]) => {
    if (!Object.hasOwn(value, key)) return []
    const result = read(value[key])
    return result === undefined ? [] : [[key, result]]
  }))
}

function records(value, read) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  return value.flatMap((entry) => {
    const record = read(entry)
    if (!record.id || seen.has(record.id)) return []
    seen.add(record.id)
    return [record]
  })
}

const classCounts = (value) => fields(value, lookup(categoryIds, count))

function normalizeSource(value) {
  const source = fields(value, {
    id: text, title: text, publisher: text, url: sourceUrl, published_on: publicationDate,
    type: text, provenance: choice('user_added', 'independently_verified'),
    verification: choice('unverified', 'pending', 'verified', 'rejected'), credibility: text,
    inclusion: choice('included', 'excluded', 'pending'), indexing, added_at: timestamp,
  })
  return source.url ? { ...source, domain: new URL(source.url).hostname } : source
}

function normalizeDataset(value) {
  return fields(value, {
    id: text, name: text, description: text, version: text, format: text, record_count: count,
    train_count: count, validation_count: count, test_count: count, uploaded_at: timestamp,
    validation: choice('pending', 'valid', 'invalid'), distribution: classCounts,
  })
}

function normalizeModel(value) {
  return fields(value, {
    id: text, name: text, architecture: text, version: text, description: text, dataset_version: text,
    training: choice('queued', 'training', 'completed', 'failed', 'cancelled'),
    created_at: timestamp, evaluation: choice('pending', 'evaluated', 'failed'),
    deployment: choice('staged', 'deployed', 'retired'), active: flag,
  })
}

export function normalizeConfusionMatrix(value) {
  if (value === undefined || value === null) return { status: 'missing' }
  const { row_axis, column_axis, row_labels, column_labels, cells } = isRecord(value) ? value : {}
  const isOrder = (labels) => Array.isArray(labels) && labels.length === categoryIds.length &&
    new Set(labels).size === categoryIds.length && Array.from(labels).every((label) => categoryIds.includes(label))
  const axesValid = ['actual', 'predicted'].includes(row_axis) && ['actual', 'predicted'].includes(column_axis) && row_axis !== column_axis
  if (!axesValid || !isOrder(row_labels) || !isOrder(column_labels) || !Array.isArray(cells) ||
    cells.length !== row_labels.length || !Array.from(cells).every((row) => Array.isArray(row) && row.length === column_labels.length &&
      Array.from(row).every((cell) => count(cell) !== undefined))) return { status: 'invalid' }
  return { status: 'ready', rowAxis: row_axis, columnAxis: column_axis, rows: row_labels, columns: column_labels, cells }
}

const evaluationMetadata = {
  id: text, label: text, version: text, dataset: text, dataset_version: text, evaluated_at: timestamp,
  sample_count: count, methodology: text, limitations: strings, comparison_key: text,
}

function normalizeEvaluation(value) {
  const result = fields(value, {
    ...evaluationMetadata,
    metrics: (raw) => fields(raw, lookup(Object.keys(modelMetrics), ratio)),
    per_class: (raw) => fields(raw, lookup(categoryIds, (row) => fields(row, {
      precision: ratio, recall: ratio, f1: ratio, support: count,
    }))),
  })
  return { ...result, matrix: normalizeConfusionMatrix(value?.confusion_matrix) }
}

function normalizeRecall(value) {
  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([k, score]) => (
    /^[1-9]\d*$/.test(k) && Number.isSafeInteger(Number(k)) && ratio(score) !== undefined
  )))
}

function normalizeRetrievalRun(value) {
  return fields(value, {
    ...evaluationMetadata, recall_at: normalizeRecall, precision: ratio, mrr: ratio, latency_ms: nonnegative,
  })
}

function normalizeIndex(value) {
  return fields(value, {
    id: text, type: text, version: text, dimension: positive, document_count: count, passage_count: count,
    embedding_model: text, embedding_version: text, corpus_version: text, created_at: timestamp,
    updated_at: timestamp, status: indexing, public_error: text,
  })
}

function normalizeLog(value) {
  return fields(value, {
    id: text, timestamp, event_type: text, severity: choice('info', 'warning', 'error'),
    component: text, analysis_id: text, status: choice('completed', 'pending', 'failed', 'cancelled'),
    public_message: text,
  })
}

function normalizeOverview(value) {
  return fields(value, {
    ...lookup(passThroughCounts, count), active_model: text, index_status: indexing, updated_at: timestamp,
    services: (raw) => fields(raw, lookup(Object.keys(serviceLabels), states)),
    distribution: classCounts,
    uncertain: (raw) => fields(raw, lookup(uncertainOutcomes.map(({ id }) => id), count)),
  })
}

function normalizeSettings(value) {
  return fields(value, {
    api_version: text,
    input_formats: (raw) => strings(raw).filter((entry) => ['text', 'headline', 'url', 'image'].includes(entry)),
    upload_max_bytes: positive, upload_file_types: strings, index_status: indexing,
    capabilities: (raw) => fields(raw, lookup(Object.keys(capabilityLabels), states)),
  })
}

export function normalizeAdminSection(section, value) {
  switch (section) {
    case 'overview': return normalizeOverview(value)
    case 'sources': return { items: records(value?.items, normalizeSource) }
    case 'datasets': return { items: records(value?.items, normalizeDataset) }
    case 'models': return { items: records(value?.items, normalizeModel) }
    case 'logs': return { items: records(value?.items, normalizeLog) }
    case 'evaluation': return { runs: records(value?.runs, normalizeEvaluation) }
    case 'retrieval': return { runs: records(value?.runs, normalizeRetrievalRun), index: normalizeIndex(value?.index) }
    case 'settings': return normalizeSettings(value)
    default: return undefined
  }
}
