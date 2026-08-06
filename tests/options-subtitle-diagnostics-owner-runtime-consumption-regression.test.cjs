const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('options subtitle diagnostics owner consumption lazy-loads the source runtime bridge before delegating shell creation', () => {
  assert.match(
    source,
    /_glarityLoadOptionsRuntime\(\)\.then\(function\(_gcOptionsRuntime\)/,
    'expected options.js to lazy-load src/options/runtime.js before delegating subtitle diagnostics owner shell creation',
  )
  assert.match(
    source,
    /createSubtitleDiagnosticsLegacyShell\s*\(\s*\{[^}]*language:/s,
    'expected options.js to delegate subtitle diagnostics shell construction to the source runtime bridge',
  )
})

test('options subtitle diagnostics owner consumption keeps the legacy UI bridge as L1 fallback while converging away the old flat mount helper', () => {
  assert.match(
    source,
    /window\.GlaritySubtitleDiagnosticsUI&&window\.GlaritySubtitleDiagnosticsUI\.init\(el\)/,
    'expected the legacy subtitle diagnostics UI bridge to remain as the L1 fallback contract',
  )
  assert.match(
    source,
    /tabKey:"subtitleDiagnostics"/,
    'expected the legacy tab key contract to remain unchanged',
  )
  assert.match(
    source,
    /mountId:"glarity-subtitle-diagnostics-mount"/,
    'expected the legacy diagnostics mount id contract to remain unchanged',
  )
  assert.doesNotMatch(
    source,
    /function _glarityMountSubtitleDiagnostics\(/,
    'expected the old flat diagnostics mount helper to be converged away from options.js',
  )
})
