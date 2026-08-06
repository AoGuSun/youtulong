export function resolveSummarySessionState(state = {}) {
  const requestStatus = (state == null ? void 0 : state.requestStatus) || ''
  const hasError = !!(state != null && state.error)
  const hasLiveText = !!(state != null && state.hasLiveText)
  const hasCacheText = !!(state != null && state.hasCacheText)

  if (hasError || requestStatus === 'error' || requestStatus === 'failed') return 'failed'
  if (requestStatus === 'progress') return 'streaming'
  if (requestStatus === 'loading' || requestStatus === 'success') return 'requesting'
  if (requestStatus === 'done' && hasLiveText) return 'success_live'
  if (requestStatus === 'done' && hasCacheText) return 'success_cache'
  if (requestStatus === 'done') return 'done'
  return requestStatus || 'idle'
}

export function createSummarySessionAdapter(options = {}) {
  const providerName = (options == null ? void 0 : options.providerName) || ''
  const siteKind = (options == null ? void 0 : options.siteKind) || ''
  const resolvePromptContext = (options == null ? void 0 : options.resolvePromptContext) || (() => ({}))
  const getRequestStatus = (options == null ? void 0 : options.getRequestStatus) || (() => '')
  const getAnswerText = (options == null ? void 0 : options.getAnswerText) || (() => '')
  const getSummarySource = (options == null ? void 0 : options.getSummarySource) || (() => '')
  const isRegenerating = (options == null ? void 0 : options.isRegenerating) || (() => false)
  const runtime = (options == null ? void 0 : options.runtime) || (typeof window !== 'undefined' ? window.GlarityCache : undefined)

  return {
    resolveVisibleState(nextState) {
      const state = nextState || {}
      const requestStatus = state.requestStatus !== void 0 ? state.requestStatus : getRequestStatus()
      const hasLiveText = state.hasLiveText !== void 0
        ? !!state.hasLiveText
        : !!String(getAnswerText() || '').trim()
      const hasCacheText = state.hasCacheText !== void 0
        ? !!state.hasCacheText
        : getSummarySource() === 'cache'

      return resolveSummarySessionState({
        requestStatus,
        hasLiveText,
        hasCacheText,
        error: state.error,
      })
    },

    async trySharedCacheFallback() {
      if (isRegenerating()) return ''

      const normalizedSiteKind = String(siteKind || '').toLowerCase()
      const isYouTube = normalizedSiteKind === 'youtube'
        || normalizedSiteKind === 'youtube.com'
        || normalizedSiteKind === 'www.youtube.com'
      if (!isYouTube) return ''

      const cache = runtime
      if (!cache || typeof cache.getCache !== 'function') return ''

      const promptContext = resolvePromptContext() || {}
      const promptHash = typeof cache.hashPrompt === 'function'
        ? cache.hashPrompt(
          '',
          (promptContext == null ? void 0 : promptContext.promptText) || ((promptContext == null ? void 0 : promptContext.promptProfile) || ''),
        )
        : ''
      const href = (typeof globalThis !== 'undefined' && globalThis.location && globalThis.location.href) || 'about:blank'
      const cached = await cache.getCache(href, providerName, 'youtube_summary')
      const summary = String((cached == null ? void 0 : cached.summary) ?? '').trim()
      const cachedPromptHash = String((cached == null ? void 0 : cached.prompt_hash) ?? '')

      if (!summary) return ''
      if (promptHash && cachedPromptHash && cachedPromptHash !== promptHash) return ''
      return summary
    },
  }
}

export function resolveQaSessionState(state = {}) {
  const requestStatus = (state == null ? void 0 : state.requestStatus) || ''
  const hasAnswer = !!(state != null && state.hasAnswer)
  const hasError = !!(state != null && state.error)

  if (hasError || requestStatus === 'error' || requestStatus === 'failed') return 'failed'
  if (requestStatus === 'progress') return 'streaming'
  if (requestStatus === 'loading') return 'requesting'
  if ((requestStatus === 'done' || requestStatus === 'success') && hasAnswer) return 'success'
  if (requestStatus === 'success') return 'streaming'
  return requestStatus || 'idle'
}

function normalizeQaCacheLanguage(language = '') {
  const value = String(language || '').trim()
  if (value === 'zh-CN') return 'zh-Hans'
  if (value === 'zh-TW' || value === 'zh-HK') return 'zh-Hant'
  return value
}

function isQaCacheLanguageCompatible(cached, summaryType, targetLanguage) {
  const normalizedTargetLanguage = normalizeQaCacheLanguage(targetLanguage)
  if (summaryType !== 'faq_summary') return true
  if (!normalizedTargetLanguage) return true
  return normalizeQaCacheLanguage(cached == null ? '' : cached.language) === normalizedTargetLanguage
}

export function createQaSessionAdapter(options = {}) {
  const providerName = (options == null ? void 0 : options.providerName) || ''
  const siteKind = (options == null ? void 0 : options.siteKind) || ''
  const resolvePromptContext = (options == null ? void 0 : options.resolvePromptContext) || (() => ({}))
  const summaryType = (options == null ? void 0 : options.summaryType) || 'qa_summary'
  const getRequestStatus = (options == null ? void 0 : options.getRequestStatus) || (() => '')
  const getAnswerText = (options == null ? void 0 : options.getAnswerText) || (() => '')
  const getError = (options == null ? void 0 : options.getError) || (() => '')
  const runtime = (options == null ? void 0 : options.runtime) || (typeof window !== 'undefined' ? window.GlarityCache : undefined)

  const resolveVisibleState = (nextState) => {
    const state = nextState || {}
    const requestStatus = state.requestStatus !== void 0 ? state.requestStatus : getRequestStatus()
    const hasAnswer = state.hasAnswer !== void 0
      ? !!state.hasAnswer
      : !!String(getAnswerText() || '').trim()
    const error = state.error !== void 0 ? state.error : getError()

    return resolveQaSessionState({
      requestStatus,
      hasAnswer,
      error,
    })
  }

  return {
    resolveVisibleState,
    isInputDisabled(nextState) {
      const visibleState = typeof nextState === 'string' ? nextState : resolveVisibleState(nextState)
      return visibleState === 'requesting' || visibleState === 'streaming'
    },
    async trySharedCacheFallback() {
      const normalizedSiteKind = String(siteKind || '').toLowerCase()
      const isYouTube = normalizedSiteKind === 'youtube'
        || normalizedSiteKind === 'youtube.com'
        || normalizedSiteKind === 'www.youtube.com'
      if (!isYouTube) return ''

      const cache = runtime
      if (!cache || (typeof cache.getCacheByPriority !== 'function' && typeof cache.getCache !== 'function')) return ''

      const promptContext = resolvePromptContext() || {}
      const targetLanguage = (promptContext == null ? void 0 : promptContext.language) || ''
      const promptHash = typeof cache.hashPrompt === 'function'
        ? cache.hashPrompt(
          '',
          (promptContext == null ? void 0 : promptContext.promptSignature)
            || ((promptContext == null ? void 0 : promptContext.promptText)
            || ((promptContext == null ? void 0 : promptContext.promptProfile) || '')),
        )
        : ''
      const href = (typeof globalThis !== 'undefined' && globalThis.location && globalThis.location.href) || 'about:blank'
      const cached = typeof cache.getCacheByPriority === 'function'
        ? await cache.getCacheByPriority(href, promptHash, summaryType, targetLanguage)
        : await cache.getCache(href, providerName, summaryType)
      const summary = String((cached == null ? void 0 : cached.summary) ?? '').trim()
      const cachedPromptHash = String((cached == null ? void 0 : cached.prompt_hash) ?? '')

      if (!summary) return ''
      if (!isQaCacheLanguageCompatible(cached, summaryType, targetLanguage)) return ''
      if (promptHash && cachedPromptHash && cachedPromptHash !== promptHash) return ''
      return summary
    },
  }
}

export default {
  createQaSessionAdapter,
  createSummarySessionAdapter,
  resolveQaSessionState,
  resolveSummarySessionState,
}
