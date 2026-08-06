const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8',
)

test('background prompt builder first cut lazy-loads the source runtime bridge from src/background/runtime.js', () => {
  assert.match(
    source,
    /import\s*\(\s*chrome\.runtime\.getURL\('src\/background\/runtime\.js'\)\s*\)/,
    'expected background.js to lazy-load src/background/runtime.js for the first-cut bridge',
  )
})

test('background prompt builder first cut keeps the old videoPrompt inline branch as a fallback while preferring the source runtime bridge', () => {
  assert.match(
    source,
    /function _glarityBuildVideoPromptPayloadWithFallback\(/,
    'expected background.js to centralize videoPrompt runtime/fallback consumption behind a dedicated local helper during structure convergence',
  )
  assert.match(
    source,
    /_glarityLoadBackgroundRuntime\(\)/,
    'expected background.js to call the lazy runtime bridge loader inside the videoPrompt path',
  )
  assert.match(
    source,
    /typeof _gcPromptRuntime\.buildVideoPromptPayload=="function"/,
    'expected background.js to guard runtime bridge delegation behind the exported buildVideoPromptPayload helper',
  )
  assert.match(
    source,
    /_gcVideoPromptPayload=_gcPromptRuntime\.buildVideoPromptPayload\(/,
    'expected background.js to delegate the videoPrompt assembly to the source runtime bridge before using the fallback inline prompt builder',
  )
  assert.match(
    source,
    /_gcVideoPromptPayload=_glarityBuildVideoPromptPayloadWithFallback\(/,
    'expected videoPrompt branch to route through the local structure-convergence helper instead of open-coding the runtime and fallback packaging',
  )
  assert.match(
    source,
    /prompt:Z\.prompt\|\|\(u==null\?void 0:u\.prompt\)\|\|\(E\.includes\("claude"\)\?En:en\)/,
    'expected background.js to retain the old inline videoPrompt builder as the L1 fallback path',
  )
})

test('background faqList prompt forces Q-A output to use the configured Glarity language', () => {
  assert.match(
    source,
    /Output language requirement:/,
    'expected faqList prompt to include an explicit output-language requirement block',
  )
  assert.match(
    source,
    /Target output language:/,
    'expected faqList prompt to name the resolved target output language',
  )
  assert.match(
    source,
    /Write every Q1-Q4 question and answer only in/,
    'expected faqList prompt to require both questions and answers to use the configured language',
  )
  assert.match(
    source,
    /Do not answer in Japanese unless the target output language is Japanese\./,
    'expected faqList prompt to prevent the model from following Japanese source subtitles',
  )
  assert.match(
    source,
    /If the transcript is in another language, translate and summarize its meaning into/,
    'expected faqList prompt to translate source-language meaning into the configured output language',
  )
})

test('background faqList prompt resolves Chinese locale codes to natural target-language labels', () => {
  assert.match(
    source,
    /function _glarityResolveFaqListOutputLanguageLabel\(/,
    'expected faqList prompt to resolve locale codes before showing them to the model',
  )
  assert.match(
    source,
    /Simplified Chinese \(简体中文\)/,
    'expected zh-Hans to be shown as a natural Simplified Chinese target language label',
  )
  assert.match(
    source,
    /Traditional Chinese \(繁體中文\)/,
    'expected zh-Hant to be shown as a natural Traditional Chinese target language label',
  )
  assert.match(
    source,
    /Target output language: \$\{[^}]+\}\. Locale code: \$\{I\}\./,
    'expected faqList prompt to put the natural target language before the raw locale code',
  )
  assert.match(
    source,
    /Do not answer in Japanese unless the target output language is Japanese\./,
    'expected faqList prompt to guard Chinese targets from following Japanese source subtitles',
  )
})

test('background faqList prompt keeps Cn assigned in the bundled prompt-builder scope', () => {
  assert.doesNotMatch(
    source,
    /function _glarityResolveFaqListOutputLanguageLabel[\s\S]{0,500}var Cn=/,
    'expected Cn not to be redeclared in a local scope, because faqList runtime calls the bundled prompt-builder Cn binding',
  )
  assert.match(
    source,
    /function _glarityResolveFaqListOutputLanguageLabel[\s\S]{0,500}Cn=\(\{content:l,language:I\}\)=>\{let G=_glarityResolveFaqListOutputLanguageLabel\(I\);return`/,
    'expected helper and Cn to stay connected while assigning the bundled prompt-builder Cn binding',
  )
  assert.doesNotMatch(
    source,
    /`};var jn=/,
    'expected jn not to be redeclared in a local scope after the faqList prompt builder',
  )
})
