const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

function extractBridgeSource() {
  const legacyFactoryMarker = 'function _glarityGetLegacyPageRuntimeBridgeFactory()'
  const marker = '__glarityCreatePageRuntimeBridge='
  const start = source.indexOf(legacyFactoryMarker) >= 0
    ? source.indexOf(legacyFactoryMarker)
    : source.indexOf(marker)

  return start >= 0 ? source.slice(start, start + 2600) : ''
}

test('content-script defines a page runtime bridge boundary', () => {
  const bridgeSource = extractBridgeSource();

  assert.match(
    source,
    /__glarityCreatePageRuntimeBridge=/,
    'expected content-script to define a page runtime bridge entrypoint'
  );
  assert.match(
    bridgeSource,
    /buildSummaryRuntime:/,
    'expected the page runtime bridge boundary to keep exposing a summary runtime builder through the legacy fallback factory'
  );
  assert.match(
    bridgeSource,
    /mergeRuntime:/,
    'expected the page runtime bridge boundary to keep exposing a runtime merge helper for request assembly'
  );
  assert.match(
    bridgeSource,
    /promptHash/,
    'expected page runtime bridge work to continue exposing promptHash in content-script'
  );
  assert.match(
    bridgeSource,
    /summaryType/,
    'expected page runtime bridge work to continue exposing summaryType in content-script'
  );
  assert.match(
    bridgeSource,
    /window\.location\.href/,
    'expected page runtime bridge work to remain anchored to the current page runtime URL'
  );
});

test('summary and qa entry assembly now consume the page runtime bridge', () => {
  assert.match(
    source,
    /glarityQzaPageBridge=__glarityCreatePageRuntimeBridge/,
    'expected provider summary entry assembly to construct a page runtime bridge'
  );
  assert.match(
    source,
    /glarityEEaPageBridge=__glarityCreatePageRuntimeBridge/,
    'expected qaSummary entry assembly to construct a page runtime bridge'
  );
  assert.match(
    source,
    /glarityTzaPageBridge=__glarityCreatePageRuntimeBridge/,
    'expected faq entry assembly to construct a page runtime bridge'
  );
  assert.match(
    source,
    /glarityFAiAskPageBridge=__glarityCreatePageRuntimeBridge/,
    'expected aiAsk entry assembly to construct a page runtime bridge'
  );
  assert.match(
    source,
    /glarityEEaPageBridge=__glarityCreatePageRuntimeBridge\(\{getSummaryType:\(\)=>"qa_summary"\}\)/,
    'expected qaSummary entry assembly to stamp qa_summary onto its page runtime bridge'
  );
  assert.match(
    source,
    /glarityTzaPageBridge=__glarityCreatePageRuntimeBridge\(\{getSummaryType:\(\)=>"faq_summary"\}\)/,
    'expected faq entry assembly to stamp faq_summary onto its page runtime bridge'
  );
  assert.match(
    source,
    /mergeRuntime\(/,
    'expected page runtime bridge work to be consumed when assembling request payloads'
  );
});
