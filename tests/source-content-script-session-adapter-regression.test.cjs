const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'content-script', 'runtime.js'),
).href

async function loadRuntime() {
  return import(runtimeModuleUrl)
}

test('source content-script session adapter helpers preserve summary visible-state contract and shared-cache fallback', async () => {
  const runtime = await loadRuntime()

  assert.equal(typeof runtime.resolveSummarySessionState, 'function')
  assert.equal(typeof runtime.createSummarySessionAdapter, 'function')

  assert.equal(
    runtime.resolveSummarySessionState({ requestStatus: 'done', hasLiveText: true }),
    'success_live',
  )
  assert.equal(
    runtime.resolveSummarySessionState({ requestStatus: 'done', hasLiveText: false, hasCacheText: true }),
    'success_cache',
  )
  assert.equal(
    runtime.resolveSummarySessionState({ requestStatus: 'error', error: 'boom' }),
    'failed',
  )

  const cacheCalls = []
  const adapter = runtime.createSummarySessionAdapter({
    providerName: 'deepseek',
    siteKind: 'youtube',
    resolvePromptContext: () => ({
      promptProfile: 'custom1',
      promptText: 'youtube prompt',
    }),
    getRequestStatus: () => 'done',
    getAnswerText: () => '',
    getSummarySource: () => '',
    runtime: {
      hashPrompt(...args) {
        cacheCalls.push(['hashPrompt', ...args])
        return 'prompt-hash-5'
      },
      async getCache(...args) {
        cacheCalls.push(['getCache', ...args])
        return {
          summary: 'cached summary',
          prompt_hash: 'prompt-hash-5',
        }
      },
    },
  })

  assert.equal(
    adapter.resolveVisibleState(),
    'done',
  )
  assert.equal(
    await adapter.trySharedCacheFallback(),
    'cached summary',
  )
  assert.deepEqual(cacheCalls, [
    ['hashPrompt', '', 'youtube prompt'],
    ['getCache', 'about:blank', 'deepseek', 'youtube_summary'],
  ])
})

test('source content-script summary shared-cache fallback is disabled while regenerating', async () => {
  const runtime = await loadRuntime()
  let cacheReadCount = 0

  const adapter = runtime.createSummarySessionAdapter({
    providerName: 'deepseek',
    siteKind: 'youtube',
    resolvePromptContext: () => ({
      promptProfile: 'custom1',
      promptText: 'youtube prompt',
    }),
    isRegenerating: () => true,
    runtime: {
      hashPrompt() {
        return 'prompt-hash-5'
      },
      async getCache() {
        cacheReadCount += 1
        return {
          summary: 'old cached summary',
          prompt_hash: 'prompt-hash-5',
        }
      },
    },
  })

  assert.equal(await adapter.trySharedCacheFallback(), '')
  assert.equal(cacheReadCount, 0)
})

test('source content-script session adapter helpers preserve qa visible-state contract and qa shared-cache fallback', async () => {
  const runtime = await loadRuntime()

  assert.equal(typeof runtime.resolveQaSessionState, 'function')
  assert.equal(typeof runtime.createQaSessionAdapter, 'function')

  assert.equal(
    runtime.resolveQaSessionState({ requestStatus: 'progress', hasAnswer: false }),
    'streaming',
  )
  assert.equal(
    runtime.resolveQaSessionState({ requestStatus: 'done', hasAnswer: true }),
    'success',
  )
  assert.equal(
    runtime.resolveQaSessionState({ requestStatus: 'error', error: 'boom' }),
    'failed',
  )

  const qaCacheCalls = []
  const qaAdapter = runtime.createQaSessionAdapter({
    providerName: 'deepseek',
    siteKind: 'youtube',
    resolvePromptContext: () => ({
      promptProfile: 'qa_profile',
      promptText: 'qa prompt',
    }),
    getRequestStatus: () => 'loading',
    getAnswerText: () => '',
    getError: () => '',
    runtime: {
      hashPrompt(...args) {
        qaCacheCalls.push(['hashPrompt', ...args])
        return 'qa-prompt-hash'
      },
      async getCacheByPriority(...args) {
        qaCacheCalls.push(['getCacheByPriority', ...args])
        return {
          summary: 'cached qa answer',
          prompt_hash: 'qa-prompt-hash',
        }
      },
    },
  })

  assert.equal(qaAdapter.resolveVisibleState(), 'requesting')
  assert.equal(qaAdapter.isInputDisabled(), true)
  assert.equal(qaAdapter.isInputDisabled({ requestStatus: 'success', hasAnswer: true }), false)
  assert.equal(await qaAdapter.trySharedCacheFallback(), 'cached qa answer')
  assert.deepEqual(qaCacheCalls, [
    ['hashPrompt', '', 'qa prompt'],
    ['getCacheByPriority', 'about:blank', 'qa-prompt-hash', 'qa_summary'],
  ])
})
