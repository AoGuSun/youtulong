const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const optionsJs = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('youtube prompt one-line summary limit is 60 chars', () => {
  assert.equal(
    optionsJs.includes('((R==null?void 0:R.summary)||"").length,"/60"]'),
    true,
    'expected summary counter to show /60',
  )
  assert.equal(
    optionsJs.includes('R.summary)||"",maxLength:60,disabled:N,placeholder:"一句话介绍此版本用途"'),
    true,
    'expected summary input maxLength 60',
  )
  assert.equal(
    optionsJs.includes('R.summary)||"",maxLength:24'),
    false,
    'expected old summary maxLength 24 removed',
  )
  assert.equal(
    optionsJs.includes('((R==null?void 0:R.summary)||"").length,"/24"]'),
    false,
    'expected old summary counter /24 removed',
  )
})

test('youtube prompt title limit is 20 chars', () => {
  assert.equal(
    optionsJs.includes('R.title)||"",maxLength:20,disabled:N,placeholder:"按钮显示文字"'),
    true,
    'expected title input maxLength 20',
  )
  assert.equal(
    optionsJs.includes('((R==null?void 0:R.title)||"").length,"/20"]'),
    true,
    'expected title counter /20',
  )
  assert.equal(
    optionsJs.includes('R.title)||"",maxLength:10,disabled:N,placeholder:"按钮显示文字"'),
    false,
    'expected old title maxLength 10 removed',
  )
  assert.equal(
    optionsJs.includes('((R==null?void 0:R.title)||"").length,"/10"]'),
    false,
    'expected old title counter /10 removed',
  )
})
