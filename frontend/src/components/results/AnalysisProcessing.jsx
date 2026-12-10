import { analysisStageLabels } from '../../constants/analysisStages.js'
import '../../styles/analysis-processing.css'

const descriptions = {
  submitting: 'Sending the analysis request…',
  loading: 'Checking analysis status…',
  queued: 'The analysis is queued.',
  processing: 'The analysis is in progress.',
}

export function AnalysisProcessing({ status, stage, showStatus = true }) {
  const report = stage ? analysisStageLabels[stage] : undefined
  return (
    <div className="analysis-processing">
      <div className="analysis-progress" role="progressbar" aria-label="Analysis progress"><span /></div>
      {(showStatus || report) && (
        <p className="results-muted" role="status">
          {showStatus && descriptions[status]}{report && <span> Reported stage: {report}.</span>}
        </p>
      )}
    </div>
  )
}
