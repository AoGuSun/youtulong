const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.join(__dirname, '..')
const oldFile = 'glarity-subtitle-diagnostics-inline.js'
const newFile = 'youtulong-subtitle-diagnostics-inline.js'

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

test('P4-B manifests use youtulong inline diagnostics with the current cache script entries', () => {
  for (const manifestPath of ['manifest.json', 'src/manifest.runtime.json']) {
    const scripts = allContentScriptJs(readJson(manifestPath))

    assert.ok(scripts.includes('youtulong-cache.js'), `${manifestPath} should allow P4-C1 cache core rename after P4-B`)
    assert.ok(!scripts.includes('glarity-cache.js'), `${manifestPath} should stop loading old cache core after P4-C1`)
    assert.ok(scripts.includes('youtulong-cache-page.js'), `${manifestPath} should allow P4-C2 cache page rename after P4-B`)
    assert.ok(!scripts.includes('glarity-cache-page.js'), `${manifestPath} should stop loading old cache page after P4-C2`)
    assert.ok(scripts.includes(newFile), `${manifestPath} should load ${newFile}`)
    assert.ok(!scripts.includes(oldFile), `${manifestPath} should stop loading ${oldFile}`)
  }
})

test('P4-D4 removes the legacy inline diagnostics wrapper while keeping the primary entry', () => {
  const oldPath = path.join(projectRoot, oldFile)
  const newPath = path.join(projectRoot, newFile)

  assert.ok(fs.existsSync(newPath), `expected new primary entry ${newFile} to exist`)
  assert.ok(!fs.existsSync(oldPath), `expected P4-D4 to remove legacy wrapper ${oldFile}`)
})
