import { getFactorySlotPrompt } from '../options/factory-prompt-defaults.js'

export function resolveSummaryPromptContext({ userConfig = {}, siteKind = '' } = {}) {
  const language = (userConfig == null ? void 0 : userConfig.language) || 'auto'
  const normalizedSiteKind = String(siteKind || '').toLowerCase()
  const isYouTube = normalizedSiteKind === 'youtube'
    || normalizedSiteKind === 'youtube.com'
    || normalizedSiteKind === 'www.youtube.com'

  if (!isYouTube) {
    const promptText = (userConfig == null ? void 0 : userConfig.prompt) || ''
    const promptSignature = [language, `${promptText.length}:${promptText.slice(0, 64)}`].join('__')

    return {
      language,
      promptProfile: '',
      promptText,
      promptSignature,
    }
  }

  const promptProfile = (userConfig == null ? void 0 : userConfig.youtubePromptActiveSlot) || 'custom1'
  const profilePrompt = (((userConfig == null ? void 0 : userConfig.youtubePromptProfiles) || {})[promptProfile] || {}).prompt || ''
  const factoryPrompt = (promptProfile === 'custom1' || promptProfile === 'custom2')
    ? getFactorySlotPrompt(promptProfile)
    : ''
  const promptText = profilePrompt || ((userConfig == null ? void 0 : userConfig.prompt) || '') || factoryPrompt
  const promptSignature = [language, promptProfile, `${promptText.length}:${promptText.slice(0, 64)}`].join('__')

  return {
    language,
    promptProfile,
    promptText,
    promptSignature,
  }
}

export function resolveSummaryPromptSignature(promptContext = {}) {
  return (promptContext == null ? void 0 : promptContext.promptSignature) || ''
}

export function resolveSummaryPromptHash({ cache, promptContext } = {}) {
  if (!cache || typeof cache.hashPrompt !== 'function') return ''
  return cache.hashPrompt(
    '',
    ((promptContext == null ? void 0 : promptContext.promptText) || ((promptContext == null ? void 0 : promptContext.promptProfile) || '')),
  )
}

export function resolveYouTubeSummaryCategory({ summaryContent = {} } = {}) {
  const direct =
    summaryContent &&
    summaryContent.other &&
    typeof summaryContent.other.category === 'string'
      ? summaryContent.other.category
      : ''

  if (direct) return direct

  const nested =
    summaryContent &&
    summaryContent.pageComment &&
    summaryContent.pageComment.other &&
    typeof summaryContent.pageComment.other.category === 'string'
      ? summaryContent.pageComment.other.category
      : ''

  return nested || ''
}

export function buildSummaryCacheKey({
  runtimeBridge,
  promptSignature = '',
  mode = '',
  model = '',
  pathname = '',
} = {}) {
  const runtime = runtimeBridge && typeof runtimeBridge.buildSummaryRuntime === 'function'
    ? runtimeBridge.buildSummaryRuntime()
    : {}

  return `glarity_sum_${[
    runtime.videoId || pathname || '',
    mode || '',
    model || '',
    promptSignature || '',
  ].join('__')}`
}

export default {
  resolveSummaryPromptContext,
  resolveSummaryPromptSignature,
  resolveSummaryPromptHash,
  resolveYouTubeSummaryCategory,
  buildSummaryCacheKey,
}
