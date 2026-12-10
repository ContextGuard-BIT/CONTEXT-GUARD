import { trainedCategories, uncertainOutcomes } from '../../constants/admin.js'
import { formatConfidence, formatMeasurement } from '../../utils/resultFormatting.js'
import { unavailable } from '../../utils/adminPresentation.js'
import { AdminEmptyState } from './AdminStates.jsx'
import { AdminTableRegion } from './AdminTableRegion.jsx'

const categoryNames = Object.fromEntries(trainedCategories.map(({ id, label }) => [id, label]))

export function AdminMetricCards({ metrics }) {
  return (
    <dl className="admin-metric-grid">
      {metrics.map(([label, value, unit]) => <div className="card admin-metric" key={label}>
        <dt>{label}</dt><dd>
          {value === undefined ? <span className="admin-unavailable">{unavailable}</span>
            : unit === 'ratio' ? formatConfidence(value)
              : typeof value === 'number' ? formatMeasurement(value) + (unit ? ` ${unit}` : '') : value}
        </dd>
      </div>)}
    </dl>
  )
}

function DistributionRows({ labels, values, maximum }) {
  return (
    <dl className="admin-distribution">
      {labels.map(({ id, label }) => {
        const value = values?.[id]
        return <div key={id} className={`results-tone--${id}`}>
          <dt>{label}</dt>
          <dd><span className="admin-chart-track" aria-hidden="true"><span style={{ width: `${(value ?? 0) / maximum * 100}%` }} /></span>
            <span>{value === undefined ? unavailable : value.toLocaleString()}</span>
          </dd>
        </div>
      })}
    </dl>
  )
}

export function ClassDistributionChart({ values, uncertain, title = 'Class distribution' }) {
  const maximum = Math.max(1, ...Object.values(values ?? {}), ...Object.values(uncertain ?? {}))
  return (
    <section className="card admin-panel">
      <h2>{title}</h2>
      <DistributionRows labels={trainedCategories} values={values} maximum={maximum} />
      {uncertain && <div className="admin-uncertain-chart"><h3>Uncertain outcomes</h3><DistributionRows labels={uncertainOutcomes} values={uncertain} maximum={maximum} /></div>}
    </section>
  )
}

export function ConfusionMatrix({ matrix }) {
  if (matrix?.status === 'invalid') return <AdminEmptyState title="Confusion matrix unavailable">The reported axes, categories, or dimensions are invalid.</AdminEmptyState>
  if (matrix?.status !== 'ready') return <AdminEmptyState title="Confusion matrix unavailable">No matrix was supplied for this evaluation.</AdminEmptyState>
  const peak = Math.max(1, ...matrix.cells.flat())
  return (
    <section className="card admin-panel">
      <h2>Confusion matrix</h2>
      <p className="admin-muted">Rows are {matrix.rowAxis}. Columns are {matrix.columnAxis}. Each cell is a reported sample count.</p>
      <AdminTableRegion label="Confusion matrix table">
        <table className="admin-table admin-matrix">
          <caption className="admin-sr-only">Confusion matrix. {matrix.rowAxis} rows and {matrix.columnAxis} columns.</caption>
          <thead><tr><th scope="col">{matrix.rowAxis} ↓ / {matrix.columnAxis} →</th>
            {matrix.columns.map((id) => <th key={id} scope="col">{categoryNames[id]}</th>)}
          </tr></thead>
          <tbody>{matrix.rows.map((id, row) => (
            <tr key={id}><th scope="row">{categoryNames[id]}</th>
              {matrix.cells[row].map((value, column) => <td key={matrix.columns[column]} style={{ '--cell-heat': `${Math.round(value / peak * 25)}%` }}>{value.toLocaleString()}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </AdminTableRegion>
    </section>
  )
}
