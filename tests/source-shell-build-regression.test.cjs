const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const projectRoot = path.resolve(__dirname, '..')
const buildScript = path.join(projectRoot, 'build.mjs')

test('source shell build creates a self-contained chromium shell without touching root outputs', () => {
  const tempOutdir = fs.mkdtempSync(path.join(os.tmpdir(), 'glarity-source-shell-'))

  execFileSync(process.execPath, [buildScript, '--outdir', tempOutdir], {
    cwd: projectRoot,
    stdio: 'pipe',
  })

  const chromiumDir = path.join(tempOutdir, 'chromium')
  const manifestPath = path.join(chromiumDir, 'manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const shellMeta = JSON.parse(fs.readFileSync(path.join(chromiumDir, 'shell-build-meta.json'), 'utf8'))

  assert.equal(manifest.manifest_version, 3)
  assert.equal(manifest.background.service_worker, 'background.js')
  assert.equal(manifest.options_ui.page, 'options.html')
  assert.deepEqual(manifest.content_scripts[0].js, ['content-script.js'])
  assert.deepEqual(manifest.content_scripts[0].css, ['content-script.css'])

  const backgroundEntry = shellMeta.entryPoints.find((entry) => entry.output === 'background.js')
  assert.ok(backgroundEntry, 'expected background shell metadata to exist')
  assert.equal(
    backgroundEntry.source,
    'src/shell-contract.mjs#background',
    'expected background shell output to be generated from the centralized shell contract',
  )

  ;[
    'background.js',
    'content-script.js',
    'content-script.css',
    'options.js',
    'options.css',
    'options.html',
    'images/logo/logo-16.png',
    'images/logo/logo-32.png',
    'images/logo/logo-48.png',
    'images/logo/logo-128.png',
  ].forEach((relativePath) => {
    assert.ok(
      fs.existsSync(path.join(chromiumDir, relativePath)),
      `expected build artifact ${relativePath} to exist`,
    )
  })

  assert.ok(
    fs.existsSync(path.join(chromiumDir, '_locales', 'zh_CN', 'messages.json')),
    'expected locales to be copied into the shell output',
  )
  assert.ok(
    fs.existsSync(path.join(chromiumDir, 'images')),
    'expected image assets to be copied into the shell output',
  )
})
