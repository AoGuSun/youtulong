const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'first-open-import-prompt.js'),
).href

async function loadFirstOpenImportPrompt() {
  return import(moduleUrl)
}

test('source options first-open import prompt helper builds the legacy prompt visibility decision and mark-shown patch', async () => {
  const runtime = await loadFirstOpenImportPrompt()

  assert.deepEqual(runtime.buildFirstOpenImportPromptState({}), {
    storageKey: 'glarityImportPromptShown_v1_1_9',
    shouldShow: true,
    markShownPatch: {
      glarityImportPromptShown_v1_1_9: true,
    },
  })

  assert.deepEqual(
    runtime.buildFirstOpenImportPromptState({
      glarityImportPromptShown_v1_1_9: true,
    }),
    {
      storageKey: 'glarityImportPromptShown_v1_1_9',
      shouldShow: false,
      markShownPatch: {
        glarityImportPromptShown_v1_1_9: true,
      },
    },
  )
})

test('source options first-open import prompt helper wires skip, import, and mask-close without owning DOM insertion', async () => {
  const runtime = await loadFirstOpenImportPrompt()
  let removed = 0
  let opened = 0
  const overlay = {
    remove() {
      removed += 1
    },
  }

  const controller = runtime.createFirstOpenImportPromptController({
    overlay,
    globalScope: {
      GlarityOpenImportConfig() {
        opened += 1
      },
    },
  })

  controller.handleMaskClick({ target: {} })
  assert.equal(removed, 0)
  controller.handleSkip()
  assert.equal(removed, 1)
  controller.handleImport()
  assert.equal(removed, 2)
  assert.equal(opened, 1)
  controller.handleMaskClick({ target: overlay })
  assert.equal(removed, 3)
})
