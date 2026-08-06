const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const ROOT = path.resolve(__dirname, '..')
const CONTENT_SCRIPT_PATH = path.join(ROOT, 'content-script.js')
const MODEL_ICON_DIR = path.join(ROOT, 'images', 'models')

function readContentScript() {
  return fs.readFileSync(CONTENT_SCRIPT_PATH, 'utf8')
}

test('summary panel model icons prefer model image files before falling back to default icons', () => {
  const content = readContentScript()

  assert.match(
    content,
    /__youtulongSummaryModelIconBridgeBound/,
    'summary model icon bridge should be installed in content-script.js'
  )

  for (const [provider, iconPath] of Object.entries({
    openai: 'images/models/openai.png',
    claudeWeb: 'images/models/claude.png',
    google: 'images/models/gemini.png',
    gemini: 'images/models/gemini.png',
    qwen: 'images/models/qwen.png',
    zhipu: 'images/models/zhipu.png',
    deepseek: 'images/models/deepseek.webp',
    moonshot: 'images/models/kimi.png',
    minimax: 'images/models/minimax.png',
  })) {
    assert.match(
      content,
      new RegExp(`${provider}:\\s*["']${iconPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`),
      `expected ${provider} to map to ${iconPath}`
    )
  }

  assert.match(
    content,
    /glarity--segmented-item:first-child img/,
    'bridge should target the summary segmented item image only'
  )
})

test('summary model icon files use canonical provider filenames', () => {
  for (const filename of [
    'openai.png',
    'claude.png',
    'gemini.png',
    'qwen.png',
    'zhipu.png',
    'deepseek.webp',
    'kimi.png',
    'minimax.png',
  ]) {
    assert.equal(
      fs.existsSync(path.join(MODEL_ICON_DIR, filename)),
      true,
      `expected ${filename} to exist in images/models`
    )
  }

  assert.equal(
    fs.existsSync(path.join(MODEL_ICON_DIR, 'qwen3.png')),
    false,
    'qwen3.png should be renamed to qwen.png'
  )
  assert.equal(
    fs.existsSync(path.join(MODEL_ICON_DIR, 'zhipu-color.png')),
    false,
    'zhipu-color.png should be renamed to zhipu.png'
  )
})

test('summary panel Gemini label and model use the Google storage provider alias', () => {
  const content = readContentScript()

  assert.match(
    content,
    /GLP_NAMES=\{[^}]*google:\s*['"]Gemini['"][^}]*gemini:\s*['"]Gemini['"]/,
    'summary provider labels should display Gemini for both google and gemini provider keys'
  )

  assert.match(
    content,
    /GLP_PROVIDER_CFG_KEY=\{gemini:\s*['"]google['"]\}/,
    'summary panel should know gemini config is stored under the google provider key'
  )

  assert.match(
    content,
    /glarityPzaProviderKey=GLP_PROVIDER_CFG_KEY\[y\.provider\]\|\|y\.provider/,
    'summary panel should resolve a provider config key before reading the selected model'
  )

  assert.match(
    content,
    /glarityPzaSummaryModel=\(O=y\.configs\[glarityPzaProviderKey\]\)==null\?void 0:O\.model/,
    'Gemini runtime provider should read the model from configs.google instead of configs.gemini'
  )
})

test('summary panel OpenAI API label displays ChatGPT instead of the default fallback', () => {
  const content = readContentScript()

  assert.match(
    content,
    /GLP_NAMES=\{[^}]*openai:\s*['"]ChatGPT['"]/,
    'summary provider labels should display ChatGPT for the openai provider key'
  )
})

test('summary panel Qwen label displays the English brand name only', () => {
  const content = readContentScript()

  assert.match(
    content,
    /GLP_NAMES=\{[^}]*qwen:\s*['"]Qwen['"]/,
    'summary provider labels should display Qwen for the qwen provider key'
  )
  assert.doesNotMatch(
    content,
    /qwen:\s*['"]\u5343\u95ee Qwen['"]/,
    'summary provider labels should not keep the legacy Chinese Qwen prefix'
  )
})
