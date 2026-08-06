const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

test('content-script first-cut page runtime consumption lazy-loads the source runtime bridge', () => {
  assert.match(
    source,
    /import\s*\(\s*chrome\.runtime\.getURL\('src\/content-script\/runtime\.js'\)\s*\)/,
    'expected old content-script to lazy-load src/content-script/runtime.js for the page runtime first cut',
  )
})

test('content-script first-cut page runtime consumption prefers the source runtime bridge before falling back to the inline bridge factory', () => {
  assert.match(
    source,
    /function _glarityGetLegacyPageRuntimeBridgeFactory\(\)\{return function\(e\)\{/,
    'expected content-script to keep the old inline page runtime bridge as the L1 fallback path',
  )
  assert.match(
    source,
    /function _glarityGetPageRuntimeBridgeFactory\(\)\{let [a-zA-Z0-9_$]+=_glarityGetSourceContentScriptRuntimeSync\(\);return [a-zA-Z0-9_$]+&&typeof [a-zA-Z0-9_$]+\.createPageRuntimeBridge=="function"\?[a-zA-Z0-9_$]+\.createPageRuntimeBridge:_glarityGetLegacyPageRuntimeBridgeFactory\(\)\}/,
    'expected content-script to prefer the source runtime bridge factory when it is available',
  )
  assert.match(
    source,
    /var __glarityCreatePageRuntimeBridge=e=>\{void _glarityLoadSourceContentScriptRuntime\(\);return _glarityGetPageRuntimeBridgeFactory\(\)\(e\)\}/,
    'expected content-script page runtime bridge entrypoint to lazy-load the source runtime while preserving synchronous fallback behavior',
  )
})
