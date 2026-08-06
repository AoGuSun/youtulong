const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const optionsJs = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)
const factoryDefaults = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'options', 'factory-prompt-defaults.js'),
  'utf8',
)

test('S1: prompt settings UI no longer renders 详细注释 surfaces', () => {
  assert.doesNotMatch(
    optionsJs,
    /children:"详细注释"/,
    'expected no 详细注释 field/label in options prompt UI',
  )
  assert.doesNotMatch(
    optionsJs,
    /glarity--youtube-detail-note-view/,
    'expected read-only detail-note view block removed',
  )
  assert.doesNotMatch(
    optionsJs,
    /glarity--youtube-detail-editor/,
    'expected editable detail-note editor removed',
  )
  assert.doesNotMatch(
    optionsJs,
    /A\("detailNote"/,
    'expected no UI onChange writer for detailNote',
  )
})

test('S1: detailNote data model remains for restore/import compatibility', () => {
  assert.match(
    optionsJs,
    /detailNote/,
    'expected options bundle to keep detailNote in profile defaults/normalize',
  )
  assert.match(
    factoryDefaults,
    /detailNote:/,
    'expected factory defaults to keep detailNote field',
  )
})

test('prompt edit panel still keeps title + one-line summary fields', () => {
  assert.match(optionsJs, /编辑当前版本/)
  assert.match(optionsJs, /一句话概括/)
  assert.match(optionsJs, /A\("title"/)
  assert.match(optionsJs, /A\("summary"/)
})
