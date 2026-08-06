const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'import-experience-owner.js'),
).href

async function loadImportExperienceOwner() {
  return import(moduleUrl)
}

test('source options import experience owner helper builds the legacy first-open decision together with overlay shell metadata', async () => {
  const runtime = await loadImportExperienceOwner()

  assert.deepEqual(runtime.buildImportExperienceOwnerState({}), {
    storageKey: 'glarityImportPromptShown_v1_1_9',
    shouldShow: true,
    markShownPatch: {
      glarityImportPromptShown_v1_1_9: true,
    },
    overlayClassName: 'glarity--import-modal-mask',
    modalClassName: 'glarity--import-modal',
    modalMarkup:
      '<div class="glarity--import-modal-title">导入配置</div><div class="glarity--import-modal-desc">检测到首次打开设置，是否导入已有配置？</div><div class="glarity--import-modal-recommendation"><div class="glarity--import-modal-recommendation-title">推荐：DeepSeek API</div><div class="glarity--import-modal-recommendation-desc">DeepSeek 能够处理更复杂的提示词，成本友好。强烈推荐使用 DeepSeek API！</div></div><div class="glarity--import-modal-actions"><button class="glarity--import-modal-btn glarity--import-modal-btn-light" data-role="skip">暂不导入</button><button class="glarity--import-modal-btn glarity--import-modal-btn-primary" data-role="import">导入配置</button></div>',
  })

  assert.deepEqual(
    runtime.buildImportExperienceOwnerState({
      glarityImportPromptShown_v1_1_9: true,
    }).shouldShow,
    false,
  )
})

test('source options import experience owner helper converges legacy shell state and bind entry into one adapter', async () => {
  const runtime = await loadImportExperienceOwner()
  let removed = 0
  let opened = 0
  let maskHandler = null
  const overlay = {
    remove() {
      removed += 1
    },
    addEventListener(type, handler) {
      if (type === 'click') {
        maskHandler = handler
      }
    },
  }
  const skipButton = {}
  const importButton = {}
  const modal = {
    querySelector(selector) {
      if (selector === '[data-role="skip"]') return skipButton
      if (selector === '[data-role="import"]') return importButton
      return null
    },
  }

  const shell = runtime.createImportExperienceLegacyShell({}, {
    globalScope: {
      GlarityOpenImportConfig() {
        opened += 1
      },
    },
  })

  assert.equal(shell.state.shouldShow, true)
  assert.equal(typeof shell.bind, 'function')

  const binding = shell.bind({ overlay, modal })
  assert.equal(binding.bound, true)

  skipButton.onclick()
  assert.equal(removed, 1)

  importButton.onclick()
  assert.equal(removed, 2)
  assert.equal(opened, 1)

  maskHandler({ target: overlay })
  assert.equal(removed, 3)
})

test('source options import experience owner helper wires skip, import, and mask-close while leaving DOM insertion outside the owner helper', async () => {
  const runtime = await loadImportExperienceOwner()
  let removed = 0
  let opened = 0
  let maskHandler = null
  const skipButton = {}
  const importButton = {}
  const overlay = {
    remove() {
      removed += 1
    },
    addEventListener(type, handler) {
      if (type === 'click') {
        maskHandler = handler
      }
    },
  }
  const modal = {
    querySelector(selector) {
      if (selector === '[data-role="skip"]') return skipButton
      if (selector === '[data-role="import"]') return importButton
      return null
    },
  }

  const binding = runtime.attachImportExperienceOwnerBehavior({
    overlay,
    modal,
    globalScope: {
      GlarityOpenImportConfig() {
        opened += 1
      },
    },
  })

  assert.equal(binding.bound, true)
  assert.equal(typeof skipButton.onclick, 'function')
  assert.equal(typeof importButton.onclick, 'function')
  assert.equal(typeof maskHandler, 'function')

  skipButton.onclick()
  assert.equal(removed, 1)

  importButton.onclick()
  assert.equal(removed, 2)
  assert.equal(opened, 1)

  maskHandler({ target: overlay })
  assert.equal(removed, 3)
})
