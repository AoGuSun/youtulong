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

test('background runtime resolves the active cache probe provider from stored configs with a glarity fallback', async () => {
  const runtime = await loadBackgroundRuntime()

  assert.equal(
    typeof runtime.resolveSummaryCacheProbeProvider,
    'function',
    'expected background runtime to export resolveSummaryCacheProbeProvider',
  )

  assert.equal(
    runtime.resolveSummaryCacheProbeProvider({
      configs: { provider: 'deepseek' },
    }),
    'deepseek',
  )

  assert.equal(
    runtime.resolveSummaryCacheProbeProvider({}),
    'glarity',
  )
})

test('background runtime resolves cache probe state with green-circle-null semantics that match the legacy side channel', async () => {
  const runtime = await loadBackgroundRuntime()

  assert.equal(
    typeof runtime.resolveSummaryCacheProbeState,
    'function',
    'expected background runtime to export resolveSummaryCacheProbeState',
  )

  const calls = []
  const cache = {
    async getCache(url, provider, summaryType) {
      calls.push(['getCache', url, provider, summaryType])
      return null
    },
    async getCacheAnyModel(url, provider, summaryType) {
      calls.push(['getCacheAnyModel', url, provider, summaryType])
      return { summary: 'cached by other model', provider: 'qwen' }
    },
  }

  const state = await runtime.resolveSummaryCacheProbeState({
    url: 'https://www.youtube.com/watch?v=test-id',
    storageResult: {
      configs: { provider: 'deepseek' },
    },
    cache,
  })

  assert.deepEqual(calls, [
    ['getCache', 'https://www.youtube.com/watch?v=test-id', 'deepseek', 'youtube_summary'],
    ['getCacheAnyModel', 'https://www.youtube.com/watch?v=test-id', 'deepseek', 'youtube_summary'],
  ])
  assert.deepEqual(state, {
    status: 'circle',
    entry: { summary: 'cached by other model', provider: 'qwen' },
  })

  const green = await runtime.resolveSummaryCacheProbeState({
    url: 'https://www.youtube.com/watch?v=green-id',
    storageResult: {
      configs: { provider: 'glarity' },
    },
    cache: {
      async getCache() {
        return { summary: 'exact hit', provider: 'glarity' }
      },
      async getCacheAnyModel() {
        throw new Error('should not query any-model when exact hit exists')
      },
    },
  })

  assert.deepEqual(green, {
    status: 'green',
    entry: { summary: 'exact hit', provider: 'glarity' },
  })

  const empty = await runtime.resolveSummaryCacheProbeState({
    url: 'https://www.youtube.com/watch?v=empty-id',
    storageResult: {},
    cache: {
      async getCache() {
        throw new Error('miss')
      },
      async getCacheAnyModel() {
        throw new Error('miss')
      },
    },
  })

  assert.equal(empty, null)
})
