import { useEffect, useState } from 'react'
import { ArrowRight, Info, RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { emptyAnalyzerDraft } from '../../constants/analyzer.js'
import { useAnalysisSession } from '../../contexts/AnalysisSession.jsx'
import { useAnalysis } from '../../hooks/useAnalysis.js'
import { prepareAnalysisRequest, validateAnalysisDraft } from '../../schemas/analysisRequest.js'
import { configuredAnalysisLimits } from '../../services/configuredAnalysis.js'
import { apiErrorMessage } from '../../services/apiErrors.js'
import { AnalysisProcessing } from '../results/AnalysisProcessing.jsx'
import { AnalysisConnectivity } from './AnalysisConnectivity.jsx'
import { CountedTextField, ContentUrlField } from './ContentFields.jsx'
import { ImageUpload } from './ImageUpload.jsx'
import { InputTabs } from './InputTabs.jsx'
import { SourceInput } from './SourceInput.jsx'

const pendingStates = new Set(['submitting', 'loading', 'queued', 'processing'])

export function AnalyzerForm({ example }) {
  const [mode, setMode] = useState('text')
  const [draft, setDraft] = useState(() => example ? { ...emptyAnalyzerDraft, text: example.claim } : emptyAnalyzerDraft)
  const [touched, setTouched] = useState({})
  const [imageError, setImageError] = useState('')
  const [resetCount, setResetCount] = useState(0)
  const { submission, submit, resume, clear, stopWaiting } = useAnalysis()
  const { setResult } = useAnalysisSession()
  const navigate = useNavigate()

  useEffect(() => {
    if (submission.status !== 'completed') return
    setResult(submission)
    navigate('/results')
  }, [navigate, setResult, submission])

  const errors = validateAnalysisDraft(mode, draft, configuredAnalysisLimits)
  const submitting = pendingStates.has(submission.status)
  const contentError = (touched[mode] || draft[mode]) ? errors.content : ''
  const sourceError = (touched.source || draft.sourceUrl) ? errors.source : ''
  const passageError = (touched.source || draft.sourcePassage) ? errors.passage : ''
  const statusMessage = submission.errorCode ? (submission.publicReason ?? apiErrorMessage(submission.errorCode))
    : submission.status === 'failed' ? 'The analysis failed. Your draft is still available.'
      : submission.status === 'cancelled' ? 'The analysis service confirmed cancellation.' : ''

  function updateDraft(key, value) {
    clear()
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function selectImage(file) {
    clear()
    setImageError('')
    setDraft((current) => ({ ...current, file, fileReady: false }))
  }

  function handleDecoded(file, valid) {
    if (draft.file !== file) return
    if (!valid) {
      selectImage(null)
      setImageError('This image could not be read as a supported format. Choose another file.')
    } else if (!draft.fileReady) {
      setDraft((current) => current.file === file ? { ...current, fileReady: true } : current)
    }
  }

  function resetForm(event) {
    const form = event.currentTarget.form
    setDraft(emptyAnalyzerDraft)
    setTouched({})
    setMode('text')
    setImageError('')
    setResetCount((count) => count + 1)
    clear()
    requestAnimationFrame(() => form?.querySelector('#tab-text')?.focus())
  }

  function markTouched(key) {
    setTouched((current) => current[key] ? current : { ...current, [key]: true })
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    markTouched(mode)
    if (draft.sourceMode === 'provided') markTouched('source')
    const request = prepareAnalysisRequest(mode, draft, configuredAnalysisLimits)
    if (request) {
      submit(request)
    } else {
      const form = event.currentTarget
      const contentId = mode === 'url' ? 'content-url' : mode === 'image' ? 'claim-image-browse' : `claim-${mode}`
      const invalidId = errors.content ? contentId : errors.passage ? 'source-passage' : 'source-url'
      requestAnimationFrame(() => form.querySelector(`#${invalidId}`)?.focus())
    }
  }

  return (
    <form className="card analyzer-form" onSubmit={handleSubmit} noValidate aria-label="Claim analyzer">
      {example && mode === 'text' && draft.text === example.claim && <p className="analyzer-hint analyzer-example-label">Educational example · {example.label}</p>}
      <fieldset className="analyzer-controls" disabled={submitting}>
        <legend className="analyzer-sr-only">Claim and source details</legend>
        <InputTabs key={resetCount} mode={mode} onChange={(next) => { setMode(next); clear() }}>
          {mode === 'image' ? (
            <ImageUpload file={draft.file} fileReady={draft.fileReady} maxBytes={configuredAnalysisLimits.imageBytes} error={imageError || contentError} ocrText={submission.result?.ocrText} onSelect={selectImage} onRemove={() => selectImage(null)} onDecoded={handleDecoded} onReject={(message) => { clear(); setImageError(draft.file ? `${message} Your previous image is still selected.` : message) }} />
          ) : mode === 'url' ? (
            <ContentUrlField value={draft.url} error={contentError} onChange={(value) => updateDraft(mode, value)} onBlur={() => markTouched(mode)} />
          ) : (
            <CountedTextField mode={mode} value={draft[mode]} limit={configuredAnalysisLimits[mode]} error={contentError} onChange={(value) => updateDraft(mode, value)} onBlur={() => markTouched(mode)} />
          )}
        </InputTabs>
        <SourceInput mode={draft.sourceMode} url={draft.sourceUrl} passage={draft.sourcePassage} onPassageChange={(value) => updateDraft('sourcePassage', value)} error={sourceError} passageError={passageError} onModeChange={(value) => updateDraft('sourceMode', value)} onUrlChange={(value) => updateDraft('sourceUrl', value)} onUrlBlur={() => markTouched('source')} />
      </fieldset>
      <div className="analyzer-submit">
        <div className="analyzer-submit-actions">
          <button type="submit" className="button button--primary analyzer-submit-button" disabled={submitting}>
            Analyze claim <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" className="analyzer-small-button" disabled={submitting} onClick={resetForm}><RotateCcw size={16} aria-hidden="true" /> Reset form</button>
          {submitting && <button type="button" className="analyzer-small-button" onClick={stopWaiting}>Stop waiting</button>}
          {submission.recoverable && <button type="button" className="analyzer-small-button" onClick={() => resume(submission.id)}>Check analysis status again</button>}
        </div>
        {submitting ? <AnalysisProcessing status={submission.status} stage={submission.stage} /> : (
          <div className={statusMessage ? 'analyzer-notice' : 'analyzer-hint'} role="status">
            {statusMessage && <Info size={17} aria-hidden="true" />}
            <span>
              {statusMessage || 'Live verification requires a connection to the analysis service.'}
              {submission.acceptanceUnknown && ' The service may have received the request. A new submission could create a duplicate job.'}
            </span>
          </div>
        )}
        <AnalysisConnectivity disabled={submitting} />
      </div>
    </form>
  )
}
