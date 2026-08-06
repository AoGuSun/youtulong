const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
const runtimeManifestPath = path.join(projectRoot, 'src', 'manifest.runtime.json')
const shellContractPath = path.join(projectRoot, 'src', 'shell-contract.mjs')

test('runtime manifest keeps the legacy background worker while the source background entry is shell-only', () => {
  const runtimeManifest = JSON.parse(fs.readFileSync(runtimeManifestPath, 'utf8'))
  const shellContract = fs.readFileSync(shellContractPath, 'utf8')

  assert.match(
    shellContract,
    /background:\s*\{[\s\S]*status:\s*'shell-only'/,
    'expected background shell contract to still be marked as shell-only in the current sourceification stage',
  )
  assert.equal(
    runtimeManifest.background.service_worker,
    'background.js',
    'runtime manifest should stay on the legacy background worker until the source background owner is production-ready',
  )
})
