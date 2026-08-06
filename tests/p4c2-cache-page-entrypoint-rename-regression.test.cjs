const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.join(__dirname, '..')
const oldFile = 'glarity-cache-page.js'
const newFile = 'youtulong-cache-page.js'

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

function readJson(relativePath) {
  return JSON.parse(readProjectFile(relativePath))
}

function allContentScriptJs(manifest) {
  return (manifest.content_scripts || []).flatMap((group) => group.js || [])
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

test('P4-C2 manifests use youtulong cache page while keeping cache core on the P4-C1 entry', () => {
  for (const manifestPath of ['manifest.json', 'src/manifest.runtime.json']) {
    const scripts = allContentScriptJs(readJson(manifestPath))

    assert.ok(scripts.includes('youtulong-cache.js'), `${manifestPath} should keep the P4-C1 cache core entry`)
    assert.ok(!scripts.includes('glarity-cache.js'), `${manifestPath} should not regress to the old cache core entry`)
    assert.ok(scripts.includes(newFile), `${manifestPath} should load ${newFile}`)
    assert.ok(!scripts.includes(oldFile), `${manifestPath} should stop loading ${oldFile}`)
  }
})

test('P4-D6 removes the legacy cache page wrapper and page behavior markers stay in the new primary file', () => {
  const oldPath = path.join(projectRoot, oldFile)
  const newSource = readProjectFile(newFile)
  const newPath = path.join(projectRoot, newFile)

  assert.ok(fs.existsSync(newPath), `expected new primary entry ${newFile} to exist`)
  assert.ok(!fs.existsSync(oldPath), `expected P4-D6 to remove legacy wrapper ${oldFile}`)
  assert.match(
    newSource,
    /window\.addEventListener\('yt-navigate-finish'/,
    'expected the new primary cache page entry to keep YouTube SPA navigation handling',
  )
  assert.match(
    newSource,
    /window\.GlarityCache/,
    'expected the new primary cache page entry to keep using the existing cache global',
  )
  assert.match(
    newSource,
    /__glarityPanelHeightDiag__/,
    'expected the new primary cache page entry to keep existing diagnostics storage names',
  )
})
