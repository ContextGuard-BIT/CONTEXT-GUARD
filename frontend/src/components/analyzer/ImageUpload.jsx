import { useCallback, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { imageAccept } from '../../constants/analyzer.js'
import { formatFileSize, hasImageSignature, validateImageFile } from '../../schemas/analysisRequest.js'
import { FieldError } from './FieldError.jsx'

function ImagePreview({ file, onDecoded }) {
  const attachPreview = useCallback((node) => {
    if (!node) return
    const url = URL.createObjectURL(file)
    node.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function handleLoad(event) {
    const image = event.currentTarget
    const url = image.src
    const supported = await hasImageSignature(file).catch(() => false)
    if (image.isConnected && image.src === url) onDecoded(file, supported)
  }

  return <img ref={attachPreview} alt="Selected image preview" onLoad={handleLoad} onError={() => onDecoded(file, false)} />
}

export function ImageUpload({ file, fileReady, maxBytes, error, ocrText, onSelect, onReject, onRemove, onDecoded }) {
  const input = useRef(null)
  const browse = useRef(null)
  const [dragging, setDragging] = useState(false)

  function selectFiles(files) {
    if (files.length !== 1) {
      onReject('Choose one screenshot or image at a time.')
      return
    }
    const next = files[0]
    const message = validateImageFile(next, maxBytes)
    if (message) onReject(message)
    else onSelect(next)
  }

  return (
    <div className="analyzer-field">
      <p className="analyzer-label" id="upload-label">Screenshot or image to analyze</p>
      <p className="analyzer-hint" id="upload-hint">Choose an image with readable text. The analysis service uses OCR to extract its wording.</p>
      <div
        className={`analyzer-dropzone${dragging ? ' is-dragging' : ''}${file ? ' has-image' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
          setDragging(true)
        }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); selectFiles(event.dataTransfer.files) }}
      >
        <input ref={input} type="file" accept={imageAccept} aria-labelledby="upload-label" hidden onChange={(event) => { if (event.target.files.length) selectFiles(event.target.files); event.target.value = '' }} />
        {file ? (
          <>
            <div className="analyzer-image-preview"><ImagePreview file={file} onDecoded={onDecoded} /></div>
            <p className="analyzer-filename"><strong>{file.name}</strong> <span className="analyzer-hint">{formatFileSize(file.size)}</span></p>
            {!fileReady && <p className="analyzer-hint" role="status">Checking the image preview…</p>}
          </>
        ) : (
          <>
            <span className="icon-tile"><ImagePlus size={23} aria-hidden="true" /></span>
            <strong>Drop an image here</strong>
            <p className="analyzer-hint" id="upload-formats">PNG, JPEG, or WebP · Up to {formatFileSize(maxBytes)}</p>
          </>
        )}
        <div className="analyzer-action-list">
          <button ref={browse} id="claim-image-browse" type="button" className="analyzer-small-button"
            aria-describedby={`upload-hint${file ? '' : ' upload-formats'}${error ? ' content-error' : ''}`}
            onClick={() => input.current.click()}>{file ? 'Replace image' : 'Browse files'}</button>
          {file && <button type="button" className="analyzer-small-button" onClick={() => { onRemove(); browse.current.focus() }}><Trash2 size={15} aria-hidden="true" /> Remove image</button>}
        </div>
      </div>
      <FieldError id="content-error" message={error} />
      {ocrText && (
        <section className="analyzer-ocr" aria-labelledby="ocr-heading">
          <h3 id="ocr-heading">Text extracted from the image</h3>
          <p>{ocrText}</p>
        </section>
      )}
    </div>
  )
}
