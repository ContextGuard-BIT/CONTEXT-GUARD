import { ShieldCheck } from 'lucide-react'
import { evidenceStances } from '../../../constants/evidence.js'

export function EvidenceOverview({ summary }) {
  return (
    <div className="evidence-overview">
      <dl className="evidence-counts">
        <div><dt>Total passages</dt><dd>{summary.passages}</dd></div>
        {summary.identifiedSources > 0 && <div><dt>Identified sources</dt><dd>{summary.identifiedSources}</dd></div>}
        {evidenceStances.map(({ id, count }) => <div key={id}><dt>{count}</dt><dd>{summary.stanceCounts[id]}</dd></div>)}
      </dl>
      <div className="evidence-overview-notes">
        {summary.confirmedOriginal && <span className="evidence-original-note"><ShieldCheck size={15} aria-hidden="true" />Confirmed original source available</span>}
        {summary.unknownStance > 0 && <span>Passages without a stance: {summary.unknownStance}</span>}
        {summary.metadataOnly > 0 && <span>Source records without passage text: {summary.metadataOnly}</span>}
      </div>
    </div>
  )
}
