import { useEffect, useMemo, useState } from 'react'
import { createAnalysisWorkflow } from '../services/analysisWorkflow.js'
import { configuredAnalysis, configuredPolling } from '../services/configuredAnalysis.js'

export function useAnalysis(service = configuredAnalysis, polling = configuredPolling) {
  const [submission, setSubmission] = useState({ status: 'idle' })
  const workflow = useMemo(() => createAnalysisWorkflow(service, setSubmission, polling), [service, polling])
  useEffect(() => workflow.dispose, [workflow])

  return { submission, ...workflow }
}
