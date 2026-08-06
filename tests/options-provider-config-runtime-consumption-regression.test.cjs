const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('options OP-M3 runtime consumption delegates provider/config read normalization to the source runtime bridge before the inline fallback remains as L1', () => {
  assert.match(
    source,
    /normalizeProviderConfigState\s*\(\s*l\s*,\s*\{[^}]*hydrateOpenAiSummaryConfig:\s*!t[^}]*resolveOpenAiSummaryConfig:\s*Ur[^}]*defaults:\s*gH/s,
    'expected ft() to delegate provider/config normalization to the source runtime bridge with the current openai hydration semantics',
  )
  assert.match(
    source,
    /AB\(gH,l\)/,
    'expected the legacy AB(gH,l) merge to remain inside the L1 fallback',
  )
})

test('options OP-M3 runtime consumption delegates provider/config save patch calculation to the source runtime bridge before the legacy setProviderConfigs fallback remains', () => {
  assert.match(
    source,
    /buildProviderConfigPatch\s*\(\s*e\s*,\s*\{[^}]*defaults:\s*gH/s,
    'expected the provider store setter to normalize save patches through the source runtime bridge before persisting configs',
  )
  assert.match(
    source,
    /Uy\(_gcProviderPatch\),t\(\{providerConfigs:_gcProviderPatch\}\)/,
    'expected the runtime-built provider patch to be persisted and reflected into the zustand store state',
  )
})

test('options OP-M3 runtime consumption exposes provider request url helpers and custom model support in the bundle', () => {
  assert.match(
    source,
    /resolveProviderRequestUrl/,
    'expected options.js to consume resolveProviderRequestUrl from the source runtime bridge or inline fallback',
  )
  assert.match(
    source,
    /buildProviderRequestUrlPatch/,
    'expected options.js to consume buildProviderRequestUrlPatch from the source runtime bridge or inline fallback',
  )
  assert.match(
    source,
    /customModels/,
    'expected options.js to preserve provider customModels in the bundled runtime',
  )
})

test('options OP-M3 inline provider/config fallback migrates legacy DeepSeek chat selections to v4 flash', () => {
  assert.match(
    source,
    /function _glarityNormalizeLegacyDeepSeekProviderConfig\(t\)\{[^}]*deepseek-chat[^}]*deepseek-v4-flash/s,
    'expected options.js to keep an inline fallback normalizer for old DeepSeek chat settings',
  )
  assert.match(
    source,
    /return _glarityNormalizeLegacyDeepSeekProviderConfig\(AB\(gH,l\)\)/,
    'expected ft() inline fallback to normalize old DeepSeek chat settings after merging defaults',
  )
  assert.match(
    source,
    /:_glarityNormalizeLegacyDeepSeekProviderConfig\(e\);Uy\(_gcProviderPatch\)/,
    'expected setProviderConfigs fallback to normalize old DeepSeek chat settings before saving',
  )
})
