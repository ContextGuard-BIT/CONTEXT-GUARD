import { useEffect, useRef, useState } from 'react'
import { configuredAnalysis } from '../../services/configuredAnalysis.js'

const messages = {
  not_configured: 'Backend integration is not configured.',
  checking: 'Checking the analysis service…',
  available: 'The analysis service responded to the connection check.',
  unavailable: 'The analysis service is currently unavailable.',
  analysis_unavailable: 'The service responded, but analysis is unavailable.',
  invalid_response: 'The connection check returned an unsupported response.',
}

export function AnalysisConnectivity({ service = configuredAnalysis, disabled }) {
  const [status, setStatus] = useState(null)
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  if (!service.canCheckConnectivity) return null

  async function checkConnection() {
    if (request.current) return
    const current = new AbortController()
    request.current = current
    try {
      await service.checkConnectivity({ signal: current.signal, onChange: (state) => setStatus(state.status) })
    } catch {
      if (!current.signal.aborted) setStatus('unavailable')
    } finally {
      if (request.current === current) request.current = null
    }
  }

  return (
    <div className="analyzer-action-list">
      <button className="analyzer-small-button" type="button" disabled={disabled || status === 'checking'} onClick={checkConnection}>Check connection</button>
      <span className="analyzer-hint" role="status">{status ? messages[status] : ''}</span>
    </div>
  )
}
