import { formatConfidence } from '../../utils/resultFormatting.js'

export function ScoreGauge({ score }) {
  const available = Number.isFinite(score) && score >= 0 && score <= 100
  return (
    <section className="card results-card results-score" aria-labelledby="collapse-score-heading">
      <h2 id="collapse-score-heading">Context Collapse Score</h2>
      {available ? (
        <>
          <div className="results-gauge" role="meter" aria-labelledby="collapse-score-heading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={`${score} out of 100. Zero is full contextual fidelity and 100 is maximum context collapse.`}>
            <svg viewBox="0 0 200 110" aria-hidden="true">
              <path className="results-gauge-track" d="M16 100 A84 84 0 0 1 184 100" />
              <path className="results-gauge-value" d="M16 100 A84 84 0 0 1 184 100" pathLength="100" strokeDasharray="100" style={{ strokeDashoffset: 100 - score }} />
            </svg>
            <span className="results-gauge-reading" aria-hidden="true"><strong>{score}</strong><span>out of 100</span></span>
          </div>
          <div className="results-gauge-labels" aria-hidden="true"><span>0 · Full fidelity</span><span>100 · Maximum collapse</span></div>
        </>
      ) : <p className="results-muted">Score unavailable.</p>}
    </section>
  )
}

export function ConfidenceBar({ confidence }) {
  const available = Number.isFinite(confidence) && confidence >= 0 && confidence <= 1
  const label = available ? formatConfidence(confidence) : null
  return (
    <section className="card results-card results-confidence" aria-labelledby="model-confidence-heading">
      <div className="results-confidence-heading">
        <h2 id="model-confidence-heading">Model confidence</h2>
        {available && <strong aria-hidden="true">{label}</strong>}
      </div>
      {available ? (
        <div className="results-confidence-track" role="meter" aria-labelledby="model-confidence-heading" aria-valuemin={0} aria-valuemax={1} aria-valuenow={confidence} aria-valuetext={label}>
          <span style={{ width: `${confidence * 100}%` }} />
        </div>
      ) : <p className="results-muted">Confidence unavailable.</p>}
      <p className="results-muted">How confident the model is in its category assignment.</p>
    </section>
  )
}
