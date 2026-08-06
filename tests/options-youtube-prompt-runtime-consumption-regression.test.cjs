const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('options second-cut runtime consumption lazy-loads the source options runtime bridge', () => {
  assert.match(
    source,
    /import\s*\(\s*chrome\.runtime\.getURL\('src\/options\/runtime\.js'\)\s*\)/,
    'expected options.js to lazy-load the source options runtime bridge from src/options/runtime.js',
  )
})

test('options second-cut runtime consumption delegates youtube prompt initialization normalization to the runtime bridge', () => {
  assert.match(
    source,
    /normalizeYouTubePromptState\s*\(\s*d1\s*,\s*\{/,
    'expected options initialization to delegate youtube prompt normalization to the source runtime bridge',
  )
})

test('options second-cut runtime consumption delegates youtube prompt patch building to the runtime bridge', () => {
  assert.match(
    source,
    /buildYouTubePromptPatch\s*\(\s*\{/,
    'expected options.js to delegate youtube prompt patch calculation to the source runtime bridge',
  )
})
