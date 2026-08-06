const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

test('youtube main summary request no longer calls FO1 and resolves category through the runtime-backed resolver', () => {
  assert.doesNotMatch(
    source,
    /yield FO1\(window\.location\.href\)/,
    'expected youtube main summary requests to stop fetching the current watch page through FO1',
  )
  assert.doesNotMatch(
    source,
    /FO1=e=>g1\(null,null,function\*\(\)/,
    'expected the legacy FO1 page-refetch helper to be removed from the bundle',
  )
  assert.match(
    source,
    /resolveYouTubeSummaryCategory:\w+=>\{let \w+=_glarityGetSourceContentScriptRuntimeSync\(\);return \w+&&typeof \w+\.resolveYouTubeSummaryCategory=="function"\?\w+\.resolveYouTubeSummaryCategory\(\w+\):/,
    'expected the summary request assembly to expose a runtime-backed YouTube category resolver helper',
  )
  assert.match(
    source,
    /glarityAEaResolveYouTubeSummaryCategory\(\{summaryContent:F1\|\|r\}\)/,
    'expected the main summary request to resolve category through the shared request-assembly helper',
  )
  assert.match(
    source,
    /glarityQzaResolveYouTubeSummaryCategory\(\{summaryContent:P\|\|e\}\)/,
    'expected the provider summary request to resolve category through the shared request-assembly helper',
  )
  assert.doesNotMatch(
    source,
    /__glarityResolveYouTubeSummaryCategory\(\{summaryContent:(?:F1\|\|r|P\|\|e)\}\)/,
    'expected youtube summary request paths to stop hard-depending on the cross-module bare category resolver symbol',
  )
})
