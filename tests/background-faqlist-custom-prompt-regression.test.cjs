const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8')

test('background faqList prefers custom promptFaqList over bundled Cn default', () => {
  assert.match(
    source,
    /promptFaqList:""/,
    'expected default config to include empty promptFaqList',
  )
  assert.match(
    source,
    /case"faqList":\{s=\(u!=null&&u\.promptFaqList\?/,
    'expected faqList branch to check custom promptFaqList before falling back to Cn',
  )
  assert.match(
    source,
    /:Cn\(\{content:J,language:H\}\)\),y="ai_faq_list"/,
    'expected empty/custom-missing path to keep bundled Cn FAQ builder',
  )
  assert.match(
    source,
    /Video transcription content:/,
    'expected custom faqList path to still inject video transcript content',
  )
})
