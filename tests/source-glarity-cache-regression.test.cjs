const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const cacheModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'cache', 'index.ts'),
).href

async function loadSourceCache() {
  return import(cacheModuleUrl)
}

function createMemorySummaryCacheService(factory) {
  const entries = new Map()

  const service = factory({
    now: () => 1_710_000_000_000,
    getConfig: async () => ({
      enabled: true,
      modelPriority: ['providerA', 'providerB', 'providerC'],
    }),
    removeExpired: async () => null,
    evict: async () => null,
    updateTotalSize: async () => null,
    getEntry: async (key) => entries.get(key) || null,
    listEntries: async () => Array.from(entries.values()),
    putEntry: async (entry) => {
      entries.set(entry.key, entry)
      return entry
    },
    touchEntry: async (key, patch) => {
      const current = entries.get(key)
      if (!current) return null
      const next = { ...current, ...patch }
      entries.set(key, next)
      return next
    },
  })

  return {
    entries,
    service,
  }
}

test('source cache core keeps summaryType and promptHash namespaces isolated', async () => {
  const sourceCache = await loadSourceCache()
  const {
    createSummaryCacheService,
    generateKey,
    hashPrompt,
  } = sourceCache

  assert.equal(typeof createSummaryCacheService, 'function')
  assert.equal(generateKey('https://www.youtube.com/watch?v=abc123', 'providerA', 'youtube_summary'), 'abc123_providerA_youtube_summary')
  assert.equal(generateKey('https://example.com/article?id=1#frag', 'providerA', 'qa_summary'), 'https://example.com/article_providerA_qa_summary')
  assert.equal(hashPrompt('', 'demo prompt'), hashPrompt('', 'demo prompt'))

  const { entries, service } = createMemorySummaryCacheService(createSummaryCacheService)
  const url = 'https://www.youtube.com/watch?v=abc123'
  const promptHashA = hashPrompt('', 'prompt-a')
  const promptHashB = hashPrompt('', 'prompt-b')

  entries.set(generateKey(url, 'providerA', 'youtube_summary'), {
    key: generateKey(url, 'providerA', 'youtube_summary'),
    provider: 'providerA',
    summary: 'same-provider-current-prompt',
    summary_type: 'youtube_summary',
    prompt_hash: promptHashB,
    last_access: 1,
  })
  entries.set(generateKey(url, 'providerB', 'youtube_summary'), {
    key: generateKey(url, 'providerB', 'youtube_summary'),
    provider: 'providerB',
    summary: 'other-provider-old-prompt',
    summary_type: 'youtube_summary',
    prompt_hash: promptHashA,
    last_access: 1,
  })
  entries.set(generateKey(url, 'providerC', 'youtube_summary'), {
    key: generateKey(url, 'providerC', 'youtube_summary'),
    provider: 'providerC',
    summary: 'other-provider-current-prompt',
    summary_type: 'youtube_summary',
    prompt_hash: promptHashB,
    last_access: 1,
  })
  entries.set(generateKey(url, 'providerB', 'qa_summary'), {
    key: generateKey(url, 'providerB', 'qa_summary'),
    provider: 'providerB',
    summary: 'wrong-summary-type',
    summary_type: 'qa_summary',
    prompt_hash: promptHashB,
    last_access: 1,
  })

  const anyModelHit = await service.getCacheAnyModel(url, 'providerA', 'youtube_summary', promptHashB)
  assert.equal(anyModelHit.summary, 'other-provider-current-prompt')

  const priorityHit = await service.getCacheByPriority(url, promptHashB, 'youtube_summary')
  assert.equal(priorityHit.summary, 'same-provider-current-prompt')
})

test('source cache core setCache persists normalized summary namespace fields', async () => {
  const sourceCache = await loadSourceCache()
  const { createSummaryCacheService, generateKey } = sourceCache
  const { entries, service } = createMemorySummaryCacheService(createSummaryCacheService)
  const url = 'https://www.youtube.com/watch?v=cache123'

  const entry = await service.setCache({
    url,
    provider: 'providerA',
    summary: 'hello world',
    title: 'demo',
    summaryType: undefined,
    promptHash: 'hash-demo',
    promptProfile: 'slot-1',
    model: 'demo-model',
  })

  assert.equal(entry.key, generateKey(url, 'providerA', 'youtube_summary'))
  assert.equal(entry.summary_type, 'youtube_summary')
  assert.equal(entry.prompt_hash, 'hash-demo')
  assert.equal(entry.prompt_profile, 'slot-1')
  assert.equal(entries.get(entry.key).summary, 'hello world')
})

test('source cache core rejects faq_summary entries from a different target language', async () => {
  const sourceCache = await loadSourceCache()
  const { createSummaryCacheService } = sourceCache
  const { service } = createMemorySummaryCacheService(createSummaryCacheService)
  const url = 'https://www.youtube.com/watch?v=qa-lang-cache'

  await service.setCache({
    url,
    provider: 'providerA',
    summary: 'Japanese Q-A cache',
    summaryType: 'faq_summary',
    language: 'ja',
  })

  const wrongLanguageHit = await service.getCacheByPriority(url, '', 'faq_summary', 'zh-Hans')
  assert.equal(wrongLanguageHit, null)

  await service.setCache({
    url,
    provider: 'providerA',
    summary: 'Simplified Chinese Q-A cache',
    summaryType: 'faq_summary',
    language: 'zh-Hans',
  })

  const matchingLanguageHit = await service.getCacheByPriority(url, '', 'faq_summary', 'zh-Hans')
  assert.equal(matchingLanguageHit.summary, 'Simplified Chinese Q-A cache')
})

test('source cache core rejects legacy faq_summary entries without language when target language is explicit', async () => {
  const sourceCache = await loadSourceCache()
  const { createSummaryCacheService } = sourceCache
  const { service } = createMemorySummaryCacheService(createSummaryCacheService)
  const url = 'https://www.youtube.com/watch?v=qa-legacy-lang-cache'

  await service.setCache({
    url,
    provider: 'providerA',
    summary: 'Legacy Q-A cache',
    summaryType: 'faq_summary',
    language: '',
  })

  const legacyHit = await service.getCacheByPriority(url, '', 'faq_summary', 'zh-Hans')
  assert.equal(legacyHit, null)
})

test('source cache diagnostics exclude no-subtitle rows from eligible totals', async () => {
  const sourceCache = await loadSourceCache()
  const {
    createEmptySubtitleDiagAggregate,
    sanitizeSubtitleDiagRecord,
    updateSubtitleDiagAggregate,
    selectRecentEligibleSubtitleDiagRecords,
  } = sourceCache

  const aggregate = createEmptySubtitleDiagAggregate()
  const noSubtitle = sanitizeSubtitleDiagRecord({
    videoId: 'v-no-subtitle',
    entryType: 'direct_watch',
    finalDecision: 'no-subtitle',
    noSubtitle: true,
    subtitleSuccess: false,
    summarySuccess: false,
    version: '1.2.0',
    timestamp: 1000,
  })
  const success = sanitizeSubtitleDiagRecord({
    videoId: 'v-success',
    entryType: 'watch_to_watch',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    subtitleSuccess: true,
    summarySuccess: true,
    version: '1.2.0',
    timestamp: 2000,
  })

  const next = updateSubtitleDiagAggregate(updateSubtitleDiagAggregate(aggregate, noSubtitle), success)

  assert.equal(next.total, 2)
  assert.equal(next.eligibleTotal, 1)
  assert.equal(next.noSubtitleTotal, 1)
  assert.equal(next.subtitleSuccess, 1)
  assert.equal(next.subtitleFail, 0)
  assert.equal(next.summarySuccess, 1)
  assert.equal(next.summaryFail, 0)

  const eligible = selectRecentEligibleSubtitleDiagRecords([noSubtitle, success], 10)
  assert.equal(eligible.length, 1)
  assert.equal(eligible[0].videoId, 'v-success')
})

test('source cache diagnostics count summary arrival timing as summary success', async () => {
  const sourceCache = await loadSourceCache()
  const {
    createEmptySubtitleDiagAggregate,
    sanitizeSubtitleDiagRecord,
    updateSubtitleDiagAggregate,
  } = sourceCache

  const record = sanitizeSubtitleDiagRecord({
    id: 'old-cache-summary',
    videoId: 'old-video',
    entryType: 'watch_to_watch',
    finalDecision: 'success',
    finalSource: 'C',
    winningPath: 'C',
    subtitleSuccess: true,
    summarySuccess: false,
    summaryStatus: 'pending',
    tracksConfirmed: true,
    noSubtitle: false,
    timingVersion: 1,
    timing: {
      sessionStartedAt: 1776790243571,
      subtitleReadyAt: 1776790245017,
      summaryFirstVisibleAt: 1776788019915,
    },
    version: '1.2.0',
    timestamp: 3000,
  })

  const aggregate = updateSubtitleDiagAggregate(createEmptySubtitleDiagAggregate(), record)

  assert.equal(record.summaryStatus, 'success')
  assert.equal(record.summarySuccess, true)
  assert.equal(aggregate.summarySuccess, 1)
  assert.equal(aggregate.summaryFail, 0)
})
