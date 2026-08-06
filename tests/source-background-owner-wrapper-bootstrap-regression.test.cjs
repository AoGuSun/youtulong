const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const entryPath = path.join(__dirname, '..', 'src', 'background', 'entry.js')
const source = fs.readFileSync(entryPath, 'utf8')

test('background owner wrapper publishes marker and bootstraps the legacy bundle through importScripts', () => {
  const importCalls = []
  const sandbox = {
    chrome: {
      runtime: {
        getURL(relativePath) {
          return `chrome-extension://test/${relativePath}`
        },
      },
    },
    importScripts(url) {
      importCalls.push(url)
    },
  }
  sandbox.globalThis = sandbox

  vm.runInNewContext(source, sandbox, { filename: entryPath })

  assert.deepEqual(importCalls, ['chrome-extension://test/background.js'])
  assert.equal(sandbox.GlarityBackgroundOwnerWrapper.owner, 'src/background/entry.js')
  assert.equal(sandbox.GlarityBackgroundOwnerWrapper.legacyOwner, 'background.js')
  assert.equal(sandbox.GlarityBackgroundOwnerWrapper.mode, 'wrapper')
})
