const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const projectRoot = path.join(__dirname, '..')
const sourceProviderConfigUrl = pathToFileURL(
  path.join(projectRoot, 'src', 'options', 'provider-config.js'),
).href

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

test('DeepSeek default config remains the official non-thinking v4 flash model', async () => {
  const runtime = await import(sourceProviderConfigUrl)

  assert.equal(
    runtime.DEFAULT_PROVIDER_CONFIG_STATE.configs.deepseek.model,
    'deepseek-v4-flash',
  )
})

test('DeepSeek UI/runtime files expose v4 flash choices without v4 pro', () => {
  const files = [
    'api-test.js',
    'content-script.js',
    'youtulong-cache-page.js',
    'youtulong-price-ui.js',
    'background.js',
    'options.js',
  ]

  for (const relativePath of files) {
    const source = readProjectFile(relativePath)

    assert.match(
      source,
      /deepseek-v4-flash/,
      `${relativePath} should reference the active DeepSeek v4 flash model`,
    )
    assert.match(
      source,
      /deepseek-v4-flash_thinking/,
      `${relativePath} should expose the DeepSeek v4 flash thinking alias`,
    )
    assert.doesNotMatch(
      source.replace(/deepseek-v4-flash_thinking/g, ''),
      /deepseek-v4-pro/,
      `${relativePath} should not expose the DeepSeek v4 pro model`,
    )
  }

  const optionsSource = readProjectFile('options.js')
  const contentScriptSource = readProjectFile('content-script.js')

  assert.doesNotMatch(
    optionsSource,
    /value:"deepseek-chat"|label:"deepseek-chat"|children:"deepseek-chat"/,
    'options.js should not expose deepseek-chat as a selectable DeepSeek model',
  )
  assert.doesNotMatch(
    contentScriptSource,
    /\[G0\.deepseek,\[[^\]]*"deepseek-chat"/,
    'content-script.js should not expose deepseek-chat in the DeepSeek model list',
  )
  assert.doesNotMatch(
    readProjectFile('youtulong-price-ui.js'),
    /\{ id: 'deepseek-chat'/,
    'price UI should not list deepseek-chat after the DeepSeek dropdown removes it',
  )
  assert.match(
    optionsSource,
    /value:"deepseek-v4-flash",label:"deepseek-v4-flash",children:"deepseek-v4-flash"/,
    'options.js should display the non-thinking DeepSeek option as deepseek-v4-flash',
  )
  assert.match(
    optionsSource,
    /value:"deepseek-v4-flash_thinking",label:"deepseek-v4-flash_thinking",children:"deepseek-v4-flash_thinking"/,
    'options.js should display the thinking DeepSeek option as deepseek-v4-flash_thinking',
  )
  assert.match(
    optionsSource,
    /key:"deepseek",label:"DeepSeek API"[^]*?placeholder:"model",optionLabelProp:"label",style:\{width:"100%",minWidth:"280px"\}/,
    'options.js should give the DeepSeek model select enough width for full model names',
  )
  assert.match(
    contentScriptSource,
    /\[G0\.deepseek,\["deepseek-v4-flash","deepseek-v4-flash_thinking",KH\]\]/,
    'content-script.js should keep only the two DeepSeek V4 Flash model values in the shared model list',
  )
  assert.match(
    readProjectFile('background.js'),
    /deepseek-chat/,
    'background.js should keep the runtime fallback allow-list aligned with DeepSeek options',
  )
})
