const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const entryPath = path.join(__dirname, '..', 'src', 'background', 'entry.js')

test('background owner wrapper defines a dedicated source-owned service worker entry', () => {
  const source = fs.readFileSync(entryPath, 'utf8')

  assert.match(
    source,
    /GlarityBackgroundOwnerWrapper/,
    'expected source background entry to publish a wrapper marker on globalThis',
  )
  assert.match(
    source,
    /chrome\.runtime\.getURL\('background\.js'\)/,
    'expected source background entry to resolve the legacy background bundle via chrome.runtime.getURL',
  )
  assert.match(
    source,
    /importScripts\(/,
    'expected source background entry to bootstrap the legacy background bundle through importScripts',
  )
})
