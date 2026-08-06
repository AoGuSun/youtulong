const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)
const optionsCss = fs.readFileSync(
  path.join(__dirname, '..', 'options.css'),
  'utf8',
)

test('options import experience owner consumption lazy-loads the source runtime bridge before delegating the converged legacy shell adapter', () => {
  assert.match(
    source,
    /createImportExperienceLegacyShell\s*\(\s*res\s*,\s*\{[\s\S]*globalScope:/s,
    'expected options.js to delegate the import experience legacy shell adapter construction to the source runtime bridge',
  )
  assert.match(
    source,
    /\.bind\s*\(\s*\{[\s\S]*overlay[\s\S]*modal/s,
    'expected options.js to let the converged legacy shell adapter own the final overlay binding step',
  )
})

test('options import experience owner consumption keeps the legacy first-open prompt shell as L1 fallback while dropping the old flat helper wrappers', () => {
  assert.match(
    source,
    /glarityImportPromptShown_v1_1_9/,
    'expected the legacy first-open prompt storage key to remain as the L1 fallback contract',
  )
  assert.match(
    source,
    /window\.GlarityOpenImportConfig&&window\.GlarityOpenImportConfig\(\)/,
    'expected the legacy import entry trigger to remain as the L1 fallback contract',
  )
  assert.match(
    source,
    /glarity--import-modal-mask/,
    'expected the legacy import overlay class contract to remain as the L1 fallback',
  )
  assert.match(
    source,
    /推荐：DeepSeek API/,
    'expected the first-open import prompt to recommend DeepSeek API',
  )
  assert.match(
    source,
    /DeepSeek 能够处理更复杂的提示词，成本友好。强烈推荐使用 DeepSeek API！/,
    'expected the first-open import prompt to include the accepted DeepSeek recommendation copy',
  )
  assert.match(
    optionsCss,
    /glarity--import-modal-recommendation/,
    'expected the first-open DeepSeek recommendation block to have dedicated modal layout styling',
  )
  assert.doesNotMatch(
    source,
    /function _glarityBuildFirstOpenImportPromptState\(/,
    'expected the first-open prompt state wrapper to be converged away from options.js',
  )
  assert.doesNotMatch(
    source,
    /function _glarityCreateFirstOpenImportPromptController\(/,
    'expected the first-open prompt controller wrapper to be converged away from options.js',
  )
  assert.doesNotMatch(
    source,
    /function _glarityBuildImportExperienceOwnerState\(/,
    'expected the import experience state wrapper to be converged away from options.js',
  )
  assert.doesNotMatch(
    source,
    /function _glarityAttachImportExperienceOwnerBehavior\(/,
    'expected the import experience binding wrapper to be converged away from options.js',
  )
})
