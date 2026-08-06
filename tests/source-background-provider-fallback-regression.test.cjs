const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'background', 'runtime.js'),
).href

async function loadBackgroundRuntime() {
  return import(runtimeModuleUrl)
}

test('background runtime exports a content-risk fallback provider resolver that preserves explicit provider2/provider3 order', async () => {
  const runtime = await loadBackgroundRuntime()

  assert.equal(
    typeof runtime.resolveContentRiskFallbackProviderName,
    'function',
    'expected background runtime to export resolveContentRiskFallbackProviderName',
  )

  assert.equal(
    runtime.resolveContentRiskFallbackProviderName({
      provider: 'openai',
      provider2: 'glarity',
      provider3: 'deepseek',
    }),
    'glarity',
  )

  assert.equal(
    runtime.resolveContentRiskFallbackProviderName({
      provider: 'openai',
      provider2: 'openai',
      provider3: 'deepseek',
    }),
    'deepseek',
  )

  assert.equal(
    runtime.resolveContentRiskFallbackProviderName({
      provider: 'openai',
      provider2: '',
      provider3: 'openai',
    }),
    '',
  )
})

test('background runtime exports a compatible chat provider factory that keeps OpenAI-style streaming payload semantics', async () => {
  const runtime = await loadBackgroundRuntime()

  assert.equal(
    typeof runtime.createCompatibleChatStreamProvider,
    'function',
    'expected background runtime to export createCompatibleChatStreamProvider',
  )

  const requestCalls = []
  const events = []
  const provider = runtime.createCompatibleChatStreamProvider({
    providerName: 'qwen',
    apiKey: 'test-key',
    model: 'qwen-max',
    defaultMaxTokens: 4096,
    requestStream: async (url, options) => {
      requestCalls.push({ url, options })
      options.onMessage(
        JSON.stringify({
          id: 'msg-1',
          choices: [{ delta: { content: 'Hello' } }],
        }),
        ['req-1'],
      )
      options.onMessage(
        JSON.stringify({
          id: 'msg-1',
          choices: [{ delta: { content: ' world' } }],
        }),
        ['req-1'],
      )
      options.onMessage('[DONE]', ['req-1'])
    },
  })

  await provider.generateAnswer({
    taskId: 'task-1',
    prompt: 'Summarize this video',
    onEvent: (event) => events.push(event),
  })

  assert.equal(requestCalls.length, 1)
  assert.equal(
    requestCalls[0].url,
    'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  )

  const body = JSON.parse(requestCalls[0].options.body)
  assert.equal(body.model, 'qwen-max')
  assert.equal(body.stream, true)
  assert.equal(body.max_tokens, 4096)
  assert.deepEqual(body.messages, [
    { role: 'user', content: 'Summarize this video' },
  ])
  assert.equal(requestCalls[0].options.headers.Authorization, 'Bearer test-key')

  assert.deepEqual(
    events,
    [
      {
        type: 'answer',
        data: {
          text: 'Hello',
          messageId: 'msg-1',
          conversationId: 'msg-1',
        },
      },
      {
        type: 'answer',
        data: {
          text: 'Hello world',
          messageId: 'msg-1',
          conversationId: 'msg-1',
        },
      },
      {
        type: 'done',
        requestList: ['req-1'],
      },
    ],
  )
})

test('background runtime uses explicit compatible chat api url when provided', async () => {
  const runtime = await loadBackgroundRuntime()
  const requestCalls = []
  const provider = runtime.createCompatibleChatStreamProvider({
    providerName: 'qwen',
    apiKey: 'test-key',
    model: 'qwen-next',
    apiUrl: 'https://api.example.com/v1/chat/completions',
    requestStream: async (url, options) => {
      requestCalls.push({ url, options })
      options.onMessage('[DONE]', ['req-1'])
    },
  })

  await provider.generateAnswer({
    taskId: 'task-custom-url',
    prompt: 'Summarize this video',
    onEvent: () => {},
  })

  assert.equal(requestCalls[0].url, 'https://api.example.com/v1/chat/completions')
  assert.equal(JSON.parse(requestCalls[0].options.body).model, 'qwen-next')
})

test('background runtime maps DeepSeek non-thinking aliases to official v4 flash with thinking disabled', async () => {
  const runtime = await loadBackgroundRuntime()
  const nonThinkingModels = ['deepseek-v4-flash', 'deepseek-chat']

  for (const model of nonThinkingModels) {
    const requestCalls = []
    const provider = runtime.createCompatibleChatStreamProvider({
      providerName: 'deepseek',
      apiKey: 'test-key',
      model,
      defaultMaxTokens: 4096,
      requestStream: async (url, options) => {
        requestCalls.push({ url, options })
        options.onMessage('[DONE]', ['req-1'])
      },
    })

    await provider.generateAnswer({
      taskId: `task-${model}`,
      prompt: 'Summarize this video',
      onEvent: () => {},
    })

    const body = JSON.parse(requestCalls[0].options.body)
    assert.equal(body.model, 'deepseek-v4-flash')
    assert.deepEqual(body.thinking, { type: 'disabled' })
  }
})

test('background runtime maps DeepSeek thinking aliases to official v4 flash with thinking enabled', async () => {
  const runtime = await loadBackgroundRuntime()
  const thinkingModels = ['deepseek-v4-flash_thinking', 'deepseek-reasoner']

  for (const model of thinkingModels) {
    const requestCalls = []
    const provider = runtime.createCompatibleChatStreamProvider({
      providerName: 'deepseek',
      apiKey: 'test-key',
      model,
      defaultMaxTokens: 4096,
      requestStream: async (url, options) => {
        requestCalls.push({ url, options })
        options.onMessage('[DONE]', ['req-1'])
      },
    })

    await provider.generateAnswer({
      taskId: `task-${model}`,
      prompt: 'Summarize this video',
      onEvent: () => {},
    })

    const body = JSON.parse(requestCalls[0].options.body)
    assert.equal(body.model, 'deepseek-v4-flash')
    assert.deepEqual(body.thinking, { type: 'enabled' })
  }
})

test('background runtime sends custom DeepSeek model names literally', async () => {
  const runtime = await loadBackgroundRuntime()
  const requestCalls = []
  const provider = runtime.createCompatibleChatStreamProvider({
    providerName: 'deepseek',
    apiKey: 'test-key',
    model: 'deepseek-custom-test-model',
    requestStream: async (url, options) => {
      requestCalls.push({ url, options })
      options.onMessage('[DONE]', ['req-1'])
    },
  })

  await provider.generateAnswer({
    taskId: 'task-deepseek-custom',
    prompt: 'Summarize this video',
    onEvent: () => {},
  })

  const body = JSON.parse(requestCalls[0].options.body)
  assert.equal(body.model, 'deepseek-custom-test-model')
  assert.equal(Object.prototype.hasOwnProperty.call(body, 'thinking'), false)
})

test('background runtime falls back empty DeepSeek models to the default v4 flash model', async () => {
  const runtime = await loadBackgroundRuntime()
  const requestCalls = []
  const provider = runtime.createCompatibleChatStreamProvider({
    providerName: 'deepseek',
    apiKey: 'test-key',
    model: '',
    defaultMaxTokens: 4096,
    requestStream: async (url, options) => {
      requestCalls.push({ url, options })
      options.onMessage('[DONE]', ['req-1'])
    },
  })

  await provider.generateAnswer({
    taskId: 'task-empty',
    prompt: 'Summarize this video',
    onEvent: () => {},
  })

  const body = JSON.parse(requestCalls[0].options.body)
  assert.equal(body.model, 'deepseek-v4-flash')
  assert.deepEqual(body.thinking, { type: 'disabled' })
})
