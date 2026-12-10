import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { formatAnalysisDate, formatPublicationDate } from '../../utils/resultFormatting.js'
import { adminLabel, unavailable, visibleAdminRows } from '../../utils/adminPresentation.js'
import { AdminTableRegion } from './AdminTableRegion.jsx'

export function displayAdminValue(value, type) {
  if (value === undefined || value === null) return unavailable
  if (type === 'time') return formatAnalysisDate(value)
  if (type === 'date') return formatPublicationDate(value)
  if (type === 'status') return adminLabel(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return value.toLocaleString()
  return value
}

export function ServiceStatus({ value }) {
  return <span className={`admin-status admin-status--${value ?? 'unknown'}`}>{adminLabel(value)}</span>
}

export function AdminFields({ values, fields }) {
  return (
    <dl className="admin-fields">
      {fields.map(([key, label, type]) => (
        <div key={key}><dt>{label}</dt><dd>
          {type === 'url' && values[key] ? <a href={values[key]} target="_blank" rel="noopener noreferrer">{values[key]}</a>
            : type === 'status' ? <ServiceStatus value={values[key]} /> : displayAdminValue(values[key], type)}
        </dd></div>
      ))}
    </dl>
  )
}

export function AdminDataTable({ title, rows, columns, filterBy = [], onDetails }) {
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({})
  const [sorting, setSorting] = useState({})
  const [page, setPage] = useState(1)
  const results = visibleAdminRows(rows, { query, filters, ...sorting, page })
  const searchId = useId()

  function sortBy(key) {
    setSorting({ sortKey: key, direction: sorting.sortKey === key ? -sorting.direction : 1 })
    setPage(1)
  }

  return (
    <section className="card admin-panel admin-table-section" aria-labelledby={`${searchId}-title`}>
      <div className="admin-panel-head">
        <h2 id={`${searchId}-title`}>{title}</h2>
        <span className="admin-muted" role="status">{results.total} {results.total === 1 ? 'record' : 'records'}</span>
      </div>
      <div className="admin-filters">
        <div className="admin-field admin-search"><label htmlFor={searchId}>Search records</label>
          <span><Search size={16} aria-hidden="true" /><input id={searchId} type="search" placeholder="Search records" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></span>
        </div>
        {filterBy.map(([key, label]) => {
          const id = `${searchId}-${key}`
          const options = [...new Set(rows.map((row) => row[key]).filter((value) => value !== undefined))].sort()
          return (
            <div className="admin-field" key={key}>
              <label htmlFor={id}>{label}</label>
              <select id={id} value={filters[key] ?? ''} onChange={(event) => { setFilters({ ...filters, [key]: event.target.value }); setPage(1) }}>
                <option value="">All</option>
                {options.map((value) => <option key={value} value={value}>{typeof value === 'string' ? adminLabel(value) : displayAdminValue(value)}</option>)}
              </select>
            </div>
          )
        })}
      </div>
      {results.rows.length ? (
        <AdminTableRegion label={`${title} table`}>
          <table className="admin-table">
            <caption className="admin-sr-only">{title}</caption>
            <thead><tr>
              {columns.map(([key, label]) => {
                const active = sorting.sortKey === key
                const Icon = !active ? ArrowUpDown : sorting.direction === 1 ? ArrowUp : ArrowDown
                return <th key={key} scope="col" aria-sort={active ? sorting.direction === 1 ? 'ascending' : 'descending' : undefined}>
                  <button type="button" onClick={() => sortBy(key)}>{label}<Icon size={13} aria-hidden="true" /></button>
                </th>
              })}
              <th scope="col">Details</th>
            </tr></thead>
            <tbody>{results.rows.map((row) => (
              <tr key={row.id}>
                {columns.map(([key, , type], index) => {
                  const Cell = index === 0 ? 'th' : 'td'
                  return <Cell key={key} scope={index === 0 ? 'row' : undefined}>{type === 'status' ?
                    <ServiceStatus value={row[key]} /> : displayAdminValue(row[key], type)}</Cell>
                })}
                <td><button className="admin-text-button" type="button" aria-label={`View details for ${row[columns[0][0]] ?? row.id}`} onClick={(event) => onDetails(row, event.currentTarget)}>View</button></td>
              </tr>
            ))}</tbody>
          </table>
        </AdminTableRegion>
      ) : <p className="admin-table-empty">{rows.length ? 'No records match these filters.' : 'No records were supplied.'}</p>}
      {results.total > 0 && <div className="admin-pagination" aria-label="Table pagination">
        <span role="status">Page {results.current} of {results.pageCount}</span>
        <button className="admin-button" type="button" disabled={results.current <= 1} onClick={() => setPage(results.current - 1)}><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
        <button className="admin-button" type="button" disabled={results.current >= results.pageCount} onClick={() => setPage(results.current + 1)}>Next <ChevronRight size={16} aria-hidden="true" /></button>
      </div>}
    </section>
  )
}
