import { isPendingAnalysis, canResumeAnalysis, waitForAnalysis } from './analysisPolling.js'
import { normalizeApiError } from './apiErrors.js'
import { runAbortable } from './requestCancellation.js'

const ambiguousSubmissionCodes = new Set(['invalid_json', 'invalid_response', 'server_error'])

export function createAnalysisWorkflow(service, onChange, pollingOptions) {
  let active

  function dispose() {
    const previous = active
    active = undefined
    previous?.controller.abort()
  }

  function clear() {
    dispose()
    onChange({ status: 'idle' })
  }

  function stopWaiting() {
    if (!active) return
    const { id, startingWithPost } = active
    dispose()
    onChange({ status: 'interrupted', id, errorCode: 'request_cancelled', recoverable: Boolean(id), acceptanceUnknown: startingWithPost && !id })
  }

  async function start(initial, operation) {
    if (active) return undefined
    const current = { controller: new AbortController(), id: initial.id, startingWithPost: initial.status === 'submitting' }
    active = current
    const { signal } = current.controller
    const publish = (state) => {
      if (active !== current || signal.aborted) return undefined
      if (state.id) current.id = state.id
      onChange(state)
      return state
    }
    publish(initial)

    try {
      const firstState = await runAbortable(() => operation(signal, publish), signal)
      if (active !== current || signal.aborted) return undefined
      if (!isPendingAnalysis(firstState) && !firstState.resultPending) return publish(firstState)
      publish(firstState.resultPending ? { status: 'loading', id: firstState.id } : firstState)
      const terminal = firstState.resultPending
        ? await runAbortable(() => service.getResult(firstState.id, { signal }), signal)
        : await waitForAnalysis(service, firstState.id, { ...pollingOptions, signal, onUpdate: publish })
      return publish(terminal)
    } catch (error) {
      const { code, publicReason } = normalizeApiError(error)
      return publish({
        status: code === 'not_configured' ? 'unavailable' : 'failed',
        id: current.id,
        errorCode: code,
        ...(publicReason ? { publicReason } : {}),
        recoverable: Boolean(current.id && canResumeAnalysis(code)),
        acceptanceUnknown: !publicReason && !current.id && current.startingWithPost && (canResumeAnalysis(code) || ambiguousSubmissionCodes.has(code)),
      })
    } finally {
      if (active === current) active = undefined
    }
  }

  function submit(request) {
    if (!request || active) return undefined
    return start({ status: 'submitting' }, (signal) => service.submit(request, { signal }))
  }

  function resume(id) {
    if (!id) return undefined
    // A resumed job only performs reads. It starts immediately and shares the polling deadline.
    return start({ status: 'loading', id }, (signal, onUpdate) => waitForAnalysis(service, id, {
      ...pollingOptions, signal, immediate: true, onUpdate,
    }))
  }

  return { submit, resume, clear, stopWaiting, dispose }
}
