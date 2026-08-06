import {
  resolveSummaryCacheProbeProvider,
  resolveSummaryCacheProbeState,
} from './cache-state.js'
import {
  createCompatibleChatStreamProvider,
  isContentRiskProviderError,
  resolveCompatibleChatProviderApiUrl,
  resolveContentRiskFallbackProviderName,
} from './provider-fallback.js'
import { createLegacyProviderBootstrapAdapter } from './provider-bootstrap.js'
import {
  createNamedSummaryPortBridge,
  resolveFinalSummaryText,
  resolveSummaryCacheEligibility,
  resolveSummaryCacheType,
} from './request-route.js'

function appendMetaLine(lines, label, value, suffix = '') {
  if (!value) return
  lines.push(`${label}: ${value}${suffix}`)
}

function buildVideoTranscript(other = {}, transcript = '') {
  const lines = []
  appendMetaLine(lines, 'Duration', other.duration, ' (m:ss)')
  appendMetaLine(lines, 'Category', other.category)
  appendMetaLine(lines, 'Keywords', other.keywords)
  appendMetaLine(lines, 'Upload', other.uploadDate)
  appendMetaLine(lines, 'Channel', other.ownerChannelName)
  appendMetaLine(lines, 'Description', other.description)
  lines.push(transcript || '')
  return lines.join('\n')
}

function normalizeVideoTitle(title = '') {
  return String(title || '').replace(/ - YouTube$/i, '')
}

function resolveVideoPromptText({
  requestData = {},
  config = {},
  model = '',
  claudePrompt = '',
  defaultPrompt = '',
}) {
  return requestData.prompt || config.prompt || (String(model).includes('claude') ? claudePrompt : defaultPrompt)
}

export function buildVideoPromptPayload({
  requestData = {},
  config = {},
  model = '',
  other = {},
  transcript = '',
  language = '',
  claudePrompt = '',
  defaultPrompt = '',
  buildPrompt,
}) {
  if (typeof buildPrompt !== 'function') {
    throw new TypeError('buildPrompt must be a function')
  }

  return {
    promptText: buildPrompt({
      title: normalizeVideoTitle(requestData.title),
      prompt: resolveVideoPromptText({
        requestData,
        config,
        model,
        claudePrompt,
        defaultPrompt,
      }),
      transcript: buildVideoTranscript(other, transcript),
      language,
    }),
    channelName: `summary_${requestData.siteName}`,
  }
}

const backgroundRuntime = {
  buildVideoPromptPayload,
  createNamedSummaryPortBridge,
  createCompatibleChatStreamProvider,
  isContentRiskProviderError,
  createLegacyProviderBootstrapAdapter,
  resolveFinalSummaryText,
  resolveCompatibleChatProviderApiUrl,
  resolveContentRiskFallbackProviderName,
  resolveSummaryCacheEligibility,
  resolveSummaryCacheType,
  resolveSummaryCacheProbeProvider,
  resolveSummaryCacheProbeState,
}

export {
  createNamedSummaryPortBridge,
  createCompatibleChatStreamProvider,
  isContentRiskProviderError,
  createLegacyProviderBootstrapAdapter,
  resolveFinalSummaryText,
  resolveCompatibleChatProviderApiUrl,
  resolveContentRiskFallbackProviderName,
  resolveSummaryCacheEligibility,
  resolveSummaryCacheType,
  resolveSummaryCacheProbeProvider,
  resolveSummaryCacheProbeState,
}

if (typeof globalThis !== 'undefined') {
  globalThis.GlarityBackgroundRuntime = backgroundRuntime
}

export default backgroundRuntime
