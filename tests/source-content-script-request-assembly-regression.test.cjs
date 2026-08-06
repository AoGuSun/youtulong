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

test('source content-script request assembly helpers preserve youtube prompt precedence and prompt-aware cache identity', async () => {
  const runtime = await loadRuntimeBridge()

  assert.equal(typeof runtime.resolveSummaryPromptContext, 'function')
  assert.equal(typeof runtime.resolveSummaryPromptSignature, 'function')
  assert.equal(typeof runtime.resolveSummaryPromptHash, 'function')
  assert.equal(typeof runtime.buildSummaryCacheKey, 'function')

  const promptContext = runtime.resolveSummaryPromptContext({
    siteKind: 'youtube',
    userConfig: {
      language: 'en',
      prompt: 'global prompt',
      youtubePromptActiveSlot: 'custom2',
      youtubePromptProfiles: {
        custom2: { prompt: 'youtube prompt' },
      },
    },
  })

  assert.deepEqual(promptContext, {
    language: 'en',
    promptProfile: 'custom2',
    promptText: 'youtube prompt',
    promptSignature: 'en__custom2__14:youtube prompt',
  })
  assert.equal(
    runtime.resolveSummaryPromptSignature(promptContext),
    'en__custom2__14:youtube prompt',
  )

  const hashCalls = []
  const promptHash = runtime.resolveSummaryPromptHash({
    cache: {
      hashPrompt(...args) {
        hashCalls.push(args)
        return 'prompt-hash-2'
      },
    },
    promptContext,
  })

  assert.equal(promptHash, 'prompt-hash-2')
  assert.deepEqual(hashCalls, [['', 'youtube prompt']])

  const cacheKey = runtime.buildSummaryCacheKey({
    runtimeBridge: {
      buildSummaryRuntime() {
        return { videoId: 'abc123' }
      },
    },
    promptSignature: promptContext.promptSignature,
    mode: 'read',
    model: 'deepseek',
    pathname: '/watch',
  })

  assert.equal(
    cacheKey,
    'glarity_sum_abc123__read__deepseek__en__custom2__14:youtube prompt',
  )
})

test('source content-script request assembly helpers keep non-youtube prompt context on the global prompt path', async () => {
  const runtime = await loadRuntimeBridge()

  const promptContext = runtime.resolveSummaryPromptContext({
    siteKind: 'google',
    userConfig: {
      language: 'zh-CN',
      prompt: 'web prompt',
    },
  })

  assert.deepEqual(promptContext, {
    language: 'zh-CN',
    promptProfile: '',
    promptText: 'web prompt',
    promptSignature: 'zh-CN__10:web prompt',
  })
})

test('source request assembly resolves youtube summary category from summaryContent.other first', async () => {
  const runtime = await loadRuntimeBridge()

  assert.equal(typeof runtime.resolveYouTubeSummaryCategory, 'function')

  assert.equal(
    runtime.resolveYouTubeSummaryCategory({
      summaryContent: {
        other: { category: 'Film & Animation' },
        pageComment: { other: { category: 'Education' } },
      },
    }),
    'Film & Animation',
  )

  assert.equal(
    runtime.resolveYouTubeSummaryCategory({
      summaryContent: {
        pageComment: { other: { category: 'Education' } },
      },
    }),
    'Education',
  )

  assert.equal(
    runtime.resolveYouTubeSummaryCategory({
      summaryContent: {},
    }),
    '',
  )
})


test('source content-script request assembly falls back to factory 毒舌 when profiles are empty', async () => {
  const runtime = await loadRuntimeBridge()
  const factory = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'options', 'factory-prompt-defaults.js')).href)

  const promptContext = runtime.resolveSummaryPromptContext({
    siteKind: 'youtube',
    userConfig: {
      language: 'zh-Hans',
      youtubePromptActiveSlot: 'custom1',
      youtubePromptProfiles: null,
      prompt: '',
    },
  })

  assert.equal(promptContext.promptProfile, 'custom1')
  assert.equal(promptContext.promptText, factory.FACTORY_CUSTOM1_PROFILE.prompt)
})
