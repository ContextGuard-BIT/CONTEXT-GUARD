import { FileText } from 'lucide-react'
import { formatAnalysisDate, shortenText } from '../../utils/resultFormatting.js'

const inputLabels = {
  text: 'Plain text',
  headline: 'News headline',
  url: 'URL',
  image: 'Screenshot or image',
}

function SubmittedText({ label, content }) {
  const preview = shortenText(content, 220)
  if (preview === content) {
    return <div className="result-text-block"><h4>{label}</h4><p>{content}</p></div>
  }
  return (
    <details className="result-disclosure">
      <summary>{label}<span className="result-disclosure-preview">{preview}</span></summary>
      <p className="result-disclosure-full">{content}</p>
    </details>
  )
}

export function ClaimSummary({ result, claim }) {
  const { inputType, submittedContent, sourceUrl, analyzedAt, normalizedText, ocrText } = result
  return (
    <section className="card results-card results-summary" aria-labelledby="extracted-claim-heading">
      <div className="results-label"><FileText size={17} aria-hidden="true" /><h2 id="extracted-claim-heading">Extracted factual claim</h2></div>
      <blockquote className="results-claim-text">{claim.text}</blockquote>
      <div className="results-submission">
        <h3>Submission details</h3>
        {(inputType || sourceUrl || analyzedAt) && (
          <dl className="results-metadata">
            {inputType && <div><dt>Input format</dt><dd>{inputLabels[inputType]}</dd></div>}
            {analyzedAt && <div><dt>Analyzed</dt><dd><time dateTime={analyzedAt}>{formatAnalysisDate(analyzedAt)}</time></dd></div>}
            {sourceUrl && <div className="results-source"><dt>Original source URL</dt><dd><a href={sourceUrl} target="_blank" rel="noopener noreferrer">{sourceUrl}<span className="results-sr-only"> (opens in a new tab)</span></a></dd></div>}
          </dl>
        )}
        {submittedContent ? <SubmittedText label="Submitted content" content={submittedContent} /> : <p className="results-muted">Submitted content is unavailable.</p>}
        {normalizedText && <SubmittedText label="Normalized text" content={normalizedText} />}
        {ocrText && <SubmittedText label="Text extracted from image" content={ocrText} />}
      </div>
    </section>
  )
}

export function ClaimSelector({ claims, selectedId, onChange }) {
  return (
    <div className="card results-claim-picker">
      <label htmlFor="results-claim-select">Extracted claims <span>{claims.length} available</span></label>
      <select id="results-claim-select" value={selectedId} onChange={(event) => onChange(event.target.value)}>
        {claims.map((claim, index) => <option key={claim.id} value={claim.id}>Claim {index + 1} · {shortenText(claim.text, 76)}</option>)}
      </select>
    </div>
  )
}
