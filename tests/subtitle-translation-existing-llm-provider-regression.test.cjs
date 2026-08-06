const assert = require('node:assert/strict')
const { test } = require('node:test')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const repoRoot = path.join(__dirname, '..')

async function importModule(relativePath) {
  return import(pathToFileURL(path.join(repoRoot, relativePath)).href)
}

test('existing LLM provider list only exposes configured compatible-chat providers', async () => {
  const providers = await importModule('src/subtitle/translation/available-llm-providers.ts')

  const available = providers.buildAvailableExistingLlmProviders({
    provider: 'deepseek',
    provider2: 'openai',
    provider3: 'qwen',
    configs: {
      deepseek: { apiKey: ' deepseek-key ', model: 'deepseek-chat' },
      openai: { apiKey: 'openai-key', model: 'gpt-4o-mini' },
      qwen: { apiKey: '', model: 'qwen-flash' },
      moonshot: { apiKey: ' moonshot-key ', model: 'moonshot-v1-8k' },
      minimax: { apiKey: '   ', model: 'MiniMax-M2.5' },
    },
  })

  assert.deepEqual(
    available.map(item => ({
      provider: item.provider,
      model: item.model,
      label: item.label,
    })),
    [
      { provider: 'deepseek', model: 'deepseek-chat', label: 'DeepSeek / deepseek-chat' },
      { provider: 'moonshot', model: 'moonshot-v1-8k', label: 'Moonshot / moonshot-v1-8k' },
    ],
  )

  assert.deepEqual(
    providers.resolveExistingLlmProviderSelection({
      selectedProvider: 'current',
      providerState: {
        provider: 'deepseek',
        configs: {
          deepseek: { apiKey: 'deepseek-key', model: 'deepseek-chat' },
          qwen: { apiKey: 'qwen-key', model: 'qwen-flash' },
        },
      },
    }),
    { provider: 'deepseek', model: 'deepseek-chat' },
  )

  assert.equal(
    providers.resolveExistingLlmProviderSelection({
      selectedProvider: 'openai',
      providerState: {
        configs: {
          openai: { apiKey: 'openai-key', model: 'gpt-4o-mini' },
        },
      },
    }),
    null,
  )
})

test('compatible-chat existing LLM adapter builds request and validates numbered output', async () => {
  const adapter = await importModule('src/subtitle/translation/providers/existing-llm-compatible-chat.ts')

  const request = adapter.buildExistingLlmCompatibleChatRequest({
    provider: 'deepseek',
    apiKey: ' test-key ',
    model: 'deepseek-chat',
    sourceLang: 'en',
    targetLang: 'zh-CN',
    segments: [
      { index: 0, text: 'Hello world.' },
      { index: 1, text: 'Keep the timestamp aligned.' },
    ],
  })

  assert.equal(request.url, 'https://api.deepseek.com/chat/completions')
  assert.equal(request.method, 'POST')
  assert.equal(request.headers.Authorization, 'Bearer test-key')

  const body = JSON.parse(request.body)
  assert.equal(body.model, 'deepseek-v4-flash')
  assert.deepEqual(body.thinking, { type: 'disabled' })
  assert.equal(body.stream, false)
  assert.match(body.messages[0].content, /1\. Hello world\./)
  assert.match(body.messages[0].content, /2\. Keep the timestamp aligned\./)
  assert.match(body.messages[0].content, /只返回编号翻译/)

  assert.deepEqual(
    adapter.parseExistingLlmTranslationResponse({
      choices: [
        {
          message: {
            content: '1. 你好世界。\n2. 保持时间戳对齐。',
          },
        },
      ],
    }, 2),
    ['你好世界。', '保持时间戳对齐。'],
  )

  assert.throws(
    () => adapter.parseExistingLlmTranslationResponse({
      choices: [{ message: { content: '1. 只有一行' } }],
    }, 2),
    /existing_llm_translation_count_mismatch/,
  )
})

test('compatible-chat existing LLM adapter maps DeepSeek thinking alias to official thinking payload', async () => {
  const adapter = await importModule('src/subtitle/translation/providers/existing-llm-compatible-chat.ts')

  const request = adapter.buildExistingLlmCompatibleChatRequest({
    provider: 'deepseek',
    apiKey: 'test-key',
    model: 'deepseek-v4-flash_thinking',
    sourceLang: 'en',
    targetLang: 'zh-CN',
    segments: [{ index: 0, text: 'Reason before translating.' }],
  })

  const body = JSON.parse(request.body)
  assert.equal(body.model, 'deepseek-v4-flash')
  assert.deepEqual(body.thinking, { type: 'enabled' })
})

test('compatible-chat existing LLM adapter falls back to default models for supported providers', async () => {
  const adapter = await importModule('src/subtitle/translation/providers/existing-llm-compatible-chat.ts')

  const request = adapter.buildExistingLlmCompatibleChatRequest({
    provider: 'qwen',
    apiKey: 'qwen-key',
    model: '',
    sourceLang: 'en',
    targetLang: 'zh-CN',
    segments: [{ index: 0, text: 'Default model should still translate.' }],
  })

  assert.equal(request.url, 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions')
  assert.equal(JSON.parse(request.body).model, 'qwen-flash')
})
