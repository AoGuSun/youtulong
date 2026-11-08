const COMPATIBLE_CHAT_PROVIDER_URLS = Object.freeze({
  deepseek: 'https://api.deepseek.com/chat/completions',
  moonshot: 'https://api.moonshot.cn/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  zhipu: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  minimax: 'https://api.minimax.chat/v1/chat/completions',
})

const DEEPSEEK_DEFAULT_MODEL = 'deepseek-flash'
const DEEPSEEK_FLASH_MODEL = 'deepseek-flash'
const DEEPSEEK_FLASH_THINKING_MODEL = 'deepseek-flash_thinking'
const DEEPSEEK_LEGACY_FLASH_MODEL = 'deepseek-v4-flash'
const DEEPSEEK_LEGACY_CHAT_MODEL = 'deepseek-chat'
const DEEPSEEK_THINKING_MODELS = new Set([
  'deepseek-v4-flash_thinking',
  'deepseek-reasoner',
  DEEPSEEK_FLASH_THINKING_MODEL,
])

export function resolveContentRiskFallbackProviderName({
  provider = '',
  provider2 = '',
  provider3 = '',
} = {}) {
  return [provider2, provider3].find((name) => name && name !== provider) || ''
}

export function isContentRiskProviderError(error = '') {
  const text = String(error || '').toLowerCase()
  return (
    text.includes('content exists risk') ||
    text.includes('content_filter') ||
    text.includes('content filter') ||
    text.includes('content policy') ||
    text.includes('policy violation') ||
    text.includes('responsibleaipolicyviolation')
  )
}

export function resolveCompatibleChatProviderApiUrl(providerName = '') {
  return COMPATIBLE_CHAT_PROVIDER_URLS[String(providerName || '')] || ''
}

function readString(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function resolveDeepSeekRequestConfig(model = '') {
  const cleanModel = readString(model)
  if (cleanModel === DEEPSEEK_FLASH_MODEL) {
    return {
      model: DEEPSEEK_FLASH_MODEL,
      thinking: { type: 'disabled' },
    }
  }
  if (cleanModel === DEEPSEEK_FLASH_THINKING_MODEL) {
    return {
      model: DEEPSEEK_FLASH_MODEL,
      thinking: { type: 'enabled' },
    }
  }
  if (
    !cleanModel ||
    cleanModel === DEEPSEEK_LEGACY_CHAT_MODEL ||
    cleanModel === DEEPSEEK_LEGACY_FLASH_MODEL ||
    cleanModel === DEEPSEEK_DEFAULT_MODEL
  ) {
    return {
      model: DEEPSEEK_DEFAULT_MODEL,
      thinking: { type: 'disabled' },
    }
  }

  if (DEEPSEEK_THINKING_MODELS.has(cleanModel)) {
    return {
      model: DEEPSEEK_DEFAULT_MODEL,
      thinking: { type: 'enabled' },
    }
  }

  return {
    model: cleanModel,
    thinking: null,
  }
}

export function createCompatibleChatStreamProvider({
  providerName = '',
  apiKey = '',
  model = '',
  apiUrl = '',
  requestStream,
  defaultMaxTokens = 0,
} = {}) {
  const resolvedApiUrl = readString(apiUrl) || resolveCompatibleChatProviderApiUrl(providerName)

  if (!resolvedApiUrl || typeof requestStream !== 'function') {
    return null
  }

  if (!apiKey) {
    throw new Error(`${providerName} API Key is required`)
  }

  const deepSeekRequestConfig =
    providerName === 'deepseek' ? resolveDeepSeekRequestConfig(model) : null
  const requestModel = deepSeekRequestConfig ? deepSeekRequestConfig.model : model

  if (!requestModel) {
    throw new Error('model is required')
  }

  const customProvider = {
    tasks: {},
  }

  customProvider.generateAnswer = async function generateAnswer(request = {}) {
    const {
      taskId,
      prompt,
      maxResponseTokens,
      messages,
      onEvent,
      type,
    } = request
    let text = ''
    const abortController = new AbortController()

    customProvider.tasks[taskId] = { abortController }
    const deepSeekThinkingPatch = deepSeekRequestConfig && deepSeekRequestConfig.thinking
      ? { thinking: deepSeekRequestConfig.thinking }
      : {}

    try {
      await requestStream(resolvedApiUrl, {
        method: 'POST',
        signal: abortController.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(
          Object.assign(
            {
              model: requestModel,
              stream: true,
              max_tokens: maxResponseTokens || defaultMaxTokens,
              temperature: 0.5,
              messages: messages || [{ role: 'user', content: prompt }],
            },
            deepSeekThinkingPatch,
            providerName === 'zhipu' && model === 'glm-4.7-flashx'
              ? { thinking: { type: 'disabled' } }
              : {},
          ),
        ),
        onMessage(chunk, requestList) {
          if (chunk === '[DONE]' || chunk === '[END]') {
            onEvent({ type: 'done', requestList })
            return
          }

          try {
            const json = JSON.parse(chunk)
            const delta =
              (json.choices[0] &&
                json.choices[0].delta &&
                json.choices[0].delta.content) ||
              (json.choices[0] &&
                json.choices[0].message &&
                json.choices[0].message.content) ||
              ''

            if (!delta) return

            text += delta
            onEvent({
              type: 'answer',
              data: {
                text,
                messageId: json.id,
                conversationId: json.id,
              },
            })
          } catch {}
        },
        timeoutCallback(timeoutError) {
          abortController.abort()
          onEvent({
            type: 'answer',
            data: {
              error: timeoutError.message,
              text: null,
              err: timeoutError,
              requestList: timeoutError.requestList,
            },
          })
        },
      }, undefined, undefined, undefined, undefined, undefined, [], type)
    } catch (requestError) {
      if (!`${requestError}`.includes('aborted')) {
        onEvent({
          type: 'answer',
          data: {
            error: requestError.message,
            text: null,
            err: requestError,
            requestList: requestError.requestList,
          },
        })
      }
    }

    return {}
  }

  customProvider.cancelTask = async function cancelTask(taskId) {
    const task = customProvider.tasks[taskId]
    if (!task) return false
    task.abortController.abort()
    return true
  }

  return customProvider
}

export default {
  resolveContentRiskFallbackProviderName,
  isContentRiskProviderError,
  resolveCompatibleChatProviderApiUrl,
  createCompatibleChatStreamProvider,
}
