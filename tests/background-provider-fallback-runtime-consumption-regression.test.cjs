const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8',
)

const vbStart = source.indexOf('function VB(l){')
const vbEnd = source.indexOf('function wJ(l){', vbStart)
const vbSource = vbStart >= 0 && vbEnd > vbStart ? source.slice(vbStart, vbEnd) : ''

test('background content-risk fallback resolves the explicit provider2/provider3 chain through the source runtime before the inline fallback remains as L1', () => {
  assert.match(
    vbSource,
    /_gcFallbackRuntime=\(yield _glarityLoadBackgroundRuntime\(\)\)\|\|\{\}/,
    'expected requestGpt content-risk fallback to lazy-load the source runtime before choosing an explicit fallback provider',
  )
  assert.match(
    vbSource,
    /typeof _gcFallbackRuntime\.resolveContentRiskFallbackProviderName=="function"/,
    'expected requestGpt content-risk fallback to guard delegation behind the exported resolveContentRiskFallbackProviderName helper',
  )
  assert.match(
    vbSource,
    /resolveContentRiskFallbackProviderName\(\{provider:_gcProvider,provider2:R\.provider2,provider3:R\.provider3\}\)/,
    'expected requestGpt content-risk fallback to delegate explicit provider chain resolution to the source runtime helper before using the inline fallback',
  )
  assert.match(
    vbSource,
    /\[R\.provider2,R\.provider3\]\.find\(function\(_gcName\)\{return _gcName&&_gcName!==_gcProvider;\}\)/,
    'expected requestGpt content-risk fallback to retain the old explicit provider chain finder as the L1 inline fallback path',
  )
})

test('background content-risk fallback prefers the source compatible provider factory for OpenAI-style vendors while preserving the old inline provider factory as fallback', () => {
  assert.match(
    vbSource,
    /typeof _gcFallbackRuntime\.createCompatibleChatStreamProvider=="function"/,
    'expected requestGpt content-risk fallback to guard the compatible provider bridge behind the exported createCompatibleChatStreamProvider helper',
  )
  assert.match(
    vbSource,
    /createCompatibleChatStreamProvider\(\{providerName:_gcFallbackProviderName,apiKey:_gcFallbackApiKey,model:_gcFallbackModel,apiUrl:_gcFallbackApiUrl,requestStream:tG,defaultMaxTokens:il\}\)/,
    'expected requestGpt content-risk fallback to delegate compatible provider creation to the source runtime bridge first',
  )
  assert.match(
    vbSource,
    /_gcFallbackCustomProvider\.generateAnswer=function\(_gcFallbackRequest\)/,
    'expected requestGpt content-risk fallback to retain the inline compatible provider factory as the L1 fallback path',
  )
})

test('background compatible-provider bundle supports custom api urls and custom DeepSeek model names', () => {
  assert.match(
    vbSource,
    /apiUrl/,
    'expected bundled compatible-provider bootstrap to pass explicit apiUrl into the source runtime bridge',
  )
  assert.match(
    vbSource,
    /thinking:null/,
    'expected bundled inline DeepSeek resolver to omit thinking for arbitrary custom DeepSeek model names',
  )
  assert.match(
    vbSource,
    /deepseek-chat/,
    'expected bundled inline DeepSeek resolver to keep legacy deepseek-chat alias handling',
  )
})
