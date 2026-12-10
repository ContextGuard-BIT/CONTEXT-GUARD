import { resolveAnalyzerLimits } from '../constants/analyzer.js'
import { createApiClient } from './api.js'
import { integrationConfig } from './apiConfig.js'
import { confirmedAnalysisContract } from './apiContract.js'
import { createAnalysisService } from './analysisService.js'

const config = integrationConfig(import.meta.env, confirmedAnalysisContract)
const client = createApiClient({
  ...config,
  timeoutMs: confirmedAnalysisContract?.requestTimeoutMs,
  credentials: confirmedAnalysisContract?.credentials,
  getHeaders: confirmedAnalysisContract?.getHeaders,
})

export const configuredAnalysis = createAnalysisService({ client, contract: confirmedAnalysisContract })
export const configuredAnalysisLimits = resolveAnalyzerLimits(confirmedAnalysisContract?.limits)
export const configuredPolling = confirmedAnalysisContract?.polling
