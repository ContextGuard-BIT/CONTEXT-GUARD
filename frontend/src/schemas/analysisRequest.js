import { analyzerLimits, imageTypes } from '../constants/analyzer.js'

export function validateWebUrl(value, label) {
  const url = value.trim()
  if (!url) return `Enter ${label}.`
  if (!/^https?:\/\/[^/\\]/i.test(url) || /\s/.test(url) || !URL.canParse(url)) {
    return 'Enter a complete URL starting with https:// or http://.'
  }
  const parsed = new URL(url)
  if (parsed.username || parsed.password) return 'Enter a URL without embedded credentials.'
  return ''
}

function imageType(file) {
  const type = file.type.toLowerCase()
  if (type && type !== 'application/octet-stream') return type
  const name = file.name.toLowerCase()
  return Object.keys(imageTypes).find((candidate) => imageTypes[candidate].some((extension) => name.endsWith(extension)))
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Number((bytes / 1024).toFixed(1))} KB`
  return `${Number((bytes / (1024 * 1024)).toFixed(1))} MB`
}

export function validateImageFile(file, maxBytes = analyzerLimits.imageBytes) {
  if (!file) return 'Choose a screenshot or image.'
  if (!Object.hasOwn(imageTypes, imageType(file))) return 'Choose a PNG, JPEG, or WebP image.'
  if (!file.size) return 'This file is empty. Choose another image.'
  if (file.size > maxBytes) return `Choose an image no larger than ${formatFileSize(maxBytes)}.`
  return ''
}

export async function hasImageSignature(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  switch (imageType(file)) {
    case 'image/png':
      return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
    case 'image/jpeg':
      return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    case 'image/webp':
      return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8)) === 'WEBP'
    default:
      return false
  }
}

export function validateAnalysisDraft(mode, draft, limits = analyzerLimits) {
  let content
  switch (mode) {
    case 'text':
    case 'headline':
      if (!draft[mode].trim()) content = mode === 'text' ? 'Enter the claim or excerpt you want to analyze.' : 'Enter a news headline.'
      else if (draft[mode].length > limits[mode]) content = `Use ${limits[mode].toLocaleString()} characters or fewer.`
      break
    case 'url':
      content = validateWebUrl(draft.url, 'the content URL')
      break
    case 'image':
      content = validateImageFile(draft.file, limits.imageBytes)
      if (!content && !draft.fileReady) content = 'Wait for the image preview to load.'
      break
    default:
      content = 'Choose an input format.'
  }
  let source = ''
  if (draft.sourceMode === 'provided') {
    const passage = (draft.sourcePassage ?? '').trim()
    if (draft.sourceUrl.trim() || !passage) source = validateWebUrl(draft.sourceUrl, 'the original source URL or paste a source passage')
    if (Array.from(passage).length > 30000) source = 'Use 30,000 characters or fewer for the source passage.'
  }
  return { content: content || '', source }
}

export function prepareAnalysisRequest(mode, draft, limits = analyzerLimits) {
  const errors = validateAnalysisDraft(mode, draft, limits)
  if (errors.content || errors.source) return null

  const input = mode === 'image' ? { file: draft.file } : { content: draft[mode].trim() }
  const source = {}
  if (draft.sourceMode === 'provided') {
    if (draft.sourceUrl.trim()) source.source_url = draft.sourceUrl.trim()
    if (draft.sourcePassage?.trim()) source.source_passage = draft.sourcePassage.trim()
  }
  return { input_type: mode, ...input, ...source }
}
