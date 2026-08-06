const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const optionsSource = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('options provider settings remove the legacy backup-api UI while preserving the provider2/provider3 fallback state contract', () => {
  assert.doesNotMatch(
    optionsSource,
    /备选 API 配置|摘要面板三栏各自使用的 API/,
    'expected the legacy backup-api configuration block to be removed from the API settings page',
  )
  assert.doesNotMatch(
    optionsSource,
    /M2=D2\(|M2M=D2\(|M3=D2\(|M3M=D2\(/,
    'expected the legacy provider2/provider3 UI-only save handlers to be removed from options.js',
  )
  assert.doesNotMatch(
    optionsSource,
    /provider2Model:""|provider3Model:""/,
    'expected options.js to stop carrying the removed provider2/provider3 model settings defaults',
  )
  assert.match(
    optionsSource,
    /gH=\{provider:"glarity",provider2:"deepseek",provider3:"",configs:/,
    'expected the provider2/provider3 fallback state contract to remain intact after the UI cleanup',
  )
})
