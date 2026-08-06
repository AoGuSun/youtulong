const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const projectRoot = path.resolve(__dirname, '..')
const buildScript = path.join(projectRoot, 'build.mjs')

const bridgeAssertions = [
  {
    bundle: 'background.js',
    runtime: 'src/background/runtime.js',
  },
  {
    bundle: 'options.js',
    runtime: 'src/options/runtime.js',
  },
  {
    bundle: 'youtulong-cache-page.js',
    runtime: 'src/cache/runtime.js',
  },
  {
    bundle: 'content-script.js',
    runtime: 'src/content-script/runtime.js',
  },
  {
    bundle: 'content-script.js',
    runtime: 'src/subtitle/runtime.js',
  },
]

test('runtime build keeps runtime bridge references and ships their target files', () => {
  const tempOutdir = fs.mkdtempSync(path.join(os.tmpdir(), 'glarity-runtime-bridges-'))

  execFileSync(process.execPath, [buildScript, '--mode', 'runtime', '--outdir', tempOutdir], {
    cwd: projectRoot,
    stdio: 'pipe',
  })

  const chromiumDir = path.join(tempOutdir, 'chromium')

  for (const { bundle, runtime } of bridgeAssertions) {
    const bundleText = fs.readFileSync(path.join(chromiumDir, bundle), 'utf8')
    assert.match(bundleText, new RegExp(runtime.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    assert.ok(fs.existsSync(path.join(chromiumDir, runtime)), `expected runtime bridge ${runtime} to exist`)
  }
})
