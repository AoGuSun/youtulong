const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'runtime.js'),
).href
const factoryModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'factory-prompt-defaults.js'),
).href

async function loadOptionsRuntime() {
  return import(runtimeModuleUrl)
}

async function loadFactory() {
  return import(factoryModuleUrl)
}

test('source options runtime normalizes youtube prompt state from root config with slot fallback', async () => {
  const runtime = await loadOptionsRuntime()
  const state = runtime.normalizeYouTubePromptState(
    {
      youtubePromptProfiles: {
        custom2: { prompt: 'custom2 prompt', title: '自定义2' },
      },
      youtubePromptActiveSlot: 'custom2',
      youtubePromptEditingSlot: 'invalid-slot',
      promptAsk: 'ask prompt',
    },
    {
      custom1Prompt: 'custom1 default',
      defaultPrompt: 'system default',
    },
  )

  assert.equal(state.activeSlot, 'custom2')
  assert.equal(state.editingSlot, 'custom2')
  assert.equal(state.currentPrompt, 'custom2 prompt')
  assert.equal(state.promptAsk, 'ask prompt')
  assert.equal(state.profiles.custom1.prompt, 'custom1 default')
  assert.equal(state.profiles.default.prompt, 'system default')
})

test('source options runtime ships factory 毒舌/分析/Ask on fresh install and activates custom1', async () => {
  const runtime = await loadOptionsRuntime()
  const factory = await loadFactory()
  const state = runtime.normalizeYouTubePromptState(
    {},
    {
      defaultPrompt: 'system default',
    },
  )

  assert.equal(state.activeSlot, 'custom1')
  assert.equal(state.editingSlot, 'custom1')
  assert.equal(state.currentPrompt, factory.FACTORY_CUSTOM1_PROFILE.prompt)
  assert.equal(state.promptAsk, factory.FACTORY_PROMPT_ASK)
  assert.equal(state.profiles.custom1.title, '1.毒舌')
  assert.equal(state.profiles.custom1.prompt, factory.FACTORY_CUSTOM1_PROFILE.prompt)
  assert.equal(state.profiles.custom2.title, '2.分析')
  assert.equal(state.profiles.custom2.prompt, factory.FACTORY_CUSTOM2_PROFILE.prompt)
  assert.equal(state.profiles.default.prompt, 'system default')
  assert.equal(state.profiles.custom3.prompt, '')
})

test('source options runtime backfills empty custom1/custom2 only and never overwrites non-empty prompts', async () => {
  const runtime = await loadOptionsRuntime()
  const factory = await loadFactory()
  const state = runtime.normalizeYouTubePromptState(
    {
      prompt: 'system default',
      youtubePromptActiveSlot: 'default',
      youtubePromptEditingSlot: 'default',
      youtubePromptProfiles: {
        custom1: { prompt: '' },
        custom2: { prompt: 'user kept analysis' },
        custom3: { prompt: 'user custom3' },
      },
      promptAsk: '',
    },
    {
      custom1Prompt: 'custom1 default',
      defaultPrompt: 'system default',
    },
  )

  assert.equal(state.activeSlot, 'default')
  assert.equal(state.currentPrompt, 'system default')
  assert.equal(state.profiles.default.prompt, 'system default')
  // empty custom1 backfilled
  assert.equal(state.profiles.custom1.prompt, 'custom1 default')
  // non-empty custom2 preserved
  assert.equal(state.profiles.custom2.prompt, 'user kept analysis')
  assert.equal(state.profiles.custom3.prompt, 'user custom3')
  // empty ask backfilled to factory (override not provided)
  assert.equal(state.promptAsk, factory.FACTORY_PROMPT_ASK)
})

test('source options runtime reads youtube prompt state from userConfig and only falls back to global prompt as compatibility layer', async () => {
  const runtime = await loadOptionsRuntime()
  const fromUserConfig = runtime.normalizeYouTubePromptState(
    {
      userConfig: {
        youtubePromptProfiles: {
          custom3: { prompt: 'userConfig custom3 prompt' },
        },
        youtubePromptActiveSlot: 'custom3',
        youtubePromptEditingSlot: 'custom3',
        prompt: 'legacy global prompt',
        promptAsk: 'user ask',
      },
    },
    {
      custom1Prompt: 'factory-or-override-c1',
      defaultPrompt: 'system default',
    },
  )

  assert.equal(fromUserConfig.activeSlot, 'custom3')
  assert.equal(fromUserConfig.currentPrompt, 'userConfig custom3 prompt')
  assert.equal(fromUserConfig.promptAsk, 'user ask')

  const fromGlobalFallback = runtime.normalizeYouTubePromptState(
    {
      youtubePromptActiveSlot: 'custom1',
      prompt: 'legacy global prompt that differs',
    },
    {
      custom1Prompt: '',
      defaultPrompt: 'system default',
    },
  )

  // empty custom1 + legacy different from system default → migrate legacy into custom1
  assert.equal(fromGlobalFallback.activeSlot, 'custom1')
  assert.equal(fromGlobalFallback.currentPrompt, 'legacy global prompt that differs')
  assert.equal(fromGlobalFallback.profiles.custom1.prompt, 'legacy global prompt that differs')
})

test('source options runtime builds prompt patch from the normalized active slot state', async () => {
  const runtime = await loadOptionsRuntime()
  const patch = runtime.buildYouTubePromptPatch(
    {
      profiles: {
        custom1: { prompt: 'custom1 default' },
        custom2: { prompt: 'patched prompt', title: '自定义2' },
        default: { prompt: 'system default' },
      },
      activeSlot: 'custom2',
      editingSlot: 'custom2',
      promptAsk: 'ask prompt',
    },
    {
      custom1Prompt: 'custom1 default',
      defaultPrompt: 'system default',
    },
  )

  assert.equal(patch.youtubePromptActiveSlot, 'custom2')
  assert.equal(patch.youtubePromptEditingSlot, 'custom2')
  assert.equal(patch.prompt, 'patched prompt')
  assert.equal(patch.promptAsk, 'ask prompt')
  assert.equal(patch.youtubePromptProfiles.custom1.prompt, 'custom1 default')
  assert.equal(patch.youtubePromptProfiles.custom2.prompt, 'patched prompt')
  assert.equal(patch.youtubePromptProfiles.custom2.title, '自定义2')
  assert.equal(patch.youtubePromptProfiles.default.prompt, 'system default')
  assert.equal(patch.youtubePromptProfiles.custom3.prompt, '')
})

test('source options runtime builds safe youtube prompt defaults for a fresh install', async () => {
  const runtime = await loadOptionsRuntime()
  const factory = await loadFactory()
  const state = runtime.normalizeYouTubePromptState(
    {},
    {
      custom1Prompt: 'custom1 default',
      defaultPrompt: 'system default',
    },
  )

  assert.equal(state.activeSlot, 'custom1')
  assert.equal(state.editingSlot, 'custom1')
  assert.equal(state.currentPrompt, 'custom1 default')
  assert.equal(state.promptAsk, factory.FACTORY_PROMPT_ASK)
  assert.equal(state.profiles.custom1.title, '1.毒舌')
  assert.equal(state.profiles.custom1.prompt, 'custom1 default')
  assert.equal(state.profiles.default.prompt, 'system default')
})

test('source options runtime orders the readonly default slot before five custom slots', async () => {
  const runtime = await loadOptionsRuntime()
  const state = runtime.normalizeYouTubePromptState(
    {},
    {
      custom1Prompt: 'custom1 default',
      defaultPrompt: 'system default',
    },
  )

  assert.deepEqual(Object.keys(state.profiles), [
    'default',
    'custom1',
    'custom2',
    'custom3',
    'custom4',
    'custom5',
  ])
})

test('source options runtime does not hardcode custom1 to the built-in default prompt when custom1 default is not text', async () => {
  const runtime = await loadOptionsRuntime()
  const pollutedPrompt = { encode() {}, decode() {} }
  const state = runtime.normalizeYouTubePromptState(
    {
      prompt: pollutedPrompt,
      youtubePromptProfiles: {
        custom1: { prompt: pollutedPrompt },
      },
      youtubePromptActiveSlot: 'custom1',
      promptAsk: 'keep-ask',
    },
    {
      custom1Prompt: pollutedPrompt,
      defaultPrompt: 'system default',
    },
  )

  assert.equal(state.activeSlot, 'custom1')
  // non-string custom1Prompt override → empty factory path for override, backfill uses empty override result then factory via getCustom1DefaultPrompt
  // polluted custom1Prompt returns '' from getCustom1DefaultPrompt, then backfillEmpty uses getCustom1DefaultPrompt again → ''
  // Actually: getCustom1DefaultPrompt with polluted returns ''. backfillEmptyFactoryPrompt for empty calls getCustom1DefaultPrompt → ''.
  assert.equal(state.profiles.custom1.prompt, '')
  assert.equal(state.profiles.default.prompt, 'system default')
  assert.equal(state.promptAsk, 'keep-ask')
})

test('factory profile restore helpers expose 毒舌/分析/Ask', async () => {
  const runtime = await loadOptionsRuntime()
  const factory = await loadFactory()
  const c1 = runtime.createFactoryYouTubeProfile('custom1', { defaultPrompt: 'sys' })
  const c2 = runtime.createFactoryYouTubeProfile('custom2')
  assert.equal(c1.title, '1.毒舌')
  assert.equal(c1.prompt, factory.FACTORY_CUSTOM1_PROFILE.prompt)
  assert.equal(c2.title, '2.分析')
  assert.equal(c2.prompt, factory.FACTORY_CUSTOM2_PROFILE.prompt)
  assert.equal(runtime.getFactoryYouTubePromptAsk(), factory.FACTORY_PROMPT_ASK)
  assert.equal(runtime.FACTORY_ACTIVE_SLOT, 'custom1')
})
