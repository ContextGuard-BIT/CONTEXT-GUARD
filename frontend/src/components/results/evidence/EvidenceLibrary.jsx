import { FileSearch } from 'lucide-react'
import { evidenceStances } from '../../../constants/evidence.js'
import { availableEvidenceSorts, filterEvidence, sortEvidence, summarizeEvidence } from '../../../utils/evidencePresentation.js'
import { EvidenceOverview } from './EvidenceOverview.jsx'
import { EvidenceCard } from './EvidenceCard.jsx'

function EvidenceFilters({ summary, filter, onFilter }) {
  const filters = [
    { id: 'all', label: 'All evidence', count: summary.passages },
    ...evidenceStances.map(({ id, filter: label }) => ({ id, label, count: summary.stanceCounts[id] })),
  ]
  return (
    <div className="evidence-filter-buttons" role="group" aria-label="Filter evidence by stance">
      {filters.map(({ id, label, count }) => (
        <button key={id} type="button" aria-pressed={filter === id} onClick={() => onFilter(id)}>{label} <span>{count}</span></button>
      ))}
    </div>
  )
}

function EvidenceSort({ options, sort, onSort }) {
  if (options.length <= 1) return null
  return (
    <div className="evidence-select evidence-sort">
      <label htmlFor="evidence-sort">Sort by</label>
      <select id="evidence-sort" value={sort} onChange={(event) => onSort(event.target.value)}>
        {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </div>
  )
}

export function EvidenceLibrary({ claim, selectedEvidence, filter, sort, onFilter, onSort, onCompare, onShowDistortion }) {
  const { evidence, distortions } = claim
  const summary = summarizeEvidence(evidence)
  const visible = sortEvidence(filterEvidence(evidence, filter), sort)

  return (
    <section className="card results-card evidence-library" aria-labelledby="evidence-library-heading">
      <div className="results-label"><FileSearch size={18} aria-hidden="true" /><h2 id="evidence-library-heading" tabIndex={-1}>Evidence library</h2></div>
      {!evidence.length ? <p className="results-muted">No evidence records were returned for this claim.</p> : (
        <>
          <EvidenceOverview summary={summary} />
          <div className="evidence-library-tools">
            <EvidenceFilters summary={summary} filter={filter} onFilter={onFilter} />
            <EvidenceSort options={availableEvidenceSorts(evidence)} sort={sort} onSort={onSort} />
          </div>
          <p className="results-muted evidence-visible-count" role="status">{visible.length === 0 ? 'No passages match this filter.' : `Showing ${visible.length} ${visible.length === 1 ? 'evidence record' : 'evidence records'}`}</p>
          {visible.length === 0 ? <button className="evidence-text-button" type="button" onClick={() => onFilter('all', true)}>Show all evidence</button> : (
            <div className="evidence-list">
              {visible.map((item) => <EvidenceCard key={item.id} evidence={item} selected={selectedEvidence?.id === item.id} distortions={distortions.filter(({ evidenceIds }) => evidenceIds.includes(item.id))} onCompare={onCompare} onShowDistortion={onShowDistortion} />)}
            </div>
          )}
        </>
      )}
    </section>
  )
}
