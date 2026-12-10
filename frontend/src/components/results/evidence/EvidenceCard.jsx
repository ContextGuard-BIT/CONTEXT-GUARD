import { ArrowUpRight, Columns2 } from 'lucide-react'
import { reviewTargetId } from '../../../utils/evidencePresentation.js'
import { formatConfidence, formatPublicationDate, shortenText } from '../../../utils/resultFormatting.js'
import { EvidenceStance, SourceRoleLabel } from './EvidenceLabels.jsx'
import { PassageMeasurements } from './TechnicalAnalysis.jsx'

function Passage({ passage }) {
  if (!passage) return <p className="results-muted">Passage text is unavailable.</p>

  const preview = shortenText(passage, 260)
  if (preview === passage) return <blockquote className="evidence-passage">{passage}</blockquote>
  return (
    <details className="evidence-passage evidence-passage-expand">
      <summary><span className="evidence-passage-open-label">Read full passage</span><span className="evidence-passage-close-label">Collapse passage</span><span className="evidence-passage-preview">{preview}</span></summary>
      <blockquote className="evidence-passage-full">{passage}</blockquote>
    </details>
  )
}

export function EvidenceCard({ evidence, distortions, selected, onCompare, onShowDistortion }) {
  const { id, title, publisher, domain, publicationDate, sourceRole, sourceType, passage, url, stance } = evidence
  const { relevance, credibility, credibilityAssessment, credibilityReasons, authority, publisherReputation, limitations } = evidence
  const headingId = reviewTargetId('evidence-heading', id)

  return (
    <article id={reviewTargetId('evidence-card', id)} className="evidence-card" tabIndex={-1} aria-labelledby={headingId}>
      <header className="evidence-card-head">
        <div>
          <h3 id={headingId}>{title || 'Untitled source'}</h3>
          <div className="evidence-source-meta">
            {publisher && <span>{publisher}</span>}
            {domain && <span>{domain}</span>}
            {publicationDate && <time dateTime={publicationDate}>{formatPublicationDate(publicationDate)}</time>}
            {sourceType && <span>{sourceType}</span>}
          </div>
        </div>
        <div className="evidence-card-labels"><EvidenceStance stance={stance} /><SourceRoleLabel role={sourceRole} /></div>
      </header>
      <Passage passage={passage} />
      <div className="evidence-card-meta">
        <dl>
          {relevance !== undefined && <div><dt>Evidence relevance</dt><dd>{formatConfidence(relevance)}</dd></div>}
          <div><dt>Source credibility</dt><dd>{credibility !== undefined ? formatConfidence(credibility) : credibilityAssessment || 'Unavailable'}</dd></div>
        </dl>
        {(credibilityReasons.length > 0 || authority || publisherReputation || limitations.length > 0 || (credibility !== undefined && credibilityAssessment)) && (
          <details className="evidence-inline-disclosure">
            <summary>Source assessment details</summary>
            {credibility !== undefined && credibilityAssessment && <p>{credibilityAssessment}</p>}
            {authority && <p><strong>Source authority</strong> {authority}</p>}
            {publisherReputation && <p><strong>Publisher reputation</strong> {publisherReputation}</p>}
            {credibilityReasons.length > 0 && <ul>{credibilityReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
            {limitations.length > 0 && <><p><strong>Source limitations</strong></p><ul>{limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul></>}
          </details>
        )}
        <PassageMeasurements evidence={evidence} />
      </div>
      <footer className="evidence-card-footer">
        <div className="evidence-card-actions">
          {passage && <button className="evidence-action" type="button" onClick={() => onCompare(id)}><Columns2 size={15} aria-hidden="true" />{selected ? 'View in comparison' : 'Compare passage'}</button>}
          {url ? <a className="evidence-action evidence-source-link" href={url} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={15} aria-hidden="true" /> Open source<span className="results-sr-only"> (opens in a new tab)</span></a>
            : <span className="results-muted">Source link unavailable</span>}
          <code className="evidence-id" aria-label={`Evidence ID ${id}`}>{id}</code>
        </div>
        {distortions.length > 0 && (
          <ul className="evidence-linked-findings" aria-label="Associated distortions">
            {distortions.map((distortion) => (
              <li key={distortion.key}><button className="evidence-text-button" type="button" onClick={() => onShowDistortion(distortion.key)}>View finding · {distortion.type || 'Reported distortion'}</button></li>
            ))}
          </ul>
        )}
      </footer>
    </article>
  )
}
