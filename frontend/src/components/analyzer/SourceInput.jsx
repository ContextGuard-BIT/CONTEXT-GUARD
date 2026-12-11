import { Link2, Search } from 'lucide-react'
import { FieldError } from './FieldError.jsx'

export function SourceInput({ mode, url, passage, onPassageChange, error, passageError, onModeChange, onUrlChange, onUrlBlur }) {
  return (
    <fieldset className="analyzer-source">
      <legend>Original source <span className="analyzer-hint">Optional</span></legend>
      <p className="analyzer-hint">Choose how to find material to compare with your claim.</p>
      <div className="analyzer-source-options">
        <label className="analyzer-source-option">
          <input type="radio" name="source-method" value="automatic" checked={mode === 'automatic'} onChange={() => onModeChange('automatic')} />
          <span><strong><Search size={16} aria-hidden="true" /> Find sources automatically</strong><small>Uses the retrieval service when one is connected.</small></span>
        </label>
        <label className="analyzer-source-option">
          <input type="radio" name="source-method" value="provided" checked={mode === 'provided'} onChange={() => onModeChange('provided')} />
          <span><strong><Link2 size={16} aria-hidden="true" /> Provide a source URL or passage</strong><small>Compare the claim with a source you already have.</small></span>
        </label>
      </div>
      {mode === 'provided' && (
        <div className="analyzer-field analyzer-source-url">
          <label htmlFor="source-passage">Source passage</label>
          <textarea id="source-passage" rows={3} value={passage} onChange={(event) => onPassageChange(event.target.value)} aria-invalid={Boolean(passageError)} aria-describedby={passageError ? 'source-passage-error' : undefined} />
          <FieldError id="source-passage-error" message={passageError} />
          <label htmlFor="source-url">Original source URL</label>
          <p className="analyzer-hint" id="source-url-hint">Enter the source of the original wording, or leave this blank when pasting a passage.</p>
          <input id="source-url" type="url" autoComplete="off" placeholder="https://…" value={url} aria-invalid={Boolean(error)} aria-describedby={`source-url-hint${error ? ' source-url-error' : ''}`} onChange={(event) => onUrlChange(event.target.value)} onBlur={onUrlBlur} />
          <FieldError id="source-url-error" message={error} />
        </div>
      )}
    </fieldset>
  )
}
