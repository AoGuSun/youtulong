const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini'
const DEFAULT_CLAUDE_WEB_MODEL = 'claude-3-sonnet'
const DEEPSEEK_DEFAULT_MODEL = 'deepseek-v4-flash'
const DEEPSEEK_LEGACY_CHAT_MODEL = 'deepseek-chat'

export const COMPATIBLE_PROVIDER_DEFAULT_API_URLS = Object.freeze({
  deepseek: 'https://api.deepseek.com/chat/completions',
  moonshot: 'https://api.moonshot.cn/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  minimax: 'https://api.minimax.chat/v1/chat/completions',
})

export const CUSTOM_MODEL_PROVIDER_NAMES = Object.freeze([
  'deepseek',
  'qwen',
  'moonshot',
  'minimax',
  'openai',
  'google',
])

export const DEFAULT_PROVIDER_CONFIG_STATE = {
  provider: 'glarity',
  provider2: 'deepseek',
  provider3: '',
  configs: {
    glarity: { model: DEFAULT_OPENAI_MODEL },
    chatgpt: { model: 'gpt-4o-mini', name: 'ChatGPT', url: 'https://chatgpt.com' },
    openai: {
      model: DEFAULT_OPENAI_MODEL,
      isFullSummary: false,
      maxTokens: 0,
      customModel: '',
      customMaxTokens: 0,
      apiKey: '',
    },
    azure: { model: DEFAULT_OPENAI_MODEL },
    google: { model: 'gemini-2.5-flash-lite', apiKey: '' },
    claudeWeb: { model: DEFAULT_CLAUDE_WEB_MODEL, name: 'Claude.ai', url: 'https://claude.ai' },
    deepseek: { model: DEEPSEEK_DEFAULT_MODEL, apiKey: '' },
    moonshot: { model: 'moonshot-v1-8k', apiKey: '' },
    qwen: { model: 'qwen-flash', apiKey: '' },
    minimax: { model: 'MiniMax-M2.5', apiKey: '' },
    custom: { model: '', apiKey: '', apiUrl: '' },
  },
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function cloneValue(value) {
  if (Array.isArray(value)) return value.map(cloneValue)
  if (!isPlainObject(value)) return value
  return Object.fromEntries(Object.entries(value).map(([key, nextValue]) => [key, cloneValue(nextValue)]))
}

function readString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

function joinProviderUrl(host = '', path = '') {
  const cleanHost = readString(host).replace(/\/+$/, '')
  const cleanPath = readString(path)
  if (!cleanHost) return ''
  if (!cleanPath) return cleanHost
  return `${cleanHost}${cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`}`
}

export function resolveProviderRequestUrl(providerName = '', config = {}) {
  const apiUrl = readString(config && config.apiUrl)
  if (apiUrl) return apiUrl
  const joined = joinProviderUrl(config && config.apiHost, config && config.apiPath)
  if (joined) return joined
  return COMPATIBLE_PROVIDER_DEFAULT_API_URLS[readString(providerName)] || ''
}

export function buildProviderRequestUrlPatch(apiUrl = '') {
  const cleanUrl = readString(apiUrl)
  if (!cleanUrl) return { apiUrl: '', apiHost: '', apiPath: '' }
  const parsed = new URL(cleanUrl)
  return {
    apiUrl: cleanUrl,
    apiHost: parsed.origin,
    apiPath: `${parsed.pathname || ''}${parsed.search || ''}`,
  }
}

function mergeConfigEntries(defaults, incoming) {
  if (!isPlainObject(incoming)) return cloneValue(defaults)
  return {
    ...cloneValue(defaults),
    ...cloneValue(incoming),
  }
}

function normalizeDeepSeekConfig(config) {
  if (!isPlainObject(config)) return config
  if (config.model !== DEEPSEEK_LEGACY_CHAT_MODEL) return config
  return {
    ...config,
    model: DEEPSEEK_DEFAULT_MODEL,
  }
}

export function mergeProviderConfigDefaults(
  incomingState = {},
  defaults = DEFAULT_PROVIDER_CONFIG_STATE,
) {
  const source = isPlainObject(incomingState) ? incomingState : {}
  const defaultState = cloneValue(defaults)
  const sourceConfigs = isPlainObject(source.configs) ? source.configs : {}
  const merged = {
    ...defaultState,
    ...cloneValue(source),
    configs: {
      ...defaultState.configs,
    },
  }

  for (const [providerName, defaultConfig] of Object.entries(defaultState.configs)) {
    merged.configs[providerName] = mergeConfigEntries(defaultConfig, sourceConfigs[providerName])
  }

  for (const [providerName, providerConfig] of Object.entries(sourceConfigs)) {
    if (!(providerName in merged.configs)) {
      merged.configs[providerName] = cloneValue(providerConfig)
    }
  }

  merged.configs.deepseek = normalizeDeepSeekConfig(merged.configs.deepseek)

  return merged
}

export async function normalizeProviderConfigState(
  incomingState = {},
  {
    defaults = DEFAULT_PROVIDER_CONFIG_STATE,
    hydrateOpenAiSummaryConfig = false,
    resolveOpenAiSummaryConfig = null,
  } = {},
) {
  const merged = mergeProviderConfigDefaults(incomingState, defaults)
  const source = isPlainObject(incomingState) ? incomingState : {}
  const sourceConfigs = isPlainObject(source.configs) ? source.configs : {}

  if (
    hydrateOpenAiSummaryConfig
    && sourceConfigs.openai
    && typeof resolveOpenAiSummaryConfig === 'function'
  ) {
    const resolved = await resolveOpenAiSummaryConfig({ configs: merged.configs })
    if (isPlainObject(resolved)) {
      if (resolved.model != null) merged.configs.openai.model = resolved.model
      if (resolved.maxTokens != null) merged.configs.openai.maxTokens = resolved.maxTokens
    }
  }

  return merged
}

export function buildProviderConfigPatch(
  incomingState = {},
  { defaults = DEFAULT_PROVIDER_CONFIG_STATE } = {},
) {
  return mergeProviderConfigDefaults(incomingState, defaults)
}
