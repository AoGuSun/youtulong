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

test('background requestGpt legacy provider bootstrap prefers source runtime helper before inline fallback remains as L1', () => {
  assert.match(
    vbSource,
    /_gcBootstrapRuntime=\(yield _glarityLoadBackgroundRuntime\(\)\)\|\|\{\}/,
    'expected requestGpt legacy bootstrap seam to lazy-load background runtime before entering the source bootstrap adapter',
  )
  assert.match(
    vbSource,
    /typeof _gcBootstrapRuntime\.createLegacyProviderBootstrapAdapter=="function"/,
    'expected requestGpt legacy bootstrap seam to guard source delegation behind createLegacyProviderBootstrapAdapter',
  )
  assert.match(
    vbSource,
    /createLegacyProviderBootstrapAdapter\(\{providerName:n,storageResult:R,fpId:b,summaryContentName:F\.name/,
    'expected requestGpt legacy bootstrap seam to pass provider name, storage result, fpId, and summary name into the source bootstrap adapter',
  )
})

test('background requestGpt legacy provider bootstrap keeps the original inline provider branches as L1 fallback', () => {
  assert.match(vbSource, /if\(n==="glarity"\)\{/, 'expected inline glarity bootstrap branch to remain')
  assert.match(vbSource, /else if\(n==="chatgpt"\)/, 'expected inline chatgpt bootstrap branch to remain')
  assert.match(vbSource, /else if\(n==="openai"\)\{/, 'expected inline openai bootstrap branch to remain')
  assert.match(vbSource, /else if\(n==="azure"\)\{/, 'expected inline azure bootstrap branch to remain')
  assert.match(vbSource, /else if\(n==="google"\)\{/, 'expected inline google bootstrap branch to remain')
  assert.match(vbSource, /else if\(n==="claudeWeb"\)/, 'expected inline claudeWeb bootstrap branch to remain')
})
