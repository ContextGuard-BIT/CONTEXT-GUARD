import { useRef, useState } from 'react'
import { Clipboard, FlaskConical, X } from 'lucide-react'
import { educationalClaims } from '../../constants/analyzer.js'
import { submittedCharacterCount } from '../../schemas/analysisRequest.js'
import { FieldError } from './FieldError.jsx'

export function CountedTextField({ mode, value, limit, error, onChange, onBlur }) {
  const fieldRef = useRef(null)
  const [clipboardMessage, setClipboardMessage] = useState('')
  const characters = submittedCharacterCount(value)
  const multiline = mode === 'text'
  const Field = multiline ? 'textarea' : 'input'

  async function pasteFromClipboard() {
    const field = fieldRef.current
    const beforePaste = field.value
    const { selectionStart, selectionEnd } = field
    setClipboardMessage('')
    try {
      const pasted = await navigator.clipboard.readText()
      if (fieldRef.current !== field || field.value !== beforePaste) return
      if (!pasted) {
        setClipboardMessage('The clipboard is empty.')
        return
      }
      const start = selectionStart + pasted.length
      onChange(beforePaste.slice(0, selectionStart) + pasted + beforePaste.slice(selectionEnd))
      requestAnimationFrame(() => {
        if (fieldRef.current !== field) return
        field.focus()
        field.setSelectionRange(start, start)
      })
    } catch {
      if (fieldRef.current !== field) return
      setClipboardMessage('Clipboard access is unavailable. Paste directly into the field.')
      field.focus()
    }
  }

  function replaceContent(nextValue) {
    setClipboardMessage('')
    onChange(nextValue)
    fieldRef.current.focus()
  }

  return (
    <div className="analyzer-field">
      <label htmlFor={`claim-${mode}`}>{multiline ? 'Text to analyze' : 'Headline to analyze'}</label>
      <p id="content-hint" className="analyzer-hint">{multiline ? 'Enter a claim, social post, or excerpt. Keep any qualifiers that appeared with it.' : 'Enter the headline as published, including names or numbers it contains.'}</p>
      <Field
        ref={fieldRef}
        id={`claim-${mode}`}
        rows={multiline ? 6 : undefined}
        type={multiline ? undefined : 'text'}
        placeholder={multiline ? 'Paste or type a claim here…' : 'Enter a news headline…'}
        value={value}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={`content-hint content-count${error ? ' content-error' : ''}`}
        onChange={(event) => { setClipboardMessage(''); onChange(event.target.value) }}
        onBlur={onBlur}
      />
      <div className="analyzer-field-tools">
        <div className="analyzer-action-list">
          {multiline && <button type="button" className="analyzer-small-button" onClick={pasteFromClipboard}><Clipboard size={15} aria-hidden="true" /> Paste</button>}
          <button type="button" className="analyzer-small-button" disabled={!value} onClick={() => replaceContent('')}><X size={15} aria-hidden="true" /> Clear</button>
        </div>
        <span id="content-count" className={characters > limit ? 'analyzer-error' : 'analyzer-hint'}>{characters.toLocaleString()} / {limit.toLocaleString()} characters</span>
      </div>
      <FieldError id="content-error" message={error} />
      <p className="analyzer-hint" role="status">{clipboardMessage}</p>
      <button type="button" className="analyzer-example" onClick={() => replaceContent(educationalClaims[mode])}>
        <FlaskConical size={16} aria-hidden="true" /> Use an educational example
      </button>
    </div>
  )
}

export function ContentUrlField({ value, error, onChange, onBlur }) {
  const fieldRef = useRef(null)
  return (
    <div className="analyzer-field">
      <label htmlFor="content-url">Content URL to analyze</label>
      <p className="analyzer-hint" id="content-url-hint">Paste the address of the article or post. The analysis service extracts its webpage content.</p>
      <div className="analyzer-inline-field">
        <input ref={fieldRef} id="content-url" type="url" autoComplete="off" placeholder="https://…" value={value} required aria-invalid={Boolean(error)} aria-describedby={`content-url-hint${error ? ' content-error' : ''}`} onChange={(event) => onChange(event.target.value)} onBlur={onBlur} />
        <button type="button" className="analyzer-small-button" disabled={!value} onClick={() => { onChange(''); fieldRef.current.focus() }}><X size={15} aria-hidden="true" /> Clear</button>
      </div>
      <FieldError id="content-error" message={error} />
    </div>
  )
}
