const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'import-export-bridge.js'),
).href

async function loadImportExportBridge() {
  return import(moduleUrl)
}

test('source options import/export helper builds prompt export payload from root-level values before userConfig fallback', async () => {
  const runtime = await loadImportExportBridge()
  const prompts = runtime.buildPromptBridgeExportPayload({
    prompt: 'root youtube prompt',
    userConfig: {
      prompt: 'userConfig youtube prompt',
      promptAsk: 'userConfig ask prompt',
    },
    youtubePromptProfiles: {
      custom2: { prompt: 'profile prompt' },
    },
    youtubePromptActiveSlot: 'custom2',
    youtubePromptEditingSlot: 'custom2',
  })

  assert.deepEqual(prompts, {
    youtube: 'root youtube prompt',
    promptAsk: 'userConfig ask prompt',
    youtubePromptProfiles: {
      custom2: { prompt: 'profile prompt' },
    },
    youtubePromptActiveSlot: 'custom2',
    youtubePromptEditingSlot: 'custom2',
  })
})

test('source options import/export helper builds import patch and restored count from bridge prompts without expanding schema', async () => {
  const runtime = await loadImportExportBridge()
  const patch = runtime.buildPromptBridgeImportPatch({
    youtube: 'restored youtube prompt',
    promptAsk: 'restored ask prompt',
    youtubePromptProfiles: {
      custom3: { prompt: 'restored profile prompt' },
    },
    youtubePromptActiveSlot: 'custom3',
    youtubePromptEditingSlot: 'custom3',
    provider: 'should-not-be-imported',
  })

  assert.equal(patch.promptsRestored, 3)
  assert.deepEqual(patch.rootPatch, {
    prompt: 'restored youtube prompt',
    promptAsk: 'restored ask prompt',
    youtubePromptProfiles: {
      custom3: { prompt: 'restored profile prompt' },
    },
    youtubePromptActiveSlot: 'custom3',
    youtubePromptEditingSlot: 'custom3',
  })
  assert.deepEqual(patch.userConfigPatch, {
    prompt: 'restored youtube prompt',
    promptAsk: 'restored ask prompt',
    youtubePromptProfiles: {
      custom3: { prompt: 'restored profile prompt' },
    },
    youtubePromptActiveSlot: 'custom3',
    youtubePromptEditingSlot: 'custom3',
  })
})

test('source options import/export helper round-trips promptFaqList separately from promptAsk', async () => {
  const runtime = await loadImportExportBridge()
  const prompts = runtime.buildPromptBridgeExportPayload({
    promptFaqList: 'root faq list prompt',
    userConfig: {
      promptFaqList: 'userConfig faq list prompt',
      promptAsk: 'ask prompt',
    },
  })
  assert.equal(prompts.promptFaqList, 'root faq list prompt')
  assert.equal(prompts.promptAsk, 'ask prompt')

  const patch = runtime.buildPromptBridgeImportPatch({
    promptFaqList: 'restored faq list prompt',
    promptAsk: 'restored ask prompt',
  })
  assert.equal(patch.promptsRestored, 2)
  assert.equal(patch.rootPatch.promptFaqList, 'restored faq list prompt')
  assert.equal(patch.userConfigPatch.promptFaqList, 'restored faq list prompt')
})
