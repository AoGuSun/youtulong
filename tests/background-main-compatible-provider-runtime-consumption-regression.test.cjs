const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8',
)

const vbStart = source.indexOf('function VB(l){')
const vbEnd = source.indexOf('let E=TI()', vbStart)
const providerSource = vbStart >= 0 && vbEnd > vbStart ? source.slice(vbStart, vbEnd) : ''

test('background main compatible provider branch prefers source runtime helper before inline factory remains as L1', () => {
  assert.match(
    providerSource,
    /_gcProviderRuntime=\(yield _glarityLoadBackgroundRuntime\(\)\)\|\|\{\}/,
    'expected the main compatible-provider branch to lazy-load the source runtime before building an inline provider',
  )
  assert.match(
    providerSource,
    /typeof _gcProviderRuntime\.createCompatibleChatStreamProvider=="function"\?_gcProviderRuntime\.createCompatibleChatStreamProvider\(\{providerName:n,apiKey:_Jc,model:_sc,apiUrl:_apiUrl,requestStream:tG,defaultMaxTokens:il\}\):null/,
    'expected the main compatible-provider branch to prefer the source createCompatibleChatStreamProvider helper with explicit apiUrl support',
  )
  assert.match(
    providerSource,
    /if\(_gcCompatibleProvider\)Al=_gcCompatibleProvider;else\{/,
    'expected the main compatible-provider branch to keep the old inline factory as L1 fallback',
  )
  assert.match(
    providerSource,
    /let _Uc=\{tasks:\{\}\};/,
    'expected the old inline compatible-provider factory to remain present as the L1 fallback path',
  )
})
