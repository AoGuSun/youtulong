const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const repoRoot = path.join(__dirname, '..')
const optionsSource = fs.readFileSync(path.join(repoRoot, 'options.js'), 'utf8')
const cacheOptionsSource = fs.readFileSync(path.join(repoRoot, 'youtulong-cache-options-ui.js'), 'utf8')

test('options API settings export config uses the YoutuLong filename prefix', () => {
  assert.match(optionsSource, /youtulong-config-/)
  assert.doesNotMatch(optionsSource, /glarity-config-/)
})

test('summary cache export files use the YoutuLong filename prefix', () => {
  assert.match(cacheOptionsSource, /youtulong_cache_/)
  assert.match(cacheOptionsSource, /youtulong_cache_selected_/)
  assert.doesNotMatch(cacheOptionsSource, /glarity_cache_/)
  assert.doesNotMatch(cacheOptionsSource, /glarity_cache_selected_/)
})
