import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { ButtonLink } from '../components/common/ButtonLink.jsx'
import { useAnalysisSession } from '../contexts/AnalysisSession.jsx'
import { useAnalysis } from '../hooks/useAnalysis.js'
import { configuredAnalysis } from '../services/configuredAnalysis.js'
import { ClaimSelector, ClaimSummary } from '../components/results/ClaimSummary.jsx'
import { AnalysisLimitations, DistortionList, EvidenceReferences, ExplanationPanel } from '../components/results/ResultDetails.jsx'
import { ConfidenceBar, ScoreGauge } from '../components/results/ResultMetrics.jsx'
import { AnalysisStatus, ResultsStateCard } from '../components/results/ResultsState.jsx'
import { UnavailableVerdict, UncertainVerdict, VerdictCard } from '../components/results/VerdictCard.jsx'
import { ClaimComparison } from '../components/results/evidence/ClaimComparison.jsx'
import { EvidenceLibrary } from '../components/results/evidence/EvidenceLibrary.jsx'
import { TechnicalAnalysis } from '../components/results/evidence/TechnicalAnalysis.jsx'
import { resolveResultsState } from '../schemas/analysisResponse.js'
import { reviewTargetId } from '../utils/evidencePresentation.js'
import '../styles/results.css'
import '../styles/evidence.css'

function focusReviewTarget(id) {
  requestAnimationFrame(() => {
    const target = document.getElementById(id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  })
}

function ClaimDashboard({ result }) {
  const [selectedClaimId, setSelectedClaimId] = useState(result.claims[0].id)
  const claim = result.claims.find(({ id }) => id === selectedClaimId) ?? result.claims[0]

  return (
    <>
      {result.claims.length > 1 && <ClaimSelector claims={result.claims} selectedId={claim.id} onChange={setSelectedClaimId} />}
      <nav className="results-section-nav" aria-label="Analysis sections">
        <a href="#results-verdict">Verdict and scores</a>
        <a href="#results-findings">Findings</a>
        <a href="#evidence-library-heading">Evidence library</a>
      </nav>
      <ClaimResult key={claim.id} result={result} claim={claim} />
    </>
  )
}

function ClaimResult({ result, claim }) {
  const [selection, setSelection] = useState(null)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('backend')
  const { verdict, evidence } = claim
  const passages = evidence.filter(({ passage }) => passage)
  const selected = passages.find(({ id }) => id === selection?.id) ?? passages.find(({ id }) => verdict.evidenceIds.includes(id)) ?? passages[0]

  function selectPassage(id, focus = false, findingKey) {
    setSelection({ id, findingKey })
    if (focus) focusReviewTarget('claim-source-comparison')
  }

  function showEvidenceCard(id) {
    setFilter('all')
    focusReviewTarget(reviewTargetId('evidence-card', id))
  }

  function inspectReference(item, findingKey) {
    if (item.passage) selectPassage(item.id, true, findingKey)
    else showEvidenceCard(item.id)
  }

  function changeEvidenceFilter(next, focus = false) {
    setFilter(next)
    if (focus) focusReviewTarget('evidence-library-heading')
  }

  return (
    <>
      <div className="results-layout">
        <ClaimSummary result={result} claim={claim} />
        <div className="results-metrics" id="results-verdict" tabIndex={-1}>
          {verdict.status === 'classified' ? (
            <>
              <VerdictCard categoryId={verdict.category} />
              <ScoreGauge score={verdict.score} />
              <ConfidenceBar confidence={verdict.confidence} />
            </>
          ) : verdict.status === 'invalid' ? <UnavailableVerdict /> : <UncertainVerdict status={verdict.status} />}
          <AnalysisLimitations limitations={claim.limitations} />
          <EvidenceReferences ids={claim.evidenceIds} evidence={evidence} onInspect={inspectReference} />
        </div>
        <div className="results-reading" id="results-findings" tabIndex={-1}>
          <ExplanationPanel explanation={verdict.explanation} />
          <DistortionList distortions={claim.distortions} evidence={evidence} onInspect={inspectReference} />
        </div>
      </div>
      <div className="evidence-workspace">
        <ClaimComparison claim={claim} passages={passages} selected={selected} focusedFinding={selection?.findingKey} onSelect={selectPassage} onShowCard={showEvidenceCard} />
        <EvidenceLibrary claim={claim} selectedEvidence={selected} filter={filter} sort={sort} onFilter={changeEvidenceFilter} onSort={setSort} onCompare={(id) => selectPassage(id, true)} onShowDistortion={(key) => focusReviewTarget(reviewTargetId('distortion', key))} />
        <TechnicalAnalysis technical={claim.technical} selectedEvidence={selected} modelVersion={result.modelVersion} />
      </div>
    </>
  )
}

export function AnalysisResultsPage({ state, onRetry, onStop }) {
  const complete = state.status === 'completed'
  return (
    <div className="shell results">
      <header className="results-heading">
        <div>
          <h1>Analysis results</h1>
          {complete && <AnalysisStatus />}
        </div>
        {complete && <ButtonLink to="/analyze">Analyze another claim <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}
      </header>
      {complete ? <ClaimDashboard key={state.id} result={state.result} /> : <ResultsStateCard status={state.status} stage={state.stage} errorCode={state.errorCode} onRetry={onRetry} onStop={onStop} />}
    </div>
  )
}

function ConnectedResultLookup({ analysisId }) {
  const { submission, resume, stopWaiting } = useAnalysis()
  useEffect(() => { resume(analysisId) }, [analysisId, resume])
  let state = submission
  if (submission.status === 'idle') state = { status: 'loading' }
  if (submission.errorCode === 'not_found') state = { ...submission, status: 'not_found' }
  if (submission.errorCode === 'invalid_json' || submission.errorCode === 'invalid_response') state = { ...submission, status: 'invalid' }
  return <AnalysisResultsPage state={state} onRetry={submission.recoverable ? () => resume(analysisId) : undefined} onStop={stopWaiting} />
}

export function AnalysisResultsRoute() {
  const { analysisId } = useParams()
  const { result } = useAnalysisSession()
  if (result && (!analysisId || result.id === analysisId)) return <AnalysisResultsPage state={result} />
  if (analysisId && configuredAnalysis.canLookup) return <ConnectedResultLookup key={analysisId} analysisId={analysisId} />
  return <AnalysisResultsPage state={resolveResultsState({ analysisId })} />
}
