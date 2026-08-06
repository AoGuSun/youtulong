const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const projectRoot = path.resolve(__dirname, '..')
const buildScript = path.join(projectRoot, 'build.mjs')

function extractLocalAssets(html) {
  const assets = []
  const assetPattern = /<(?:script|link)\b[^>]+(?:src|href)=["']([^"']+)["']/gi
  for (const match of html.matchAll(assetPattern)) {
    if (match[1]) assets.push(match[1])
  }
  return assets
}

test('runtime build preserves the options page boot chain and local asset order', () => {
  const tempOutdir = fs.mkdtempSync(path.join(os.tmpdir(), 'glarity-runtime-options-'))

  execFileSync(process.execPath, [buildScript, '--mode', 'runtime', '--outdir', tempOutdir], {
    cwd: projectRoot,
    stdio: 'pipe',
  })

  const sourceHtml = fs.readFileSync(path.join(projectRoot, 'options.html'), 'utf8')
  const builtHtml = fs.readFileSync(path.join(tempOutdir, 'chromium', 'options.html'), 'utf8')

  assert.deepEqual(extractLocalAssets(builtHtml), extractLocalAssets(sourceHtml))
})
