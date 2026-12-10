import { adaptFastApiResult } from '../schemas/fastApiResult.js'

export const proposedAnalysisEndpoints = Object.freeze({
  health: '/health',
  capabilities: '/capabilities',
  submit: '/analyses',
  status: '/analyses/{id}',
  cancel: '/analyses/{id}/cancel',
  history: '/analyses',
  delete: '/analyses/{id}',
})

// Reviewed against member3-backend f5ad694. Analysis completes in the POST.
export const confirmedAnalysisContract = {
  endpoints: { health: '/health', submit: '/api/analyze/text', submitUrl: '/api/analyze/url', submitImage: '/api/analyze/image' },
  submitOperations: { url: 'submitUrl', image: 'submitImage' },
  limits: { text: 4000, headline: 4000, imageBytes: 5 * 1024 * 1024 },
  requestTimeoutMs: 150000,
  mapFields({ input_type, content, file, ...source }) {
    if (input_type === 'image') return { image: file, ...source }
    if (input_type === 'url') return { url: content, ...source }
    return { claim: content, ...source }
  },
  adaptResponse(payload, operation, request) {
    return operation === 'submit' ? adaptFastApiResult(payload, request) : payload
  },
}
