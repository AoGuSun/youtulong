const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

test('content-script third-cut session adapter lets legacy bundle prefer source runtime helpers', () => {
  assert.match(
    source,
    /function _glarityGetSummarySessionStateResolver\(\)\{let e=_glarityGetSourceContentScriptRuntimeSync\(\);return e&&typeof e\.resolveSummarySessionState=="function"\?e\.resolveSummarySessionState:/,
    'expected summary session state resolver to prefer source runtime before falling back inline',
  )
  assert.match(
    source,
    /function _glarityGetSummarySessionAdapterFactory\(\)\{let e=_glarityGetSourceContentScriptRuntimeSync\(\);return e&&typeof e\.createSummarySessionAdapter=="function"\?e\.createSummarySessionAdapter:/,
    'expected summary session adapter factory to prefer source runtime before falling back inline',
  )
  assert.match(
    source,
    /function _glarityGetQaSessionAdapterFactory\(\)\{let e=_glarityGetSourceContentScriptRuntimeSync\(\);return e&&typeof e\.createQaSessionAdapter=="function"\?e\.createQaSessionAdapter:/,
    'expected qa session adapter factory to prefer source runtime before falling back inline',
  )
  assert.match(
    source,
    /var __glarityCreateSummarySessionAdapter=e=>\{void _glarityLoadSourceContentScriptRuntime\(\);return _glarityGetSummarySessionAdapterFactory\(\)\(e\)\}/,
    'expected summary session adapter entrypoint to lazy-load source runtime and delegate through the source factory',
  )
  assert.match(
    source,
    /var __glarityCreateQaSessionAdapter=e=>\{void _glarityLoadSourceContentScriptRuntime\(\);return _glarityGetQaSessionAdapterFactory\(\)\(e\)\}/,
    'expected qa session adapter entrypoint to lazy-load source runtime and delegate through the source factory',
  )
})
