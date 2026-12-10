import { ArrowRight, CircleAlert, Clock3, FileSearch, LoaderCircle, Search, ShieldCheck, X } from 'lucide-react'
import { ButtonLink } from '../common/ButtonLink.jsx'
import { apiErrorMessage } from '../../services/apiErrors.js'
import { AnalysisProcessing } from './AnalysisProcessing.jsx'

const stateCopy = {
  empty: {
    title: 'No analysis submitted',
    description: 'Start with a claim, headline, URL, or screenshot to see how it compares with its source.',
    Icon: FileSearch,
  },
  loading: {
    title: 'Loading analysis',
    description: 'The analysis result is being requested.',
    Icon: LoaderCircle,
  },
  queued: {
    title: 'Analysis queued',
    description: 'The analysis service has accepted the request and will begin processing when ready.',
    Icon: Clock3,
  },
  processing: {
    title: 'Analysis in progress',
    description: 'The analysis service is reviewing the submitted content.',
    Icon: LoaderCircle,
  },
  failed: {
    title: 'Analysis failed',
    description: 'The analysis service could not complete this request. Return to the analyzer to review your input.',
    Icon: CircleAlert,
  },
  cancelled: {
    title: 'Analysis cancelled',
    description: 'This request was cancelled before a result was available.',
    Icon: X,
  },
  interrupted: {
    title: 'Stopped waiting',
    description: 'The browser stopped checking this analysis. The server job may still be running.',
    Icon: Clock3,
  },
  unavailable: {
    title: 'Analysis service unavailable',
    description: 'Opening a saved analysis requires a connection to the analysis service.',
    Icon: CircleAlert,
  },
  invalid: {
    title: 'Invalid or incomplete result',
    description: 'The returned data is missing the claim information needed to show this analysis.',
    Icon: CircleAlert,
  },
  not_found: {
    title: 'Analysis not found',
    description: 'The requested result could not be found. Check the link or return to the analyzer.',
    Icon: Search,
  },
}

export function AnalysisStatus() {
  return <span role="status" className="results-status-chip"><ShieldCheck size={16} aria-hidden="true" /> Analysis complete</span>
}

export function ResultsStateCard({ status, stage, errorCode, onRetry, onStop }) {
  const { title, description, Icon } = stateCopy[status] ?? stateCopy.invalid
  const pending = status === 'loading' || status === 'queued' || status === 'processing'
  const spin = status === 'loading' || status === 'processing'

  return (
    <section className="card results-state-card" aria-labelledby="results-state-heading">
      <div className="results-state-message" role="status">
        <span className="icon-tile"><Icon className={spin ? 'results-spinner' : undefined} size={24} aria-hidden="true" /></span>
        <h2 id="results-state-heading">{title}</h2>
        <p>{errorCode ? apiErrorMessage(errorCode) : description}</p>
      </div>
      {pending && <div className="results-state-progress"><AnalysisProcessing status={status} stage={stage} showStatus={false} /></div>}
      <div className="results-state-actions">
        <ButtonLink to="/analyze">{pending ? 'Back to analyzer' : 'Go to Claim Analyzer'} <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
        {onRetry && <button type="button" className="results-state-secondary" onClick={onRetry}>Check analysis status again</button>}
        {pending && onStop && <button type="button" className="results-state-secondary" onClick={onStop}>Stop waiting</button>}
      </div>
    </section>
  )
}
