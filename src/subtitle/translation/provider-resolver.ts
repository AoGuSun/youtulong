import { normalizeSubtitleTranslationSettings } from './settings.ts'
import { EXISTING_LLM_COMPATIBLE_CHAT_PROVIDERS } from './available-llm-providers.ts'

const ROUTES = {
  microsoftFree: {
    mode: 'free',
    provider: 'microsoft',
    route: 'microsoftFree',
    requiresApiKey: false,
    status: 'ready',
  },
  googleFree: {
    mode: 'free',
    provider: 'google',
    route: 'googleFree',
    requiresApiKey: false,
    status: 'ready',
  },
  googleCloud: {
    mode: 'customApi',
    provider: 'googleCloud',
    route: 'googleCloud',
    requiresApiKey: true,
    status: 'ready',
  },
  azure: {
    mode: 'customApi',
    provider: 'azure',
    route: 'azure',
    requiresApiKey: true,
    status: 'planned',
    disabledReason: 'azure_adapter_not_implemented',
  },
  existingLlm: {
    mode: 'existingLlm',
    provider: 'current',
    route: 'existingLlm',
    requiresApiKey: true,
    status: 'planned',
    disabledReason: 'existing_llm_adapter_not_implemented',
  },
}

function cloneRoute(route) {
  return { ...route }
}

export function resolveSubtitleTranslationProvider(input = {}) {
  const settings = normalizeSubtitleTranslationSettings(input)

  if (settings.mode === 'free') {
    return cloneRoute(settings.freeProvider === 'google' ? ROUTES.googleFree : ROUTES.microsoftFree)
  }

  if (settings.mode === 'customApi') {
    return cloneRoute(settings.customProvider === 'azure' ? ROUTES.azure : ROUTES.googleCloud)
  }

  if (EXISTING_LLM_COMPATIBLE_CHAT_PROVIDERS.includes(settings.llmProvider)) {
    return {
      mode: 'existingLlm',
      provider: settings.llmProvider,
      model: settings.llmModel,
      route: 'existingLlmCompatibleChat',
      requiresApiKey: true,
      status: 'ready',
    }
  }

  return {
    ...cloneRoute(ROUTES.existingLlm),
    provider: settings.llmProvider,
    model: settings.llmModel,
    disabledReason: settings.llmProvider === 'current'
      ? 'existing_llm_provider_not_configured'
      : 'existing_llm_provider_not_supported',
  }
}

export function assertSubtitleTranslationProviderReady(route) {
  if (!route || route.status !== 'ready') {
    const reason = route && route.disabledReason ? route.disabledReason : 'subtitle_translation_provider_not_ready'
    throw new Error(reason)
  }
  return route
}
