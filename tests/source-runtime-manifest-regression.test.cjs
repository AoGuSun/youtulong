const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const projectRoot = path.resolve(__dirname, '..')
const renderScript = path.resolve(projectRoot, '..', 'tools', 'sourceify', 'render-runtime-manifest.mjs')
const rootManifestPath = path.join(projectRoot, 'manifest.json')

test('runtime manifest renderer emits a manifest equal to the current root runtime contract', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'glarity-runtime-manifest-'))
  const outputPath = path.join(tempDir, 'manifest.json')

  execFileSync(process.execPath, [renderScript, '--project-root', projectRoot, '--output', outputPath], {
    cwd: path.resolve(projectRoot, '..'),
    stdio: 'pipe',
  })

  const rendered = JSON.parse(fs.readFileSync(outputPath, 'utf8'))
  const rootManifest = JSON.parse(fs.readFileSync(rootManifestPath, 'utf8'))

  assert.deepEqual(rendered, rootManifest)
  assert.equal(rendered.key, rootManifest.key)
  assert.equal(rendered.background.service_worker, 'background.js')
  assert.deepEqual(rendered.content_scripts, rootManifest.content_scripts)
  assert.deepEqual(rendered.web_accessible_resources, rootManifest.web_accessible_resources)
})

test('runtime manifest exposes source runtime bridge modules needed by old owner wrappers', () => {
  const rootManifest = JSON.parse(fs.readFileSync(rootManifestPath, 'utf8'))
  const resources = (rootManifest.web_accessible_resources || [])
    .flatMap((entry) => Array.isArray(entry.resources) ? entry.resources : [])

  assert.ok(
    resources.includes('src/subtitle/runtime.js'),
    'expected manifest web_accessible_resources to expose src/subtitle/runtime.js for content-script bridge imports',
  )
  assert.ok(
    resources.includes('src/cache/runtime.js'),
    'expected manifest web_accessible_resources to expose src/cache/runtime.js for cache-page bridge imports',
  )
  assert.ok(
    resources.includes('src/content-script/runtime.js'),
    'expected manifest web_accessible_resources to expose src/content-script/runtime.js for content-script page runtime bridge imports',
  )
})

test('runtime manifest exposes subtitle page runtime contract in both content scripts and web accessible resources', () => {
  const rootManifest = JSON.parse(fs.readFileSync(rootManifestPath, 'utf8'))
  const allUrlsScript = (rootManifest.content_scripts || []).find((entry) =>
    Array.isArray(entry.matches) && entry.matches.includes('<all_urls>') && Array.isArray(entry.js) && entry.js.includes('content-script.js'),
  )

  assert.ok(allUrlsScript, 'expected to find the default <all_urls> content script chain')

  const jsEntries = allUrlsScript.js
  const subtitleCoreIndex = jsEntries.indexOf('subtitle/subtitle-core.js')
  const subtitleRuntimeIndex = jsEntries.indexOf('subtitle/subtitle-runtime.js')
  const subtitleContentServiceIndex = jsEntries.indexOf('subtitle/subtitle-content-service.js')

  assert.ok(subtitleCoreIndex >= 0, 'expected subtitle/subtitle-core.js to remain in the default content script chain')
  assert.ok(subtitleRuntimeIndex >= 0, 'expected subtitle/subtitle-runtime.js to be added to the default content script chain')
  assert.ok(subtitleContentServiceIndex >= 0, 'expected subtitle/subtitle-content-service.js to remain in the default content script chain')
  assert.ok(
    subtitleCoreIndex < subtitleRuntimeIndex && subtitleRuntimeIndex < subtitleContentServiceIndex,
    'expected subtitle/subtitle-runtime.js to load after subtitle/subtitle-core.js and before subtitle/subtitle-content-service.js',
  )

  const resources = (rootManifest.web_accessible_resources || [])
    .flatMap((entry) => Array.isArray(entry.resources) ? entry.resources : [])

  assert.ok(
    resources.includes('subtitle/subtitle-runtime.js'),
    'expected manifest web_accessible_resources to expose subtitle/subtitle-runtime.js for page-side injection',
  )
})
