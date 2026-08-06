const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'content-script', 'runtime.js'),
).href

async function loadRuntimeBridge() {
  return import(runtimeModuleUrl)
}

test('source content-script runtime bridge exports a page runtime helper compatible with the current summary assembly contract', async () => {
  const runtime = await loadRuntimeBridge()

  assert.equal(
    typeof runtime.createPageRuntimeBridge,
    'function',
    'expected content-script runtime to export createPageRuntimeBridge',
  )

  const bridge = runtime.createPageRuntimeBridge({
    getPromptHash: () => 'prompt-hash-1',
    getSummaryType: () => 'youtube_summary',
    getVideoId: (url) => new URL(url).searchParams.get('v') || '',
    getUrl: () => 'https://www.youtube.com/watch?v=abc123',
  })

  assert.deepEqual(bridge.buildSummaryRuntime(), {
    url: 'https://www.youtube.com/watch?v=abc123',
    videoId: 'abc123',
    promptHash: 'prompt-hash-1',
    summaryType: 'youtube_summary',
  })

  assert.deepEqual(bridge.mergeRuntime({ siteName: 'youtube.com', title: 'Example' }), {
    siteName: 'youtube.com',
    title: 'Example',
    url: 'https://www.youtube.com/watch?v=abc123',
    videoId: 'abc123',
    promptHash: 'prompt-hash-1',
    summaryType: 'youtube_summary',
  })
})

test('source content-script runtime bridge publishes the default runtime object for legacy bundle consumers', async () => {
  const runtime = await loadRuntimeBridge()

  assert.equal(
    runtime.default && runtime.default.createPageRuntimeBridge,
    runtime.createPageRuntimeBridge,
    'expected content-script runtime default export to expose createPageRuntimeBridge',
  )
  assert.equal(
    globalThis.GlarityContentScriptRuntime && globalThis.GlarityContentScriptRuntime.createPageRuntimeBridge,
    runtime.createPageRuntimeBridge,
    'expected content-script runtime to publish GlarityContentScriptRuntime for legacy bridge consumers',
  )
})

test('source content-script runtime publishes youtube category resolver for legacy bundle consumers', async () => {
  const runtime = await loadRuntimeBridge()

  assert.equal(typeof runtime.resolveYouTubeSummaryCategory, 'function')
  assert.equal(
    runtime.default && runtime.default.resolveYouTubeSummaryCategory,
    runtime.resolveYouTubeSummaryCategory,
    'expected content-script runtime default export to expose resolveYouTubeSummaryCategory',
  )
  assert.equal(
    globalThis.GlarityContentScriptRuntime &&
      globalThis.GlarityContentScriptRuntime.resolveYouTubeSummaryCategory,
    runtime.resolveYouTubeSummaryCategory,
    'expected content-script runtime to publish resolveYouTubeSummaryCategory for legacy bundle consumers',
  )
})
