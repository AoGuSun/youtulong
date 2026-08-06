const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const repoRoot = path.resolve(__dirname, '..')
const optionsSource = fs.readFileSync(path.join(repoRoot, 'options.js'), 'utf8')

test('provider API setup helper domains are rendered as safe external links', () => {
  assert.match(
    optionsSource,
    /__youtulongProviderApiDocLinksBound/,
    'options page should install the provider API doc link bridge',
  )

  for (const host of [
    'platform.deepseek.com',
    'dashscope.aliyun.com',
    'platform.moonshot.cn',
    'platform.minimaxi.com',
    'platform.openai.com',
    'aistudio.google.com',
  ]) {
    assert.match(
      optionsSource,
      new RegExp(`host:\\s*['"]${host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`),
      `${host} should be registered as a provider API docs link target`,
    )
    assert.match(
      optionsSource,
      new RegExp(`href:\\s*['"]https://${host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`),
      `${host} should open with an explicit https URL`,
    )
  }

  assert.match(optionsSource, /target",\s*"_blank"/)
  assert.match(optionsSource, /rel",\s*"noopener noreferrer"/)
  assert.match(optionsSource, /#3875F7/, 'provider API docs links should use the requested blue color')
  assert.match(
    optionsSource,
    /glarity--provider-api-doc-option/,
    'provider API docs links should mark the owning radio option for separated click styling',
  )
  assert.match(
    optionsSource,
    /stopImmediatePropagation/,
    'provider API docs links should isolate clicks before the radio label can handle them',
  )
  assert.match(
    optionsSource,
    /chrome\.tabs\.create/,
    'provider API docs links should open through the extension tab API when available',
  )
  assert.match(
    optionsSource,
    /window\.open/,
    'provider API docs links should fall back to opening a new browser page',
  )
})

test('provider API settings highlight DeepSeek as the recommended option', () => {
  assert.match(
    optionsSource,
    /DeepSeek API（推荐）/,
    'expected the DeepSeek API radio option title to include the recommended marker',
  )
  assert.match(
    optionsSource,
    /DeepSeek能够处理更复杂的提示词/,
    'expected the DeepSeek API helper copy to lead with the stronger-prompt recommendation',
  )
  assert.match(
    optionsSource,
    /DeepSeek能够处理更复杂的提示词[\s\S]*?使用 DeepSeek API，需要在 platform\.deepseek\.com 申请 API Key/,
    'expected the DeepSeek recommendation helper to keep the existing API key application copy below it',
  )
})
