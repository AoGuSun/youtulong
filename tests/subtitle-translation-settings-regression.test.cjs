const assert = require('node:assert/strict')
const { test } = require('node:test')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const repoRoot = path.join(__dirname, '..')

async function importModule(relativePath) {
  return import(pathToFileURL(path.join(repoRoot, relativePath)).href)
}

test('subtitle translation settings expose the R2 three-mode schema', async () => {
  const settings = await importModule('src/subtitle/translation/settings.ts')

  assert.equal(settings.SUBTITLE_TRANSLATION_SETTINGS_KEY, 'glaritySubtitleTranslationSettings')
  assert.deepEqual(settings.DEFAULT_SUBTITLE_TRANSLATION_SETTINGS, {
    enabled: true,
    mode: 'free',
    freeProvider: 'google',
    customProvider: 'googleCloud',
    llmProvider: 'current',
    llmModel: '',
    targetLang: 'zh-CN',
    sourceLang: 'auto',
    googleApiKey: '',
    azureApiKey: '',
    cacheEnabled: true,
  })

  assert.deepEqual(
    settings.normalizeSubtitleTranslationSettings({
      enabled: true,
      mode: 'customApi',
      freeProvider: 'unknown-free-provider',
      customProvider: 'azure',
      llmProvider: 'custom-model-id',
      llmModel: ' deepseek-chat ',
      targetLang: '',
      sourceLang: '',
      googleApiKey: '  test-key  ',
      azureApiKey: '  azure-key  ',
      cacheEnabled: false,
    }),
    {
      enabled: true,
      mode: 'customApi',
      freeProvider: 'google',
      customProvider: 'azure',
      llmProvider: 'custom-model-id',
      llmModel: 'deepseek-chat',
      targetLang: 'zh-CN',
      sourceLang: 'auto',
      googleApiKey: 'test-key',
      azureApiKey: 'azure-key',
      cacheEnabled: false,
    },
  )
})

test('subtitle translation settings normalize legacy Google provider into custom API mode', async () => {
  const settings = await importModule('src/subtitle/translation/settings.ts')

  assert.deepEqual(
    settings.normalizeSubtitleTranslationSettings({
      provider: 'google',
      googleApiKey: ' legacy-google-key ',
      targetLang: 'ja',
    }),
    {
      enabled: true,
      mode: 'customApi',
      freeProvider: 'google',
      customProvider: 'googleCloud',
      llmProvider: 'current',
      llmModel: '',
      targetLang: 'ja',
      sourceLang: 'auto',
      googleApiKey: 'legacy-google-key',
      azureApiKey: '',
      cacheEnabled: true,
    },
  )
})

test('subtitle translation settings default new installs to enabled Google free translation', async () => {
  const settings = await importModule('src/subtitle/translation/settings.ts')

  assert.deepEqual(
    settings.normalizeSubtitleTranslationSettings({}),
    {
      enabled: true,
      mode: 'free',
      freeProvider: 'google',
      customProvider: 'googleCloud',
      llmProvider: 'current',
      llmModel: '',
      targetLang: 'zh-CN',
      sourceLang: 'auto',
      googleApiKey: '',
      azureApiKey: '',
      cacheEnabled: true,
    },
  )

  assert.equal(
    settings.normalizeSubtitleTranslationSettings({ enabled: false }).enabled,
    false,
    'an explicit saved off switch must still be respected',
  )
})

test('subtitle translation cache keys include existing LLM model when provided', async () => {
  const cache = await importModule('src/subtitle/translation/cache-key.ts')

  const key = cache.buildSubtitleTranslationCacheKey({
    mode: 'existingLlm',
    provider: 'deepseek',
    model: 'deepseek-chat',
    videoId: 'abc123',
    sourceLang: 'en',
    targetLang: 'zh-CN',
    segmentHash: 'hash-value',
  })

  assert.equal(key, 'subtitleTranslation:v2:existingLlm:deepseek:deepseek-chat:abc123:en:zh-CN:hash-value')
  assert.notEqual(
    key,
    cache.buildSubtitleTranslationCacheKey({
      mode: 'existingLlm',
      provider: 'deepseek',
      model: 'deepseek-v4-flash',
      videoId: 'abc123',
      sourceLang: 'en',
      targetLang: 'zh-CN',
      segmentHash: 'hash-value',
    }),
  )
})

test('subtitle translation settings keep Google as a selectable free provider', async () => {
  const settings = await importModule('src/subtitle/translation/settings.ts')

  assert.equal(
    settings.normalizeSubtitleTranslationSettings({
      mode: 'free',
      freeProvider: 'google',
    }).freeProvider,
    'google',
  )
})

test('subtitle translation cache keys omit secrets and include text version inputs', async () => {
  const cache = await importModule('src/subtitle/translation/cache-key.ts')
  const hash = await importModule('src/subtitle/translation/segment-hash.ts')

  const segments = [
    { time: '00:01', text: 'Hello world.' },
    { time: '00:05', text: 'This is a subtitle.' },
  ]
  const segmentHash = hash.buildSubtitleSegmentHash(segments)
  const key = cache.buildSubtitleTranslationCacheKey({
    mode: 'free',
    provider: 'microsoft',
    videoId: 'abc123',
    sourceLang: 'en',
    targetLang: 'zh-CN',
    segmentHash,
    version: 'v2',
    googleApiKey: 'secret-key',
  })

  assert.match(key, /^subtitleTranslation:v2:free:microsoft:abc123:en:zh-CN:/)
  assert.doesNotMatch(key, /secret-key/)
  assert.notEqual(
    key,
    cache.buildSubtitleTranslationCacheKey({
      mode: 'customApi',
      provider: 'googleCloud',
      videoId: 'abc123',
      sourceLang: 'en',
      targetLang: 'zh-CN',
      segmentHash,
      version: 'v2',
    }),
  )
})
