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

test('DeepSeek default config uses the official deepseek-flash name', async () => {
  const runtime = await import(sourceProviderConfigUrl)

  assert.equal(
    runtime.DEFAULT_PROVIDER_CONFIG_STATE.configs.deepseek.model,
    'deepseek-flash',
  )
})

test('DeepSeek UI lists offer only the official flash names while runtime keeps legacy aliases', () => {
  // UI 列表：只提供官方新名（旧名从下拉/价格表移除）
  const uiFiles = [
    'options.js',
    'content-script.js',
    'youtulong-cache-page.js',
    'youtulong-price-ui.js',
  ]

  for (const relativePath of uiFiles) {
    const source = readProjectFile(relativePath)

    assert.match(
      source,
      /deepseek-flash/,
      `${relativePath} should expose the official deepseek-flash model name`,
    )
    assert.doesNotMatch(
      source,
      /deepseek-v4-pro/,
      `${relativePath} should not expose the DeepSeek v4 pro model`,
    )
  }

  // 价格表 / 侧边栏列表里不应再出现旧名
  for (const relativePath of ['youtulong-cache-page.js', 'youtulong-price-ui.js', 'content-script.js']) {
    assert.doesNotMatch(
      readProjectFile(relativePath),
      /deepseek-v4-flash/,
      `${relativePath} should no longer list the legacy deepseek-v4-flash name`,
    )
  }

  // options.js 的下拉项不得再用旧名做 value/label（默认值、历史迁移逻辑允许保留旧名）
  const optionsSource = readProjectFile('options.js')
  assert.doesNotMatch(
    optionsSource,
    /value:"deepseek-v4-flash"|label:"deepseek-v4-flash"/,
    'options.js should not offer a legacy deepseek-v4-flash option',
  )
  assert.match(
    optionsSource,
    /（旧名，当前使用）/,
    'options.js should render a current-value fallback entry when a saved config still holds a legacy name',
  )

  // 运行时归一化：仍必须认识旧名（兼容已保存/分享的配置）
  for (const relativePath of ['background.js', 'api-test.js']) {
    const source = readProjectFile(relativePath)

    assert.match(
      source,
      /deepseek-flash/,
      `${relativePath} should resolve the official deepseek-flash name`,
    )
    assert.match(
      source,
      /deepseek-v4-flash/,
      `${relativePath} should keep accepting the legacy deepseek-v4-flash alias`,
    )
    assert.match(
      source,
      /deepseek-v4-flash_thinking/,
      `${relativePath} should keep accepting the legacy deepseek-v4-flash_thinking alias`,
    )
    assert.doesNotMatch(
      source.replace(/deepseek-v4-flash_thinking/g, ''),
      /deepseek-v4-pro/,
      `${relativePath} should not expose the DeepSeek v4 pro model`,
    )
  }

  assert.doesNotMatch(
    optionsSource,
    /value:"deepseek-chat"|label:"deepseek-chat"|children:"deepseek-chat"/,
    'options.js should not expose deepseek-chat as a selectable DeepSeek model',
  )
  assert.doesNotMatch(
    readProjectFile('content-script.js'),
    /\[G0\.deepseek,\[[^\]]*"deepseek-chat"/,
    'content-script.js should not expose deepseek-chat in the DeepSeek model list',
  )
  assert.doesNotMatch(
    readProjectFile('youtulong-price-ui.js'),
    /\{ id: 'deepseek-chat'/,
    'price UI should not list deepseek-chat',
  )

  assert.match(
    optionsSource,
    /value:"deepseek-flash",label:"deepseek-flash",children:"deepseek-flash"/,
    'options.js should display the non-thinking DeepSeek option as deepseek-flash',
  )
  assert.match(
    optionsSource,
    /value:"deepseek-flash_thinking",label:"deepseek-flash_thinking",children:"deepseek-flash_thinking"/,
    'options.js should display the thinking DeepSeek option as deepseek-flash_thinking',
  )
  assert.match(
    optionsSource,
    /key:"deepseek",label:"DeepSeek API"[^]*?placeholder:"model",optionLabelProp:"label",style:\{width:"100%",minWidth:"280px"\}/,
    'options.js should give the DeepSeek model select enough width for full model names',
  )
  assert.match(
    readProjectFile('content-script.js'),
    /\[G0\.deepseek,\["deepseek-flash","deepseek-flash_thinking",KH\]\]/,
    'content-script.js shared model list should offer only the official flash names plus the custom sentinel',
  )
  assert.match(
    readProjectFile('background.js'),
    /deepseek-chat/,
    'background.js should keep the runtime fallback allow-list aligned with DeepSeek options',
  )
})
