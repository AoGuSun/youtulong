const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.join(__dirname, '..')
const oldFile = 'glarity-cache.js'
const newFile = 'youtulong-cache.js'

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

function readJson(relativePath) {
  return JSON.parse(readProjectFile(relativePath))
}

function scriptSources(html) {
  return [...html.matchAll(/<script\s+src="([^"]+)"><\/script>/g)].map((match) => match[1])
}

function allContentScriptJs(manifest) {
  return (manifest.content_scripts || []).flatMap((group) => group.js || [])
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

test('P4-C1 options, manifests, and background keep youtulong cache core after later cache page rename', () => {
  const optionsScripts = scriptSources(readProjectFile('options.html'))
  assert.ok(optionsScripts.includes(newFile), `expected options.html to load ${newFile}`)
  assert.ok(!optionsScripts.includes(oldFile), `expected options.html to stop loading ${oldFile}`)

  for (const manifestPath of ['manifest.json', 'src/manifest.runtime.json']) {
    const scripts = allContentScriptJs(readJson(manifestPath))

    assert.ok(scripts.includes(newFile), `${manifestPath} should load ${newFile}`)
    assert.ok(!scripts.includes(oldFile), `${manifestPath} should stop loading ${oldFile}`)
    assert.ok(scripts.includes('youtulong-cache-page.js'), `${manifestPath} should allow P4-C2 cache page rename after P4-C1`)
    assert.ok(!scripts.includes('glarity-cache-page.js'), `${manifestPath} should stop loading old cache page after P4-C2`)
  }

  const backgroundSource = readProjectFile('background.js')
  assert.match(
    backgroundSource,
    /importScripts\('youtulong-cache\.js'\)/,
    'expected background.js to import the new cache core entry',
  )
  assert.doesNotMatch(
    backgroundSource,
    /importScripts\('glarity-cache\.js'\)/,
    'expected background.js to stop importing the old cache core entry directly',
  )
})

test('P4-D5 removes the legacy cache core wrapper and internal cache protocol names stay unchanged', () => {
  const oldPath = path.join(projectRoot, oldFile)
  const newSource = readProjectFile(newFile)
  const newPath = path.join(projectRoot, newFile)

  assert.ok(fs.existsSync(newPath), `expected new primary entry ${newFile} to exist`)
  assert.ok(!fs.existsSync(oldPath), `expected P4-D5 to remove legacy wrapper ${oldFile}`)
  assert.match(newSource, /const GlarityCache = \{/, 'expected the public cache global name to stay unchanged for compatibility')
  assert.match(newSource, /module\.exports = GlarityCache/, 'expected the CommonJS cache export name to stay unchanged')
  assert.match(newSource, /global\.GlarityCache = GlarityCache/, 'expected the browser cache global name to stay unchanged')
  assert.match(newSource, /glarity_cache/, 'expected the IndexedDB/cache DB name to stay unchanged in P4-C1')
})
