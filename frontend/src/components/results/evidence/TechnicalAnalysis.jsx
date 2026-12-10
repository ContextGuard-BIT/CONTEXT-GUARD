import { formatConfidence, formatMeasurement, formatReportedNumber } from '../../../utils/resultFormatting.js'

function technicalMetrics(evidence) {
  if (!evidence) return []
  const { relevance, semanticSimilarity, nli } = evidence
  return [
    ['Evidence relevance', relevance === undefined ? undefined : formatConfidence(relevance)],
    ['Semantic similarity', semanticSimilarity === undefined ? undefined : formatMeasurement(semanticSimilarity)],
    ['NLI label', nli?.label],
    ['NLI entailment', nli?.entailment === undefined ? undefined : formatConfidence(nli.entailment)],
    ['NLI neutrality', nli?.neutrality === undefined ? undefined : formatConfidence(nli.neutrality)],
    ['NLI contradiction', nli?.contradiction === undefined ? undefined : formatConfidence(nli.contradiction)],
  ].filter(([, value]) => value !== undefined)
}

function MetricList({ metrics }) {
  return (
    <dl className="evidence-technical-metrics">
      {metrics.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}

export function PassageMeasurements({ evidence }) {
  const metrics = technicalMetrics(evidence)
  if (!metrics.length) return null
  return (
    <details className="evidence-inline-disclosure">
      <summary>Passage measurements</summary>
      <MetricList metrics={metrics} />
    </details>
  )
}

export function TechnicalAnalysis({ technical, selectedEvidence, modelVersion }) {
  const { entities, numbers, features, claimStrength } = technical
  const metrics = technicalMetrics(selectedEvidence)
  if (!modelVersion && !entities.length && !numbers.length && !features.length && !claimStrength && !metrics.length) return null

  return (
    <details className="card results-card evidence-technical" id="technical-analysis">
      <summary><h2>Technical analysis</h2></summary>
      <div className="evidence-technical-body">
        {(modelVersion || claimStrength) && <MetricList metrics={[
          ...(modelVersion ? [['Model version', modelVersion]] : []),
          ...(claimStrength ? [['Claim-strength indicator', claimStrength]] : []),
        ]} />}
        {entities.length > 0 && <section><h3>Extracted entities</h3><ul>{entities.map(({ name, type }, index) => <li key={index}>{name}{type ? ` · ${type}` : ''}</li>)}</ul></section>}
        {numbers.length > 0 && <section><h3>Extracted numerical values</h3><ul>{numbers.map((number, index) => <li key={index}>{number.label ? `${number.label}: ` : ''}{formatReportedNumber(number)}</li>)}</ul></section>}
        {features.length > 0 && (
          <section><h3>Reported distortion features</h3><ul>{features.map(({ name, value }, index) => (
            <li key={index}>{name}{value === undefined ? '' : `: ${typeof value === 'boolean' ? value ? 'Yes' : 'No' : formatMeasurement(value)}`}</li>
          ))}</ul></section>
        )}
        {metrics.length > 0 && (
          <section>
            <h3>Selected passage measurements</h3>
            <p className="results-muted">{selectedEvidence.title || selectedEvidence.id}</p>
            <MetricList metrics={metrics} />
            <details className="evidence-inline-disclosure"><summary>About these measurements</summary><p>Semantic similarity measures text alignment. Natural Language Inference (NLI) reports the modeled relationship between the passage and claim. Each measurement has its own scale and interpretation.</p></details>
          </section>
        )}
      </div>
    </details>
  )
}
