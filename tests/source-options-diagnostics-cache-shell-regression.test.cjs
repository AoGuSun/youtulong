const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'diagnostics-cache-shell.js'),
).href

async function loadDiagnosticsCacheShell() {
  return import(moduleUrl)
}

test('source options diagnostics/cache shell helper mounts subtitle diagnostics through the provided global scope bridge', async () => {
  const runtime = await loadDiagnosticsCacheShell()
  const calls = []
  const el = { id: 'glarity-subtitle-diagnostics-mount' }

  const result = runtime.initSubtitleDiagnosticsMount(el, {
    globalScope: {
      GlaritySubtitleDiagnosticsUI: {
        init(node) {
          calls.push(node)
        },
      },
    },
  })

  assert.equal(result.mounted, true)
  assert.equal(result.owner, 'GlaritySubtitleDiagnosticsUI')
  assert.deepEqual(calls, [el])
})

test('source options diagnostics/cache shell helper mounts cache management through the provided global scope bridge', async () => {
  const runtime = await loadDiagnosticsCacheShell()
  const calls = []
  const el = { id: 'glarity-cache-management-mount' }

  const result = runtime.initCacheManagementMount(el, {
    globalScope: {
      GlarityCacheUI: {
        init(node) {
          calls.push(node)
        },
      },
    },
  })

  assert.equal(result.mounted, true)
  assert.equal(result.owner, 'GlarityCacheUI')
  assert.deepEqual(calls, [el])
})

test('source options diagnostics/cache shell helper reports a missing bridge without throwing', async () => {
  const runtime = await loadDiagnosticsCacheShell()
  const result = runtime.initSubtitleDiagnosticsMount({ id: 'missing' }, {
    globalScope: {},
  })

  assert.equal(result.mounted, false)
  assert.equal(result.reason, 'missing_bridge')
})
