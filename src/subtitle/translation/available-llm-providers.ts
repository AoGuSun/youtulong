export const EXISTING_LLM_COMPATIBLE_CHAT_PROVIDERS = [
  'deepseek',
  'qwen',
  'moonshot',
  'minimax',
  'custom',
]

export const EXISTING_LLM_PROVIDER_LABELS = {
  deepseek: 'DeepSeek',
  qwen: 'Qwen',
  moonshot: 'Moonshot',
  minimax: 'MiniMax',
  custom: 'Custom',
}

const DEFAULT_EXISTING_LLM_MODELS = {
  deepseek: 'deepseek-v4-flash',
  qwen: 'qwen-flash',
  moonshot: 'moonshot-v1-8k',
  minimax: 'MiniMax-M2.5',
  custom: '',
}

function readString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

function isSupportedProvider(provider = '') {
  return EXISTING_LLM_COMPATIBLE_CHAT_PROVIDERS.includes(provider)
}

function resolveProviderConfigs(providerState = {}) {
  const configs = providerState && providerState.configs
  return configs && typeof configs === 'object' && !Array.isArray(configs) ? configs : {}
}

function readProviderConfig(providerState = {}, provider = '') {
  const configs = resolveProviderConfigs(providerState)
  const config = configs[provider]
  return config && typeof config === 'object' && !Array.isArray(config) ? config : {}
}

function createProviderOption(providerState = {}, provider = '') {
  if (!isSupportedProvider(provider)) return null
  const config = readProviderConfig(providerState, provider)
  const apiKey = readString(config.apiKey)
  if (!apiKey) return null
  if (provider === 'custom' && !readString(config.apiUrl)) return null

  const model = readString(config.model, DEFAULT_EXISTING_LLM_MODELS[provider])
    || DEFAULT_EXISTING_LLM_MODELS[provider]
    || ''
  if (!model) return null
  const providerLabel = EXISTING_LLM_PROVIDER_LABELS[provider] || provider

  return {
    provider,
    model,
    label: `${providerLabel} / ${model}`,
  }
}

export function buildAvailableExistingLlmProviders(providerState = {}) {
  const preferred = [
    readString(providerState.provider),
    readString(providerState.provider2),
    readString(providerState.provider3),
  ].filter(Boolean)

  const ordered = []
  for (const provider of [...preferred, ...EXISTING_LLM_COMPATIBLE_CHAT_PROVIDERS]) {
    if (!isSupportedProvider(provider) || ordered.includes(provider)) continue
    ordered.push(provider)
  }

  return ordered
    .map(provider => createProviderOption(providerState, provider))
    .filter(Boolean)
}

export function parseExistingLlmProviderValue(value = '') {
  const [provider, model = ''] = readString(value).split('::')
  return { provider, model }
}

export function buildExistingLlmProviderValue({ provider = '', model = '' } = {}) {
  const cleanProvider = readString(provider)
  const cleanModel = readString(model)
  return cleanModel ? `${cleanProvider}::${cleanModel}` : cleanProvider
}

export function resolveExistingLlmProviderSelection({
  selectedProvider = 'current',
  providerState = {},
} = {}) {
  const available = buildAvailableExistingLlmProviders(providerState)
  if (!available.length) return null

  const parsed = parseExistingLlmProviderValue(selectedProvider)
  if (!parsed.provider || parsed.provider === 'current') {
    const first = available[0]
    return { provider: first.provider, model: first.model }
  }

  const matched = available.find(item => item.provider === parsed.provider)
  if (!matched) return null

  return {
    provider: matched.provider,
    model: parsed.model || matched.model,
  }
}
