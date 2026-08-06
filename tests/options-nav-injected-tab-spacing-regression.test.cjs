const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const css = fs.readFileSync(path.join(__dirname, '..', 'options.css'), 'utf8')

test('options nav injects subtitle/web translation tabs with Ant-equivalent top margin', () => {
  assert.match(
    css,
    /\.glarity---tabs-left \.glarity---tabs-nav-list>\.glarity--subtitle-translation-tab/,
    'expected left-nav selector for injected subtitle translation tab',
  )
  assert.match(
    css,
    /\.glarity---tabs-left \.glarity---tabs-nav-list>\.glarity--web-translation-tab/,
    'expected left-nav selector for injected web translation tab',
  )
  assert.match(
    css,
    /subtitle-translation-tab[\s\S]{0,120}margin-top:16px/,
    'expected 16px top margin aligned with AntD verticalItemMargin',
  )
})
