const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const projectRoot = path.resolve(__dirname, '..')
const buildScript = path.join(projectRoot, 'build.mjs')
const rootManifestPath = path.join(projectRoot, 'manifest.json')

const requiredRuntimeAssets = [
  'background.js',
  'content-script.css',
  'content-script.js',
  'options.html',
  'options.js',
  'options.css',
  'subtitle/injector.js',
  'subtitle/inject.js',
  'subtitle/subtitle-core.js',
  'subtitle/subtitle-runtime.js',
  'subtitle/subtitle-content-service.js',
  'langchainModules.js',
  'offline-patch.js',
  'youtulong-cache.js',
  'youtulong-cache-page.js',
  'youtulong-cache-options-ui.js',
  'youtulong-subtitle-diagnostics-ui.js',
  'youtulong-price-ui.js',
  'youtulong-subtitle-diagnostics-inline.js',
  'api-test.js',
  'src/background/runtime.js',
  'src/cache/runtime.js',
  'src/content-script/runtime.js',
  'src/options/runtime.js',
  'src/subtitle/runtime.js',
  '_locales/zh_CN/messages.json',
  'images/logo/logo-16.png',
  'images/logo/logo-32.png',
  'images/logo/logo-48.png',
  'images/logo/logo-128.png',
]

test('runtime build emits a package that covers the current default runtime contract', () => {
  const tempOutdir = fs.mkdtempSync(path.join(os.tmpdir(), 'glarity-runtime-build-'))

  execFileSync(process.execPath, [buildScript, '--mode', 'runtime', '--outdir', tempOutdir], {
    cwd: projectRoot,
    stdio: 'pipe',
  })

  const chromiumDir = path.join(tempOutdir, 'chromium')
  const builtManifest = JSON.parse(fs.readFileSync(path.join(chromiumDir, 'manifest.json'), 'utf8'))
  const runtimeMeta = JSON.parse(fs.readFileSync(path.join(chromiumDir, 'runtime-build-meta.json'), 'utf8'))
  const rootManifest = JSON.parse(fs.readFileSync(rootManifestPath, 'utf8'))

  assert.deepEqual(builtManifest, rootManifest)
  assert.equal(builtManifest.background.service_worker, 'background.js')
  assert.equal(runtimeMeta.mode, 'runtime')
  assert.ok(runtimeMeta.assetCount >= requiredRuntimeAssets.length)
  assert.ok(
    runtimeMeta.assets.includes('background.js'),
    'expected runtime metadata to retain the background worker asset in the generated runtime package',
  )
  assert.ok(
    runtimeMeta.assets.includes('options.html'),
    'expected runtime metadata to retain the options html entry in the generated runtime package',
  )
  assert.ok(
    runtimeMeta.assets.includes('src/content-script/runtime.js'),
    'expected runtime metadata to retain source runtime bridge assets for old owner wrappers',
  )
  assert.ok(
    runtimeMeta.assets.includes('subtitle/subtitle-runtime.js'),
    'expected runtime metadata to retain subtitle runtime assets needed by the current content script chain',
  )

  requiredRuntimeAssets.forEach((relativePath) => {
    assert.ok(fs.existsSync(path.join(chromiumDir, relativePath)), `expected runtime asset ${relativePath} to exist`)
  })

  assert.ok(fs.existsSync(path.join(chromiumDir, 'images')), 'expected image directory to exist in runtime output')
})
