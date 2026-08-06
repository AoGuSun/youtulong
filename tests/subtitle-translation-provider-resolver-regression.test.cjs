const assert = require('node:assert/strict')
const { test } = require('node:test')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const repoRoot = path.join(__dirname, '..')

async function importModule(relativePath) {
  return import(pathToFileURL(path.join(repoRoot, relativePath)).href)
}

test('provider resolver defaults free mode to Google without requiring an API key', async () => {
  const resolver = await importModule('src/subtitle/translation/provider-resolver.ts')

  assert.deepEqual(
    resolver.resolveSubtitleTranslationProvider({}),
    {
      mode: 'free',
      provider: 'google',
      route: 'googleFree',
      requiresApiKey: false,
      status: 'ready',
    },
  )
})

test('provider resolver routes free mode to Microsoft without requiring an API key', async () => {
  const resolver = await importModule('src/subtitle/translation/provider-resolver.ts')

  assert.deepEqual(
    resolver.resolveSubtitleTranslationProvider({
      mode: 'free',
      freeProvider: 'microsoft',
      targetLang: 'zh-CN',
      sourceLang: 'auto',
    }),
    {
      mode: 'free',
      provider: 'microsoft',
      route: 'microsoftFree',
      requiresApiKey: false,
      status: 'ready',
    },
  )
})

test('provider resolver keeps Google Cloud as custom API mode', async () => {
  const resolver = await importModule('src/subtitle/translation/provider-resolver.ts')

  assert.deepEqual(
    resolver.resolveSubtitleTranslationProvider({
      mode: 'customApi',
      customProvider: 'googleCloud',
      googleApiKey: ' test-key ',
    }),
    {
      mode: 'customApi',
      provider: 'googleCloud',
      route: 'googleCloud',
      requiresApiKey: true,
      status: 'ready',
    },
  )
})

test('provider resolver routes Google free mode to the Immersive-style Google free adapter', async () => {
  const resolver = await importModule('src/subtitle/translation/provider-resolver.ts')

  assert.deepEqual(
    resolver.resolveSubtitleTranslationProvider({
      mode: 'free',
      freeProvider: 'google',
    }),
    {
      mode: 'free',
      provider: 'google',
      route: 'googleFree',
      requiresApiKey: false,
      status: 'ready',
    },
  )
})

test('provider resolver routes compatible existing LLM providers to ready adapter', async () => {
  const resolver = await importModule('src/subtitle/translation/provider-resolver.ts')

  assert.deepEqual(
    resolver.resolveSubtitleTranslationProvider({
      mode: 'existingLlm',
      llmProvider: 'deepseek',
      llmModel: 'deepseek-chat',
    }),
    {
      mode: 'existingLlm',
      provider: 'deepseek',
      model: 'deepseek-chat',
      route: 'existingLlmCompatibleChat',
      requiresApiKey: true,
      status: 'ready',
    },
  )

  assert.deepEqual(
    resolver.resolveSubtitleTranslationProvider({
      mode: 'existingLlm',
      llmProvider: 'openai',
      llmModel: 'gpt-4o-mini',
    }),
    {
      mode: 'existingLlm',
      provider: 'openai',
      model: 'gpt-4o-mini',
      route: 'existingLlm',
      requiresApiKey: true,
      status: 'planned',
      disabledReason: 'existing_llm_provider_not_supported',
    },
  )
})

test('Microsoft free adapter builds Edge translation auth and translate requests', async () => {
  const microsoft = await importModule('src/subtitle/translation/providers/free-microsoft.ts')

  assert.equal(microsoft.MICROSOFT_TRANSLATE_AUTH_ENDPOINT, 'https://edge.microsoft.com/translate/auth')
  assert.equal(microsoft.MICROSOFT_TRANSLATE_ENDPOINT, 'https://api-edge.cognitive.microsofttranslator.com/translate')

  const authRequest = microsoft.buildMicrosoftSubtitleTranslateAuthRequest()
  assert.equal(authRequest.url, microsoft.MICROSOFT_TRANSLATE_AUTH_ENDPOINT)
  assert.equal(authRequest.method, 'GET')
  assert.match(authRequest.headers['User-Agent'], /Edg\//)

  const translateRequest = microsoft.buildMicrosoftSubtitleTranslateRequest({
    token: ' token-value ',
    sourceLang: 'auto',
    targetLang: 'zh-CN',
    texts: ['Hello', 'World'],
  })
  assert.equal(
    translateRequest.url,
    'https://api-edge.cognitive.microsofttranslator.com/translate?api-version=3.0&to=zh-Hans',
  )
  assert.equal(translateRequest.method, 'POST')
  assert.equal(translateRequest.headers.Authorization, 'Bearer token-value')
  assert.deepEqual(JSON.parse(translateRequest.body), [{ Text: 'Hello' }, { Text: 'World' }])
})
