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

test('background runtime exports a legacy provider bootstrap adapter for in-scope legacy providers', async () => {
  const runtime = await loadBackgroundRuntime()

  assert.equal(
    typeof runtime.createLegacyProviderBootstrapAdapter,
    'function',
    'expected background runtime to export createLegacyProviderBootstrapAdapter',
  )

  const openAiResult = await runtime.createLegacyProviderBootstrapAdapter({
    providerName: 'openai',
    storageResult: {
      configs: {
        openai: {
          apiKey: 'openai-key',
          model: 'gpt-4o-mini',
        },
      },
    },
    normalizeOpenAiKeys: ({ keys }) => keys,
    createOpenAiProvider: (apiKey, model) => ({
      kind: 'openai',
      apiKey,
      model,
    }),
  })

  assert.deepEqual(openAiResult, {
    providerInstance: {
      kind: 'openai',
      apiKey: 'openai-key',
      model: 'gpt-4o-mini',
    },
    bootstrapState: {
      isLogged: false,
      isChat: false,
      isFreePlan: false,
      chatgptToken: '',
    },
  })
})

test('legacy provider bootstrap adapter derives login and qa state for glarity without touching orchestration', async () => {
  const runtime = await loadBackgroundRuntime()

  const glarityResult = await runtime.createLegacyProviderBootstrapAdapter({
    providerName: 'glarity',
    fpId: 'fp-id',
    summaryContentName: 'qaSummary',
    getLocalState: async () => ({ token: 'glarity-token' }),
    createGlarityProvider: (token) => ({
      kind: 'glarity',
      token,
    }),
  })

  assert.deepEqual(glarityResult, {
    providerInstance: {
      kind: 'glarity',
      token: 'glarity-token',
    },
    bootstrapState: {
      isLogged: true,
      isChat: true,
      isFreePlan: false,
      chatgptToken: '',
    },
  })
})

test('legacy provider bootstrap adapter still creates the glarity provider when fpId is absent but a local token exists', async () => {
  const runtime = await loadBackgroundRuntime()

  const glarityResult = await runtime.createLegacyProviderBootstrapAdapter({
    providerName: 'glarity',
    fpId: '',
    summaryContentName: 'youtubeSummary',
    getLocalState: async () => ({ token: 'glarity-token' }),
    createGlarityProvider: (token) => ({
      kind: 'glarity',
      token,
    }),
  })

  assert.deepEqual(glarityResult, {
    providerInstance: {
      kind: 'glarity',
      token: 'glarity-token',
    },
    bootstrapState: {
      isLogged: true,
      isChat: false,
      isFreePlan: false,
      chatgptToken: '',
    },
  })
})
