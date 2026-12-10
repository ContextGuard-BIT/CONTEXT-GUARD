import { Fragment } from 'react'
import { Columns2 } from 'lucide-react'
import { comparisonCandidates, resolveTextHighlights } from '../../../utils/evidenceHighlights.js'
import { formatReportedNumber, shortenText } from '../../../utils/resultFormatting.js'
import { EvidenceStance, SourceRoleLabel } from './EvidenceLabels.jsx'

function HighlightedText({ text, ranges }) {
  return (
    <>
      {ranges.map(({ start, end }, index) => (
        <Fragment key={start}>{text.slice(ranges[index - 1]?.end ?? 0, start)}<mark>{text.slice(start, end)}</mark></Fragment>
      ))}
      {text.slice(ranges.at(-1)?.end ?? 0)}
    </>
  )
}

function ComparisonQuotation({ text, ranges }) {
  return (
    <>
      <blockquote><HighlightedText text={text} ranges={ranges} /></blockquote>
      {ranges.length > 0 && <p className="results-sr-only">Highlighted wording. {ranges.map(({ start, end }) => text.slice(start, end)).join('. ')}</p>}
    </>
  )
}

export function NumericalChange({ change }) {
  if (!change) return null
  return (
    <div className="evidence-numerical">
      {(change.claim || change.source) && (
        <dl>
          {change.claim && <div><dt>Claim value</dt><dd>{formatReportedNumber(change.claim)}</dd></div>}
          {change.source && <div><dt>Source value</dt><dd>{formatReportedNumber(change.source)}</dd></div>}
        </dl>
      )}
      {change.explanation && <p className="results-muted">{change.explanation}</p>}
    </div>
  )
}

export function ClaimComparison({ claim, passages, selected, focusedFinding, onSelect, onShowCard }) {
  if (!selected) return null

  const findings = claim.distortions.filter(({ evidenceIds }) => evidenceIds.includes(selected.id))
  const active = focusedFinding && findings.find(({ key }) => key === focusedFinding)
  const comparisonFindings = active ? [active] : findings
  const highlightInputs = active ? comparisonFindings : [...findings, claim.verdict]
  const claimHighlights = resolveTextHighlights(claim.text, comparisonCandidates(highlightInputs, selected.id, 'claim_text'))
  const sourceHighlights = resolveTextHighlights(selected.passage, comparisonCandidates(highlightInputs, selected.id, 'passage'))
  const hasHighlights = claimHighlights.length > 0 || sourceHighlights.length > 0

  return (
    <section className="card results-card evidence-comparison" id="claim-source-comparison" tabIndex={-1} aria-labelledby="comparison-heading">
      <header className="evidence-section-head">
        <div className="results-label"><Columns2 size={18} aria-hidden="true" /><h2 id="comparison-heading">Claim–source comparison</h2></div>
        {passages.length > 1 && (
          <div className="evidence-select evidence-passage-select">
            <label htmlFor="selected-evidence">Evidence passage</label>
            <select id="selected-evidence" value={selected.id} onChange={(event) => onSelect(event.target.value)}>
              {passages.map((item) => <option key={item.id} value={item.id}>{shortenText(item.title || 'Untitled source', 55)} · {shortenText(item.id, 24)}</option>)}
            </select>
          </div>
        )}
      </header>
      <div className="evidence-comparison-grid">
        <section className="evidence-comparison-side">
          <h3>Extracted claim</h3>
          <ComparisonQuotation text={claim.text} ranges={claimHighlights} />
        </section>
        <section className="evidence-comparison-side evidence-comparison-source">
          <h3>Source passage</h3>
          <p>{selected.title || 'Untitled source'}</p>
          <div className="evidence-card-labels"><SourceRoleLabel role={selected.sourceRole} /><EvidenceStance stance={selected.stance} /></div>
          <ComparisonQuotation text={selected.passage} ranges={sourceHighlights} />
          {claim.verdict.sourceFragment && claim.verdict.evidenceIds.includes(selected.id) && !sourceHighlights.length && (
            <p>Quoted evidence: <q>{claim.verdict.sourceFragment}</q></p>
          )}
        </section>
      </div>
      <div className="evidence-comparison-caption">
        {hasHighlights && <p className="results-muted"><span className="evidence-mark-key" aria-hidden="true" /> Highlighted text matches wording identified by the analysis.</p>}
        <button className="evidence-text-button" type="button" onClick={() => onShowCard(selected.id)}>View evidence card</button>
      </div>
      {comparisonFindings.length > 0 && (
        <div className="evidence-finding-notes">
          <div className="evidence-finding-head">
            <h3>{active ? 'Selected finding' : 'Reported changes'}</h3>
            {active && <button className="evidence-text-button" type="button" onClick={() => onSelect(selected.id, true)}>Show all associated findings</button>}
          </div>
          <ul>
            {comparisonFindings.map((finding) => (
              <li key={finding.key}>
                <strong>{finding.type || 'Reported distortion'}</strong>
                {finding.description && <p>{finding.description}</p>}
                <NumericalChange change={finding.numericalChange} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
