const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8',
)

test('background preserves options target when opening a specific settings section', () => {
  const openOptionsIndex = source.indexOf('l.type==="OPEN_OPTIONS_PAGE"')
  assert.notEqual(
    openOptionsIndex,
    -1,
    'expected background to keep an OPEN_OPTIONS_PAGE message handler',
  )

  const handlerSlice = source.slice(openOptionsIndex, openOptionsIndex + 1000)
  assert.match(
    handlerSlice,
    /target/,
    'expected OPEN_OPTIONS_PAGE handler to read an optional target',
  )
  assert.match(
    handlerSlice,
    /encodeURIComponent/,
    'expected OPEN_OPTIONS_PAGE handler to encode the optional target',
  )
  assert.match(
    handlerSlice,
    /options\.html\?activeKey=\$\{j\}\$\{/,
    'expected options URL to append an optional target query',
  )
})
