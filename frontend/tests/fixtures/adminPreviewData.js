const date = '2025-02-12T10:30:00Z'
const distribution = { preserved: 31, omitted: 20, exaggerated: 12, contradicted: 9, numerical_distortion: 0 }
const sources = [
  ['Lakeside Mobility Register', 'Lakeside Research Desk', 'verified', 'indexed'],
  ['Riverbank Survey Notes', 'Field Notes Office', 'pending', 'queued'],
  ['North Pier Bulletin', 'Lakeside Research Desk', 'unverified', 'not_indexed'],
  ['Footpath Access Memo', 'Example Planning Bench', 'verified', 'indexed'],
  ['Coastal Route Archive', 'Field Notes Office', 'rejected', 'not_indexed'],
  ['Harbor Meeting Minutes', 'Example Planning Bench', 'verified', 'indexed'],
  ['Park Loop Update', 'Lakeside Research Desk', 'pending', 'building'],
].map(([title, publisher, verification, indexing], index) => ({
  id: `sample-source-${index + 1}`, title: `Illustrative ${title}`, publisher,
  url: `https://archive.example.org/records/${index + 1}`, published_on: '2025-01-16',
  type: index % 2 === 0 ? 'Public bulletin' : 'Reference document', verification, indexing, added_at: date,
  provenance: verification === 'verified' ? 'independently_verified' : 'user_added',
  inclusion: indexing === 'indexed' ? 'included' : verification === 'rejected' ? 'excluded' : 'pending',
}))

const datasets = [
  { id: 'sample-dataset-1', name: 'Illustrative Transit Statements', version: 'sample-2', description: 'Example dataset metadata for interface review.', format: 'CSV', record_count: 72, train_count: 56, validation_count: 16, test_count: 0, distribution, uploaded_at: date, validation: 'valid' },
  { id: 'sample-dataset-2', name: 'Illustrative Policy Notices', version: 'sample-1', format: 'JSONL', uploaded_at: date, validation: 'pending' },
  { id: 'sample-dataset-3', name: 'Illustrative Archive Extract', version: 'sample-1', format: 'JSON', record_count: 0, uploaded_at: date, validation: 'invalid' },
]

const models = [
  { id: 'sample-model-1', name: 'Illustrative transformer', architecture: 'DeBERTa', version: 'sample-3', dataset_version: 'sample-2', description: 'Fictional registry entry for reviewing deployment metadata.', training: 'completed', created_at: date, evaluation: 'evaluated', deployment: 'deployed', active: true },
  { id: 'sample-model-2', name: 'Illustrative baseline', architecture: 'BERT', version: 'sample-2', dataset_version: 'sample-2', training: 'completed', created_at: date, evaluation: 'evaluated', deployment: 'retired', active: false },
  { id: 'sample-model-3', name: 'Illustrative candidate', architecture: 'RoBERTa', version: 'sample-1', training: 'queued', created_at: date, evaluation: 'pending', deployment: 'staged', active: false },
]

const classification = {
  dataset: 'Illustrative held-out statements', dataset_version: 'sample-2',
  evaluated_at: date, sample_count: 50, methodology: 'Fixed example split, five classifier labels',
  comparison_key: 'sample-classification-protocol',
  limitations: ['Illustrative scores only. No performance claim is made about ContextGuard.'],
}
const evaluations = [
  {
    ...classification, id: 'sample-classification-1', label: 'Illustrative transformer', version: 'sample-3',
    metrics: { accuracy: .74, precision: .74, recall: .74, f1: .74, macro_precision: .71, macro_recall: .72, macro_f1: .71, micro_precision: .74, micro_recall: .74, micro_f1: .74, weighted_f1: .74 },
    per_class: {
      preserved: { precision: .80, recall: .80, f1: .80, support: 10 },
      omitted: { precision: .64, recall: .70, f1: .67, support: 10 },
      exaggerated: { precision: .80, recall: .80, f1: .80, support: 10 },
      contradicted: { precision: .70, recall: .70, f1: .70, support: 10 },
      numerical_distortion: { precision: .78, recall: .70, f1: .74, support: 10 },
    },
    confusion_matrix: {
      row_axis: 'predicted', column_axis: 'actual',
      row_labels: ['omitted', 'preserved', 'exaggerated', 'contradicted', 'numerical_distortion'],
      column_labels: ['preserved', 'omitted', 'exaggerated', 'contradicted', 'numerical_distortion'],
      cells: [[1, 7, 0, 1, 2], [8, 1, 0, 1, 0], [0, 2, 8, 0, 0], [1, 0, 1, 7, 1], [0, 0, 1, 1, 7]],
    },
  },
  { ...classification, id: 'sample-classification-2', label: 'Illustrative baseline', version: 'sample-2', metrics: { accuracy: .56, macro_f1: .54, weighted_f1: .55 }, per_class: { omitted: { precision: .4, recall: .5, f1: .44, support: 10 } } },
  { ...classification, id: 'sample-classification-3', label: 'Illustrative archived run', dataset_version: 'sample-1', sample_count: 0, version: 'sample-1' },
]

const retrieval = {
  dataset: 'Illustrative reference queries', dataset_version: 'sample-1',
  evaluated_at: date, sample_count: 26, methodology: 'Fixed example queries and passage relevance set',
  comparison_key: 'sample-retrieval-protocol', limitations: ['Illustrative values for reviewing the interface.'],
}

const logs = [
  ['Analysis completed', 'info', 'Analysis', 'completed', 'An example analysis lifecycle event was recorded.'],
  ['Index status changed', 'info', 'Indexing', 'completed', 'An example index state was reported.'],
  ['Dataset validation pending', 'warning', 'Datasets', 'pending', 'An example dataset is awaiting validation.'],
  ['Search service unavailable', 'warning', 'Search', 'failed', 'The example search capability was unavailable.'],
  ['Index refresh failed', 'error', 'Indexing', 'failed', 'The example indexing job could not complete.'],
  ['Model evaluation recorded', 'info', 'Evaluation', 'completed', 'An example evaluation record was received.'],
].map(([event_type, severity, component, status, public_message], index) => ({
  id: `sample-log-${index + 1}`, timestamp: date, event_type, severity, component, status, public_message,
  ...(index === 0 ? { analysis_id: 'sample-analysis-01' } : {}),
}))

export const adminPreviewData = {
  overview: {
    analyses_total: 84, analyses_completed: 78, analyses_failed: 0, analyses_pending: 6,
    source_count: sources.length, dataset_count: datasets.length, active_model: 'Illustrative transformer · sample-3',
    index_status: 'ready', updated_at: date, distribution,
    uncertain: { insufficient_evidence: 4, conflicting_evidence: 2 },
    services: { api: 'available', ocr: 'unavailable', ml: 'available', retrieval: 'available', search: 'degraded', indexing: 'available' },
  },
  sources: { items: sources },
  datasets: { items: datasets },
  models: { items: models },
  evaluation: { runs: evaluations },
  retrieval: {
    runs: [
      { ...retrieval, id: 'sample-retrieval-1', label: 'Illustrative reranker', version: 'sample-2', recall_at: { 5: .62, 10: .77, 20: .85 }, precision: .4, mrr: .58, latency_ms: 115 },
      { ...retrieval, id: 'sample-retrieval-2', label: 'Illustrative retrieval baseline', version: 'sample-1', recall_at: { 5: .43, 10: .60 }, precision: .24, mrr: .39, latency_ms: 82 },
    ],
    index: {
      id: 'sample-index-01', type: 'Flat', version: 'sample-2', dimension: 384, document_count: 7, passage_count: 48,
      embedding_model: 'Illustrative encoder', embedding_version: 'sample-2', corpus_version: 'sample-3',
      created_at: '2025-01-20T10:30:00Z', updated_at: date, status: 'ready',
    },
  },
  logs: { items: logs },
  settings: {
    api_version: 'sample-1', input_formats: ['text', 'headline', 'url', 'image'], upload_max_bytes: 10485760,
    upload_file_types: ['image/png', 'image/jpeg'], index_status: 'ready',
    capabilities: { api: 'available', ocr: 'unavailable', ml: 'available', retrieval: 'available', search: 'degraded', indexing: 'available', history: 'unavailable', admin_read: 'unavailable', source_write: 'unavailable', dataset_write: 'unavailable', training: 'unavailable', activation: 'unavailable', rebuild_index: 'unavailable', logs: 'unavailable' },
  },
}
