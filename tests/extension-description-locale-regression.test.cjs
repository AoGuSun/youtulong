const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const localesRoot = path.join(__dirname, '..', '_locales')

function readLocale(locale) {
  return JSON.parse(fs.readFileSync(path.join(localesRoot, locale, 'messages.json'), 'utf8'))
}

test('zh-CN extension management description uses the YoutuLong video Q&A copy', () => {
  const messages = readLocale('zh_CN')
  assert.equal(
    messages.appDesc && messages.appDesc.message,
    '一款AI 视频摘要与问答助手，支持 YouTube 视频摘要、问答和字幕翻译。',
  )
})

test('extension descriptions no longer advertise web page summaries', () => {
  for (const locale of fs.readdirSync(localesRoot).filter((entry) =>
    fs.statSync(path.join(localesRoot, entry)).isDirectory()
  )) {
    const messages = readLocale(locale)
    const desc = messages.appDesc && messages.appDesc.message
    assert.ok(desc, `missing appDesc for ${locale}`)
    assert.doesNotMatch(desc, /web pages|网页总结|網頁總結/i, `unexpected web-page copy in ${locale}`)
  }
})
