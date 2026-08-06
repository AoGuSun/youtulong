const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache-options-ui.js'),
  'utf8',
)

test('options OP-M4 runtime consumption lazy-loads the source options runtime bridge for import/export prompt snapshot handling', () => {
  assert.match(
    source,
    /import\s*\(\s*chrome\.runtime\.getURL\('src\/options\/runtime\.js'\)\s*\)/,
    'expected youtulong-cache-options-ui.js to lazy-load src/options/runtime.js before delegating prompt import/export bridge handling',
  )
})

test('options OP-M4 runtime consumption delegates prompt export snapshot building to the source runtime bridge before the inline fallback remains as L1', () => {
  assert.match(
    source,
    /buildPromptBridgeExportPayload\s*\(\s*stored\s*\)/,
    'expected doExport() to delegate prompt export snapshot assembly to the source runtime bridge',
  )
  assert.match(
    source,
    /const prompts = \{\};[\s\S]*if \(youtubePrompt\) prompts\.youtube = youtubePrompt;/,
    'expected the legacy inline prompt export snapshot logic to remain as the L1 fallback',
  )
})

test('options OP-M4 runtime consumption delegates prompt import patch building to the source runtime bridge before the inline fallback remains as L1', () => {
  assert.match(
    source,
    /buildPromptBridgeImportPatch\s*\(\s*data\.prompts\s*\)/,
    'expected doImport() to delegate prompt import patch calculation to the source runtime bridge',
  )
  assert.match(
    source,
    /if \(data\.prompts\.youtube\) \{[\s\S]*promptsRestored\+\+[\s\S]*if \(data\.prompts\.promptAsk\) \{/,
    'expected the legacy inline prompt import patch logic to remain as the L1 fallback',
  )
})
