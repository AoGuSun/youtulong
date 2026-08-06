export const SUBTITLE_TRANSLATION_SETTINGS_KEY = 'glaritySubtitleTranslationSettings'
export const SUBTITLE_TRANSLATION_CACHE_KEY = 'glaritySubtitleTranslationCache'

export const SUBTITLE_TRANSLATION_LEGACY_KEYS = {
  enabled: 'glarityTranscriptTranslateEnabled',
  mode: 'glaritySubtitleTranslationMode',
  provider: 'glaritySubtitleTranslationProvider',
  freeProvider: 'glaritySubtitleTranslationFreeProvider',
  customProvider: 'glaritySubtitleTranslationCustomProvider',
  llmProvider: 'glaritySubtitleTranslationLlmProvider',
  llmModel: 'glaritySubtitleTranslationLlmModel',
  targetLang: 'glaritySubtitleTranslationTargetLang',
  sourceLang: 'glaritySubtitleTranslationSourceLang',
  googleApiKey: 'glaritySubtitleTranslationGoogleApiKey',
  azureApiKey: 'glaritySubtitleTranslationAzureApiKey',
  cacheEnabled: 'glaritySubtitleTranslationCacheEnabled',
}

export const SUBTITLE_TRANSLATION_MODES = ['free', 'customApi', 'existingLlm']
export const SUBTITLE_TRANSLATION_FREE_PROVIDERS = ['microsoft', 'google']
export const SUBTITLE_TRANSLATION_CUSTOM_PROVIDERS = ['googleCloud', 'azure']

export const DEFAULT_SUBTITLE_TRANSLATION_SETTINGS = {
  enabled: true,
  mode: 'free',
  freeProvider: 'google',
  customProvider: 'googleCloud',
  llmProvider: 'current',
  llmModel: '',
  targetLang: 'zh-CN',
  sourceLang: 'auto',
  googleApiKey: '',
  azureApiKey: '',
  cacheEnabled: true,
}

function readString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

function resolveMode(input = {}) {
  if (SUBTITLE_TRANSLATION_MODES.includes(input.mode)) {
    return input.mode
  }

  // First-round settings used provider=google plus googleApiKey. Treat that
  // shape as the new custom API mode so existing users do not lose config.
  if (input.provider === 'google' || readString(input.googleApiKey)) {
    return 'customApi'
  }

  if (input.provider === 'microsoft') {
    return 'free'
  }

  return DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.mode
}

export function normalizeSubtitleTranslationSettings(input = {}) {
  const mode = resolveMode(input)
  const legacyFreeProvider = mode === 'free' ? input.freeProvider || input.provider : input.freeProvider
  const legacyCustomProvider = mode === 'customApi'
    ? input.customProvider || (input.provider === 'google' ? 'googleCloud' : input.provider)
    : input.customProvider
  const freeProvider = oneOf(legacyFreeProvider, SUBTITLE_TRANSLATION_FREE_PROVIDERS, DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.freeProvider)
  const customProvider = oneOf(legacyCustomProvider, SUBTITLE_TRANSLATION_CUSTOM_PROVIDERS, DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.customProvider)
  const llmProvider = readString(input.llmProvider, DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.llmProvider) || DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.llmProvider
  const llmModel = readString(input.llmModel)
  const targetLang = readString(input.targetLang)
    ? readString(input.targetLang)
    : DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.targetLang
  const sourceLang = readString(input.sourceLang)
    ? readString(input.sourceLang)
    : DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.sourceLang

  return {
    enabled: typeof input.enabled === 'boolean'
      ? input.enabled
      : DEFAULT_SUBTITLE_TRANSLATION_SETTINGS.enabled,
    mode,
    freeProvider,
    customProvider,
    llmProvider,
    llmModel,
    targetLang,
    sourceLang,
    googleApiKey: readString(input.googleApiKey),
    azureApiKey: readString(input.azureApiKey),
    cacheEnabled: input.cacheEnabled !== false,
  }
}
