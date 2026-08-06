const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('options first-open import prompt consumption is now mediated by the converged import experience legacy shell adapter', () => {
  assert.match(
    source,
    /createImportExperienceLegacyShell\s*\(\s*res\s*,\s*\{[\s\S]*globalScope:/s,
    'expected options.js to mediate the first-open prompt path through the converged import experience legacy shell adapter',
  )
  assert.match(
    source,
    /\.bind\s*\(\s*\{[\s\S]*overlay[\s\S]*modal/s,
    'expected options.js to keep delegating overlay control through the converged shell adapter bind step',
  )
})

test('options first-open import prompt consumption keeps the legacy inline decision and import trigger as L1 fallback', () => {
  assert.match(
    source,
    /shouldShow:!\([^)]*glarityImportPromptShown_v1_1_9/,
    'expected the legacy first-open prompt visibility decision to remain as the L1 fallback inside the converged shell adapter',
  )
  assert.match(
    source,
    /window\.GlarityOpenImportConfig&&window\.GlarityOpenImportConfig\(\)/,
    'expected the legacy inline import entry trigger to remain as the L1 fallback',
  )
  assert.doesNotMatch(
    source,
    /function _glarityBuildFirstOpenImportPromptState\(/,
    'expected the direct first-open prompt wrapper to be removed from options.js after convergence',
  )
  assert.doesNotMatch(
    source,
    /function _glarityCreateFirstOpenImportPromptController\(/,
    'expected the direct first-open prompt controller wrapper to be removed from options.js after convergence',
  )
})
