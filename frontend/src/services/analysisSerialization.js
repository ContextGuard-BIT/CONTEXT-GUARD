import { resolveAnalyzerLimits } from '../constants/analyzer.js'
import { prepareAnalysisRequest } from '../schemas/analysisRequest.js'
import { ApiError } from './apiErrors.js'

export function serializeAnalysisRequest(request, { encoding, limits, mapFields } = {}) {
  const mode = request?.input_type
  const file = request?.file instanceof File ? request.file : null
  const sourceUrl = typeof request?.source_url === 'string' ? request.source_url : ''
  const draft = {
    text: typeof request?.content === 'string' ? request.content : '',
    file,
    fileReady: Boolean(file),
    sourcePassage: request?.source_passage ?? '',
    sourceMode: (sourceUrl.trim() || request?.source_passage) ? 'provided' : 'automatic',
    sourceUrl,
  }
  draft.headline = draft.text
  draft.url = draft.text
  const payload = prepareAnalysisRequest(mode, draft, resolveAnalyzerLimits(limits))
  if (!payload) throw new ApiError('invalid_input')

  const fields = mapFields ? mapFields(payload) : payload
  const format = encoding ?? (mode === 'image' ? 'multipart' : 'json')
  if (format === 'json' && mode !== 'image') return fields
  if (format !== 'multipart') throw new ApiError('not_configured')
  const body = new FormData()
  for (const [field, value] of Object.entries(fields)) body.append(field, value)
  return body
}
