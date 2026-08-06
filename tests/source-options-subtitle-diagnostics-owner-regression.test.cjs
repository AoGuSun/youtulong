const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'options', 'subtitle-diagnostics-owner.js'),
).href

async function loadSubtitleDiagnosticsOwner() {
  return import(moduleUrl)
}

test('source options subtitle diagnostics owner helper builds the minimal shell state without changing the legacy tab contract', async () => {
  const runtime = await loadSubtitleDiagnosticsOwner()

  assert.deepEqual(runtime.buildSubtitleDiagnosticsOwnerState({ language: 'zh-TW' }), {
    tabKey: 'subtitleDiagnostics',
    icon: '📈',
    label: '數據面板',
    mountId: 'glarity-subtitle-diagnostics-mount',
  })

  assert.deepEqual(runtime.buildSubtitleDiagnosticsOwnerState({ language: 'en' }), {
    tabKey: 'subtitleDiagnostics',
    icon: '📈',
    label: 'Data Panel',
    mountId: 'glarity-subtitle-diagnostics-mount',
  })

  assert.deepEqual(
    runtime.buildSubtitleDiagnosticsOwnerState({
      language: 'en',
      globalScope: {
        chrome: {
          i18n: {
            getMessage(key) {
              return key === 'option_nav_data_panel' ? 'Data Panel from i18n' : ''
            },
          },
        },
      },
    }),
    {
      tabKey: 'subtitleDiagnostics',
      icon: '📈',
      label: 'Data Panel from i18n',
      mountId: 'glarity-subtitle-diagnostics-mount',
    },
  )
})

test('source options subtitle diagnostics owner helper converges shell state and bind entry into one legacy shell adapter', async () => {
  const runtime = await loadSubtitleDiagnosticsOwner()
  const calls = []
  const el = { id: 'glarity-subtitle-diagnostics-mount' }

  const shell = runtime.createSubtitleDiagnosticsLegacyShell(
    { language: 'zh-TW' },
    {
      globalScope: {
        GlaritySubtitleDiagnosticsUI: {
          init(node) {
            calls.push(node)
          },
        },
      },
    },
  )

  assert.deepEqual(shell.state, {
    tabKey: 'subtitleDiagnostics',
    icon: '📈',
    label: '數據面板',
    mountId: 'glarity-subtitle-diagnostics-mount',
  })
  assert.equal(typeof shell.bind, 'function')
  assert.deepEqual(shell.bind(el), {
    mounted: true,
    owner: 'GlaritySubtitleDiagnosticsUI',
  })
  assert.deepEqual(calls, [el])
})

test('source options subtitle diagnostics owner helper reports a missing bridge without throwing', async () => {
  const runtime = await loadSubtitleDiagnosticsOwner()
  const shell = runtime.createSubtitleDiagnosticsLegacyShell({ language: 'en' }, {
    globalScope: {},
  })

  assert.deepEqual(shell.bind({ id: 'missing' }), {
    mounted: false,
    reason: 'missing_bridge',
  })
})
