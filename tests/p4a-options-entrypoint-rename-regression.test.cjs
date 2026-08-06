const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.join(__dirname, '..')

const p4aMappings = [
  {
    oldFile: 'glarity-price-ui.js',
    newFile: 'youtulong-price-ui.js',
    implementationMarker: /DEFAULT_MODELS/,
    legacyWrapperRemoved: true,
  },
  {
    oldFile: 'glarity-cache-options-ui.js',
    newFile: 'youtulong-cache-options-ui.js',
    implementationMarker: /buildPromptBridgeExportPayload/,
    legacyWrapperRemoved: true,
  },
  {
    oldFile: 'glarity-subtitle-diagnostics-ui.js',
    newFile: 'youtulong-subtitle-diagnostics-ui.js',
    implementationMarker: /getRecentEligibleSubtitleDiagAggregate/,
    legacyWrapperRemoved: true,
  },
]

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

function scriptSources(html) {
  return [...html.matchAll(/<script\s+src="([^"]+)"><\/script>/g)].map((match) => match[1])
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

test('P4-A options page keeps youtulong options UI entries in the current script order', () => {
  const sources = scriptSources(readProjectFile('options.html'))

  assert.deepEqual(sources, [
    'offline-patch.js',
    'youtulong-cache.js',
    'youtulong-cache-options-ui.js',
    'youtulong-subtitle-diagnostics-ui.js',
    'options.js',
    'api-test.js',
    'youtulong-price-ui.js',
  ])

  for (const { oldFile, newFile } of p4aMappings) {
    assert.ok(sources.includes(newFile), `expected options.html to load ${newFile}`)
    assert.ok(!sources.includes(oldFile), `expected options.html to stop loading ${oldFile}`)
  }
})

test('P4-A legacy glarity options UI files follow the current P4-D compatibility policy', () => {
  for (const { oldFile, newFile, implementationMarker, legacyWrapperRemoved } of p4aMappings) {
    const newPath = path.join(projectRoot, newFile)
    const oldPath = path.join(projectRoot, oldFile)

    assert.ok(fs.existsSync(newPath), `expected new primary entry ${newFile} to exist`)

    if (legacyWrapperRemoved) {
      assert.ok(!fs.existsSync(oldPath), `expected P4-D to remove legacy wrapper ${oldFile}`)
      continue
    }

    const oldSource = readProjectFile(oldFile)

    assert.match(
      oldSource,
      new RegExp(escapeRegExp(newFile)),
      `expected ${oldFile} to delegate to ${newFile}`,
    )
    assert.match(
      oldSource,
      /document\.write|createElement\('script'\)/,
      `expected ${oldFile} to load the new primary entry as a script wrapper`,
    )
    assert.doesNotMatch(
      oldSource,
      implementationMarker,
      `expected ${oldFile} to no longer carry the full implementation body`,
    )
  }
})

test('P4-A runtime build ships only currently retained legacy options UI wrappers', () => {
  const buildSource = readProjectFile('build.mjs')

  assert.match(
    buildSource,
    /runtimeCompatibilityWrapperAssets/,
    'expected runtime build to keep an explicit compatibility wrapper asset list',
  )

  for (const { oldFile, legacyWrapperRemoved } of p4aMappings) {
    const assertion = legacyWrapperRemoved ? assert.doesNotMatch : assert.match
    assertion(
      buildSource,
      new RegExp(escapeRegExp(`'${oldFile}'`)),
      legacyWrapperRemoved
        ? `expected runtime build to stop shipping removed wrapper ${oldFile}`
        : `expected runtime build to keep shipping ${oldFile} for old entry compatibility`,
    )
  }
})
