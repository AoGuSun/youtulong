const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'provider-config.js'),
).href

async function loadProviderConfigRuntime() {
  return import(moduleUrl)
}

test('source options provider/config helper normalizes provider state with defaults and preserves explicit overrides', async () => {
  const runtime = await loadProviderConfigRuntime()
  const state = await runtime.normalizeProviderConfigState({
    provider: 'openai',
    provider2: 'moonshot',
    configs: {
      openai: {
        apiKey: 'sk-test',
        model: 'gpt-4o',
      },
      moonshot: {
        apiKey: 'moonshot-key',
      },
    },
  })

  assert.equal(state.provider, 'openai')
  assert.equal(state.provider2, 'moonshot')
  assert.equal(state.provider3, '')
  assert.equal('provider2Model' in state, false)
  assert.equal('provider3Model' in state, false)
  assert.equal(state.configs.openai.apiKey, 'sk-test')
  assert.equal(state.configs.openai.model, 'gpt-4o')
  assert.equal(state.configs.chatgpt.url, 'https://chatgpt.com')
  assert.equal(state.configs.google.model, 'gemini-2.5-flash-lite')
  assert.equal(state.configs.moonshot.apiKey, 'moonshot-key')
})

test('source options provider/config helper only hydrates openai model/maxTokens through the provided resolver when requested', async () => {
  const runtime = await loadProviderConfigRuntime()
  const calls = []
  const baseInput = {
    configs: {
      openai: {
        model: 'customModel',
        customModel: 'gpt-4.1',
        maxTokens: 'customMaxTokens',
        customMaxTokens: 32768,
      },
    },
  }

  const hydrated = await runtime.normalizeProviderConfigState(baseInput, {
    hydrateOpenAiSummaryConfig: true,
    resolveOpenAiSummaryConfig: async ({ configs }) => {
      calls.push(configs.openai)
      return {
        model: 'gpt-4.1',
        maxTokens: 32768,
      }
    },
  })

  assert.equal(calls.length, 1)
  assert.equal(hydrated.configs.openai.model, 'gpt-4.1')
  assert.equal(hydrated.configs.openai.maxTokens, 32768)

  const notHydrated = await runtime.normalizeProviderConfigState(baseInput, {
    hydrateOpenAiSummaryConfig: false,
    resolveOpenAiSummaryConfig: async () => {
      throw new Error('should not hydrate when disabled')
    },
  })

  assert.equal(notHydrated.configs.openai.model, 'customModel')
  assert.equal(notHydrated.configs.openai.maxTokens, 'customMaxTokens')
})

test('source options provider/config helper builds a normalized save patch without mutating caller state', async () => {
  const runtime = await loadProviderConfigRuntime()
  const input = {
    provider: 'deepseek',
    provider2: 'openai',
    configs: {
      deepseek: {
        apiKey: 'deepseek-key',
      },
    },
  }

  const patch = runtime.buildProviderConfigPatch(input)

  assert.equal(patch.provider, 'deepseek')
  assert.equal(patch.provider2, 'openai')
  assert.equal(patch.provider3, '')
  assert.equal('provider2Model' in patch, false)
  assert.equal('provider3Model' in patch, false)
  assert.equal(patch.configs.deepseek.apiKey, 'deepseek-key')
  assert.equal(patch.configs.openai.model, 'gpt-4o-mini')
  assert.equal(input.configs.openai, undefined)
})

test('source options provider/config helper migrates legacy DeepSeek chat model to the official deepseek-flash name for settings UI', async () => {
  const runtime = await loadProviderConfigRuntime()
  const input = {
    configs: {
      deepseek: {
        apiKey: 'deepseek-key',
        model: 'deepseek-chat',
      },
    },
  }

  const normalized = await runtime.normalizeProviderConfigState(input)
  const patch = runtime.buildProviderConfigPatch(input)

  assert.equal(normalized.configs.deepseek.model, 'deepseek-flash')
  assert.equal(patch.configs.deepseek.model, 'deepseek-flash')
  assert.equal(input.configs.deepseek.model, 'deepseek-chat')
})

test('source options provider/config helper preserves custom model lists and custom api url', async () => {
  const runtime = await loadProviderConfigRuntime()
  const input = {
    configs: {
      deepseek: {
        apiKey: 'deepseek-key',
        model: 'deepseek-custom-test-model',
        apiUrl: 'https://api.deepseek.com/chat/completions',
        customModels: [
          { model: 'deepseek-custom-test-model', label: 'V5 Flash' },
        ],
      },
    },
  }

  const normalized = await runtime.normalizeProviderConfigState(input)
  const patch = runtime.buildProviderConfigPatch(input)

  assert.equal(normalized.configs.deepseek.model, 'deepseek-custom-test-model')
  assert.equal(normalized.configs.deepseek.apiUrl, 'https://api.deepseek.com/chat/completions')
  assert.deepEqual(normalized.configs.deepseek.customModels, [
    { model: 'deepseek-custom-test-model', label: 'V5 Flash' },
  ])
  assert.deepEqual(patch.configs.deepseek.customModels, [
    { model: 'deepseek-custom-test-model', label: 'V5 Flash' },
  ])
})

test('source options provider/config helper resolves and splits provider request urls', async () => {
  const runtime = await loadProviderConfigRuntime()

  assert.equal(
    runtime.resolveProviderRequestUrl('deepseek', {}),
    'https://api.deepseek.com/chat/completions',
  )
  assert.equal(
    runtime.resolveProviderRequestUrl('qwen', {
      apiHost: 'https://dashscope.aliyuncs.com',
      apiPath: '/compatible-mode/v1/chat/completions',
    }),
    'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  )
  assert.deepEqual(
    runtime.buildProviderRequestUrlPatch('https://api.example.com/v1/chat/completions'),
    {
      apiUrl: 'https://api.example.com/v1/chat/completions',
      apiHost: 'https://api.example.com',
      apiPath: '/v1/chat/completions',
    },
  )
})
