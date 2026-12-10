import { FileSearch, ListChecks, MessageSquareText } from 'lucide-react'
import { reviewTargetId } from '../../utils/evidencePresentation.js'
import { NumericalChange } from './evidence/ClaimComparison.jsx'

function ReferenceIds({ ids, evidence, onInspect }) {
  return (
    <ul className="results-reference-list" aria-label="Evidence references">
      {ids.map((id) => {
        const item = evidence.find((candidate) => candidate.id === id)
        return (
          <li key={id}>
            {item ? <button className="evidence-text-button evidence-reference-link" type="button" onClick={() => onInspect(item)}>{item.title && <span>{item.title}</span>}<code>{item.id}</code></button>
              : <span className="results-muted">Unavailable · <code>{id}</code></span>}
          </li>
        )
      })}
    </ul>
  )
}

export function ExplanationPanel({ explanation }) {
  return (
    <section className="card results-card results-explanation" aria-labelledby="explanation-heading">
      <div className="results-label"><MessageSquareText size={18} aria-hidden="true" /><h2 id="explanation-heading">Explanation</h2></div>
      <p className={explanation ? 'results-prose' : 'results-muted'}>{explanation || 'An explanation is unavailable for this claim.'}</p>
    </section>
  )
}

export function DistortionList({ distortions, evidence, onInspect }) {
  return (
    <section className="card results-card results-distortions" aria-labelledby="distortions-heading">
      <div className="results-label"><ListChecks size={18} aria-hidden="true" /><h2 id="distortions-heading">Detected distortions</h2></div>
      {distortions.length ? (
        <ul className="results-distortion-list">
          {distortions.map((distortion) => (
            <li key={distortion.key}>
              <h3 id={reviewTargetId('distortion', distortion.key)} tabIndex={-1}>{distortion.type || 'Reported distortion'}</h3>
              {distortion.description && <p className="results-prose">{distortion.description}</p>}
              {(distortion.claimFragment || distortion.sourceFragment) && (
                <dl className="results-fragments">
                  <div><dt>Claim fragment</dt><dd className={distortion.claimFragment ? '' : 'results-muted'}>{distortion.claimFragment || 'No claim fragment supplied.'}</dd></div>
                  <div><dt>Source fragment</dt><dd className={distortion.sourceFragment ? '' : 'results-muted'}>{distortion.sourceFragment || 'No source fragment supplied.'}</dd></div>
                </dl>
              )}
              <NumericalChange change={distortion.numericalChange} />
              {distortion.evidenceIds.length > 0 && <ReferenceIds ids={distortion.evidenceIds} evidence={evidence} onInspect={(item) => onInspect(item, distortion.key)} />}
            </li>
          ))}
        </ul>
      ) : <p className="results-muted">No itemized distortion findings were provided.</p>}
    </section>
  )
}

export function AnalysisLimitations({ limitations }) {
  if (!limitations.length) return null
  return (
    <section className="card results-card results-limitations" aria-labelledby="limitations-heading">
      <h2 id="limitations-heading">Analysis limitations</h2>
      <ul>{limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
    </section>
  )
}

export function EvidenceReferences({ ids, evidence, onInspect }) {
  if (!ids.length) return null
  return (
    <section className="card results-card results-evidence" aria-labelledby="evidence-references-heading">
      <div className="results-label"><FileSearch size={18} aria-hidden="true" /><h2 id="evidence-references-heading">Evidence references</h2></div>
      <ReferenceIds ids={ids} evidence={evidence} onInspect={onInspect} />
    </section>
  )
}
