const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

function extractOptionsOpenHelperSource() {
  const start = source.indexOf('B4=')
  const end = source.indexOf('},oA0=', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

test('content settings links open options through the extension background route', () => {
  const helperSource = extractOptionsOpenHelperSource()

  assert.notEqual(
    helperSource,
    '',
    'expected content-script to keep the B4 options opening helper',
  )
  assert.doesNotMatch(
    helperSource,
    /window\.open\(_u\)/,
    'expected content-script not to open chrome-extension:// options pages directly from the page context',
  )
  assert.match(
    helperSource,
    /runtime\.sendMessage\(\{type:"OPEN_OPTIONS_PAGE",data:\{tab:_tab,target:[^}]+\}\}\)/,
    'expected content-script settings links to delegate options opening to background OPEN_OPTIONS_PAGE',
  )
})

test('manual summary settings link opens API trigger mode directly', () => {
  assert.match(
    source,
    /addEventListener\("click",\(\)=>\{B4\("provider","triggerMode"\)\}\)/,
    'expected the manual summary settings link to open API settings and target trigger mode',
  )
})
