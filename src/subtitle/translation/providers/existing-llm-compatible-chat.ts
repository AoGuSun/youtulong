import { buildSubtitleLlmPrompt, parseNumberedTranslationOutput } from '../llm-prompt.ts'

export const COMPATIBLE_EXISTING_LLM_PROVIDER_URLS = Object.freeze({
  deepseek: 'https://api.deepseek.com/chat/completions',
  moonshot: 'https://api.moonshot.cn/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  minimax: 'https://api.minimax.chat/v1/chat/completions',
})

const DEEPSEEK_DEFAULT_MODEL = 'deepseek-flash'
const DEEPSEEK_THINKING_MODELS = new Set([
  'deepseek-v4-flash_thinking',
  'deepseek-reasoner',
  'deepseek-flash_thinking',
])

const DEFAULT_EXISTING_LLM_MODELS = {
  deepseek: DEEPSEEK_DEFAULT_MODEL,
  qwen: 'qwen-flash',
  moonshot: 'moonshot-v1-8k',
  minimax: 'MiniMax-M2.5',
}

function readString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback
}

export function resolveExistingLlmCompatibleChatUrl(provider = '') {
  return COMPATIBLE_EXISTING_LLM_PROVIDER_URLS[readString(provider)] || ''
}

export function resolveExistingLlmCompatibleChatModel(provider = '', model = '') {
  const cleanProvider = readString(provider)
  const cleanModel = readString(model)
  if (cleanProvider === 'deepseek') {
    return DEEPSEEK_DEFAULT_MODEL
  }
  return cleanModel || DEFAULT_EXISTING_LLM_MODELS[cleanProvider] || ''
}

function resolveDeepSeekThinkingConfig(model = '') {
  const cleanModel = readString(model)
  return {
    type: DEEPSEEK_THINKING_MODELS.has(cleanModel) ? 'enabled' : 'disabled',
  }
}

export function buildExistingLlmCompatibleChatRequest({
  provider = '',
  apiKey = '',
  model = '',
  apiUrl = '',
  sourceLang = 'auto',
  targetLang = 'zh-CN',
  segments = [],
} = {}) {
  const cleanProvider = readString(provider)
  const url = readString(apiUrl) || resolveExistingLlmCompatibleChatUrl(cleanProvider)
  if (!url) throw new Error('existing_llm_provider_not_supported')

  const cleanApiKey = readString(apiKey)
  if (!cleanApiKey) throw new Error('missing_existing_llm_api_key')

  const requestModel = cleanProvider === 'custom'
    ? readString(model)
    : resolveExistingLlmCompatibleChatModel(cleanProvider, model)
  if (!requestModel) throw new Error('missing_existing_llm_model')

  const prompt = buildSubtitleLlmPrompt({ segments, sourceLang, targetLang })

  return {
    url,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cleanApiKey}`,
    },
    body: JSON.stringify({
      model: requestModel,
      stream: false,
      temperature: 0.2,
      ...(cleanProvider === 'deepseek'
        ? { thinking: resolveDeepSeekThinkingConfig(model) }
        : {}),
      messages: [{ role: 'user', content: prompt }],
    }),
  }
}

export function parseExistingLlmTranslationResponse(response, expectedCount = 0) {
  const content = typeof response === 'string'
    ? response
    : response && response.choices && response.choices[0] && (
      response.choices[0].message && response.choices[0].message.content
      || response.choices[0].text
    )

  return parseNumberedTranslationOutput(content || '', expectedCount)
}

export async function requestExistingLlmCompatibleTranslation({
  fetchImpl = fetch,
  ...requestInput
} = {}) {
  const segments = Array.isArray(requestInput.segments) ? requestInput.segments : []
  const request = buildExistingLlmCompatibleChatRequest(requestInput)
  const response = await fetchImpl(request.url, {
    method: request.method,
    headers: request.headers,
    body: request.body,
  })
  if (!response.ok) throw new Error('existing_llm_translate_failed_' + response.status)
  const translations = parseExistingLlmTranslationResponse(await response.json(), segments.length)

  return {
    ok: true,
    mode: 'existingLlm',
    provider: requestInput.provider,
    model: requestInput.model,
    route: 'existingLlmCompatibleChat',
    translations: translations.map((text, index) => ({ text, index })),
  }
}
