const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8',
)

test('Q-A prompts live on a dedicated options nav page', () => {
  assert.match(
    source,
    /option_nav_qa_prompts/,
    'expected options nav to reference the Q-A prompts locale key',
  )
  assert.match(
    source,
    /_glarityQaPromptsPage/,
    'expected a dedicated Q-A prompts page component',
  )
  assert.match(
    source,
    /},"youtube-qa"\)/,
    'expected a dedicated youtube-qa tab id',
  )
  assert.doesNotMatch(
    source,
    /children:"Ask 提示词"/,
    'expected the old Ask accordion header to be removed from the summary prompts page',
  )
  assert.match(
    source,
    /\[b,G\]=\(0,A81\.useState\)\("examples"\)/,
    'expected the remaining secondary accordion on summary prompts to default to examples',
  )
})


test('Q-A page exposes separate automatic FAQ and dialog Ask prompt editors', () => {
  assert.match(
    source,
    /_glarityDefaultFaqListPromptTemplate/,
    'expected a read-only default template for automatic Q1-Q4 FAQ generation',
  )
  assert.match(
    source,
    /promptFaqList/,
    'expected dedicated promptFaqList config wiring on the Q-A page',
  )
  assert.match(
    source,
    /\\u2460 \\u81ea\\u52a8\\u95ee\\u7b54\\u5bf9/,
    'expected section 1 for automatic Q1-Q4 FAQ prompts',
  )
  assert.match(
    source,
    /\\u2461 \\u5bf9\\u8bdd\\u6846 Ask/,
    'expected section 2 for dialog Ask prompts',
  )
  assert.match(
    source,
    /setPromptFaqList:Fa/,
    'expected parent state for promptFaqList to be passed into the Q-A page',
  )
})
