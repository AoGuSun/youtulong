const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('options OP-M5 runtime consumption lazy-loads the source options runtime bridge for diagnostics/cache shell handling', () => {
  assert.match(
    source,
    /function _glarityCreateSubtitleDiagnosticsLegacyShell\(/,
    'expected options.js to define a dedicated subtitle diagnostics shell helper for the owner cut',
  )
  assert.match(
    source,
    /function _glarityMountCacheManagement\(/,
    'expected options.js to define a dedicated cache management mount helper for OP-M5',
  )
  assert.match(
    source,
    /_glarityLoadOptionsRuntime\(\)\.then\(function\(_gcOptionsRuntime\)/,
    'expected the OP-M5 mount helpers to lazy-load src/options/runtime.js before delegating shell handling',
  )
})

test('options OP-M5 runtime consumption delegates diagnostics/cache mount handling to the source runtime bridge before keeping legacy fallback as L1', () => {
  assert.match(
    source,
    /createSubtitleDiagnosticsLegacyShell\s*\(\s*\{[^}]*language:/s,
    'expected subtitle diagnostics shell construction to delegate to the source runtime bridge',
  )
  assert.match(
    source,
    /initCacheManagementMount\s*\(\s*el\s*,\s*\{[^}]*globalScope:/s,
    'expected cache management mount to delegate to the source runtime bridge',
  )
  assert.match(
    source,
    /window\.GlaritySubtitleDiagnosticsUI&&window\.GlaritySubtitleDiagnosticsUI\.init\(el\)/,
    'expected legacy subtitle diagnostics mount logic to remain as the L1 fallback',
  )
  assert.doesNotMatch(
    source,
    /function _glarityMountSubtitleDiagnostics\(/,
    'expected the old flat diagnostics mount helper to be converged away from options.js',
  )
  assert.match(
    source,
    /window\.GlarityCacheUI&&window\.GlarityCacheUI\.init\(el\)/,
    'expected legacy cache management mount logic to remain as the L1 fallback',
  )
})

test('options OP-M5 runtime consumption keeps cacheManagement on the existing shell path while subtitleDiagnostics moves to owner-shell state plus bind consumption', () => {
  assert.match(
    source,
    /_gcSubtitleDiagnosticsState\.label/,
    'expected subtitle diagnostics tab label to come from the owner shell state',
  )
  assert.match(
    source,
    /_gcSubtitleDiagnosticsState\.mountId/,
    'expected subtitle diagnostics mount id to come from the owner shell state',
  )
  assert.match(
    source,
    /_gcSubtitleDiagnosticsShell\.bind\(el\)/,
    'expected options.js to let the converged diagnostics owner shell own the bind step',
  )
  assert.match(
    source,
    /_glarityMountCacheManagement\(el\)/,
    'expected cacheManagement to remain on the existing OP-M5 shell path in this cut',
  )
})
