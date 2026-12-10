import { useState } from 'react'
import { modelMetrics, trainedCategories } from '../../constants/admin.js'
import { formatConfidence, formatMeasurement } from '../../utils/resultFormatting.js'
import { evaluationsComparable, unavailable } from '../../utils/adminPresentation.js'
import { AdminMetricCards, ConfusionMatrix } from '../../components/admin/AdminCharts.jsx'
import { AdminFields } from '../../components/admin/AdminDataTable.jsx'
import { AdminEmptyState } from '../../components/admin/AdminStates.jsx'
import { ConfirmationDialog } from '../../components/admin/AdminDialog.jsx'
import { AdminTableRegion } from '../../components/admin/AdminTableRegion.jsx'

const metadata = [
  ['version', 'Model or baseline version'], ['dataset', 'Evaluation dataset'], ['dataset_version', 'Dataset version'],
  ['evaluated_at', 'Evaluated', 'time'], ['sample_count', 'Samples'], ['methodology', 'Methodology'],
]
const indexFields = [
  ['id', 'Index identifier'], ['type', 'Index type'], ['version', 'Index version'], ['dimension', 'Embedding dimension'],
  ['document_count', 'Indexed documents'], ['passage_count', 'Indexed passages'], ['embedding_model', 'Embedding model'],
  ['embedding_version', 'Embedding model version'], ['corpus_version', 'Corpus version'], ['created_at', 'Created', 'time'],
  ['updated_at', 'Last indexing update', 'time'], ['status', 'Index status', 'status'], ['public_error', 'Backend-reported error'],
]

function Metadata({ record }) {
  return (
    <section className="card admin-panel">
      <h2>Evaluation details</h2>
      <AdminFields values={record} fields={metadata} />
      {record.limitations?.length > 0 && <div className="admin-limitations"><h3>Reported limitations</h3><ul>{record.limitations.map((item) => <li key={item}>{item}</li>)}</ul></div>}
    </section>
  )
}

function RunChooser({ runs, run, comparison, onRun, onComparison }) {
  const compatible = runs.filter((candidate) => evaluationsComparable(run, candidate))
  return (
    <section className="card admin-panel admin-run-picker" aria-label="Evaluation selection">
      <div className="admin-field"><label htmlFor="admin-selected-run">Evaluation run</label>
        <select id="admin-selected-run" value={run.id} onChange={(event) => onRun(event.target.value)}>
          {runs.map((item) => <option value={item.id} key={item.id}>{item.label ?? item.id}</option>)}
        </select>
      </div>
      <div className="admin-field"><label htmlFor="admin-comparison-run">Compare with a compatible run</label>
        <select id="admin-comparison-run" value={comparison?.id ?? ''} disabled={!compatible.length} onChange={(event) => onComparison(event.target.value)}>
          <option value="">{compatible.length ? 'Choose a run' : 'No compatible baseline or version'}</option>
          {compatible.map((item) => <option value={item.id} key={item.id}>{item.label ?? item.id}</option>)}
        </select>
      </div>
    </section>
  )
}

function EvaluationComparison({ run, comparison, metrics }) {
  if (!comparison) return null
  return (
    <section className="card admin-panel">
      <h2>Compatible evaluation comparison</h2>
      <AdminTableRegion label="Compatible evaluation comparison table">
        <table className="admin-table">
          <thead><tr><th scope="col">Metric</th><th scope="col">{run.label ?? run.id}</th><th scope="col">{comparison.label ?? comparison.id}</th></tr></thead>
          <tbody>{metrics.map(([label, first, second, unit]) => (
            <tr key={label}><th scope="row">{label}</th><td>{formatMetric(first, unit)}</td><td>{formatMetric(second, unit)}</td></tr>
          ))}</tbody>
        </table>
      </AdminTableRegion>
    </section>
  )
}

function formatMetric(value, unit) {
  if (value === undefined) return unavailable
  return unit === 'ratio' ? formatConfidence(value) : formatMeasurement(value) + (unit ? ` ${unit}` : '')
}

function PerClassMetrics({ values, comparison }) {
  if (!Object.values(values ?? {}).some((row) => Object.keys(row).length)) {
    return <AdminEmptyState title="Per-class metrics unavailable">The evaluation supplied no class-level metrics.</AdminEmptyState>
  }
  return (
    <section className="card admin-panel">
      <h2>Per-class performance</h2>
      <AdminTableRegion label="Per-class performance table">
        <table className="admin-table">
          <thead><tr><th scope="col">Category</th><th scope="col">Precision</th><th scope="col">Recall</th><th scope="col">F1-score</th><th scope="col">Sample support</th>
            {comparison && <th scope="col">Comparison F1</th>}
          </tr></thead>
          <tbody>{trainedCategories.map(({ id, label }) => {
            const metrics = values[id]
            return <tr key={id}><th scope="row">{label}</th>
              {['precision', 'recall', 'f1'].map((metric) => <td key={metric}>{formatMetric(metrics?.[metric], 'ratio')}</td>)}
              <td>{formatMetric(metrics?.support)}</td>
              {comparison && <td>{formatMetric(comparison.per_class?.[id]?.f1, 'ratio')}</td>}
            </tr>
          })}</tbody>
        </table>
      </AdminTableRegion>
    </section>
  )
}

function retrievalMetrics(run, comparison) {
  const recallKeys = [...new Set([...Object.keys(run.recall_at ?? {}), ...Object.keys(comparison?.recall_at ?? {})])]
    .sort((a, b) => Number(a) - Number(b))
  return [
    ...recallKeys.map((key) => [`Recall@${key}`, run.recall_at?.[key], comparison?.recall_at?.[key], 'ratio']),
    ['Retrieval precision', run.precision, comparison?.precision, 'ratio'],
    ['Mean reciprocal rank', run.mrr, comparison?.mrr, 'ratio'],
    ['Retrieval latency', run.latency_ms, comparison?.latency_ms, 'ms'],
  ]
}

function EvaluationWorkspace({ runs, retrieval = false }) {
  const [runId, setRunId] = useState(runs[0]?.id)
  const [comparisonId, setComparisonId] = useState('')
  if (!runs.length) return <AdminEmptyState title="No evaluations supplied">Metrics will be available when the backend provides reviewed evaluation data.</AdminEmptyState>
  const run = runs.find(({ id }) => id === runId) ?? runs[0]
  const comparison = runs.find((candidate) => candidate.id === comparisonId && evaluationsComparable(run, candidate))
  const metrics = (retrieval ? retrievalMetrics(run, comparison) : Object.entries(modelMetrics).map(([id, label]) => [
    label, run.metrics?.[id], comparison?.metrics?.[id], 'ratio',
  ])).filter(([, first, second]) => first !== undefined || second !== undefined)
  return (
    <>
      <RunChooser runs={runs} run={run} comparison={comparison}
        onRun={(next) => { setRunId(next); setComparisonId('') }} onComparison={setComparisonId} />
      {metrics.some(([, value]) => value !== undefined) ? <AdminMetricCards metrics={metrics.filter(([, value]) => value !== undefined).map(([label, value, , unit]) => [label, value, unit])} />
        : <AdminEmptyState title="No metrics supplied">This evaluation includes no displayable metrics.</AdminEmptyState>}
      <Metadata record={run} />
      <EvaluationComparison run={run} comparison={comparison} metrics={metrics} />
      {!retrieval && <>
        <PerClassMetrics values={run.per_class} comparison={comparison} />
        <ConfusionMatrix matrix={run.matrix} />
      </>}
    </>
  )
}

export function ModelEvaluationPage({ data }) {
  return <EvaluationWorkspace runs={data.runs} />
}

export function RetrievalEvaluationPage({ data }) {
  const [review, setReview] = useState(false)
  return (
    <>
      <p className="admin-callout">Retrieval metrics describe how well evidence is found and ranked. The model evaluation page reports distortion classification performance.</p>
      <section className="card admin-panel">
        <div className="admin-panel-head"><h2>FAISS index overview</h2>
          <button className="admin-button" type="button" onClick={() => setReview(true)}>Review index rebuild</button>
        </div>
        <AdminFields values={data.index} fields={indexFields} />
      </section>
      <EvaluationWorkspace runs={data.runs} retrieval />
      {review && <ConfirmationDialog title="Review index rebuild" action="Rebuild index" onClose={() => setReview(false)}>A rebuild would refresh the passages available from the selected corpus version.</ConfirmationDialog>}
    </>
  )
}
