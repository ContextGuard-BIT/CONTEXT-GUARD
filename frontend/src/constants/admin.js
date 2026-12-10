import { categories } from './categories.js'

export const adminSections = [
  ['overview', '', 'Overview', 'System overview', 'Review analysis activity, the active model, and backend service status.'],
  ['sources', 'sources', 'Trusted sources', 'Trusted source corpus', 'Review source provenance, corpus inclusion, and indexing status.'],
  ['datasets', 'datasets', 'Datasets', 'Dataset management', 'Inspect dataset versions, validation, and labeled sample counts.'],
  ['models', 'models', 'Models', 'Model registry', 'Review versions, training status, and deployment metadata.'],
  ['evaluation', 'evaluation', 'Model evaluation', 'Model evaluation', 'Inspect reported classification metrics, class performance, and confusion matrices.'],
  ['retrieval', 'retrieval', 'Retrieval and index', 'Evidence retrieval', 'Review retrieval evaluation and the backend-reported FAISS index state.'],
  ['logs', 'logs', 'Activity logs', 'System and analysis logs', 'Review sanitized operational events and their status.'],
  ['settings', 'settings', 'Capabilities', 'System capabilities', 'Review supported inputs, upload restrictions, and backend feature availability.'],
].map(([id, path, label, title, description]) => ({ id, path, label, title, description }))

export const trainedCategories = categories.map(({ id, label }) => ({ id, label }))
export const uncertainOutcomes = [
  { id: 'insufficient_evidence', label: 'Insufficient evidence' },
  { id: 'conflicting_evidence', label: 'Conflicting evidence' },
]

export const modelMetrics = {
  accuracy: 'Accuracy', precision: 'Precision', recall: 'Recall', f1: 'F1-score',
  macro_precision: 'Macro precision', macro_recall: 'Macro recall', macro_f1: 'Macro F1',
  micro_precision: 'Micro precision', micro_recall: 'Micro recall', micro_f1: 'Micro F1',
  weighted_f1: 'Weighted F1',
}

export const serviceLabels = {
  api: 'FastAPI', ocr: 'OCR', ml: 'Model inference', retrieval: 'Evidence retrieval',
  search: 'Live search', indexing: 'Indexing', history: 'Saved history',
}

export const capabilityLabels = {
  ...serviceLabels, admin_read: 'Administrative reads', source_write: 'Corpus management',
  dataset_write: 'Dataset management', training: 'Model training', activation: 'Model activation',
  rebuild_index: 'Index rebuild', logs: 'Operational logs',
}

export function findAdminSection(path = '') {
  const segment = path.replace(/\/+$/, '').toLowerCase()
  return adminSections.find((section) => section.path === (segment === 'login' ? '' : segment))
}

export function adminSectionUrl(base, path) {
  return path ? `${base}/${path}` : base
}
