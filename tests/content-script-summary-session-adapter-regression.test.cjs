const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

function extractAdapterSource() {
  const marker = '__glarityCreateSummarySessionAdapter=';
  const start = source.indexOf(marker);
  return start >= 0 ? source.slice(start, start + 2200) : '';
}

test('content-script defines a summary session adapter boundary', () => {
  const adapterSource = extractAdapterSource();

  assert.match(
    source,
    /__glarityCreateSummarySessionAdapter=/,
    'expected content-script to define a summary session adapter entrypoint'
  );
  assert.match(
    source,
    /__glarityResolveSummarySessionState=/,
    'expected content-script to define a summary session state resolver'
  );
  assert.match(
    adapterSource,
    /resolveVisibleState:/,
    'expected the summary session adapter boundary to expose a visible-state resolver'
  );
  assert.match(
    adapterSource,
    /trySharedCacheFallback:/,
    'expected the summary session adapter boundary to expose a shared-cache fallback entrypoint'
  );
  assert.match(
    source,
    /__glarityResolveSummarySessionState=.*success_live/s,
    'expected summary session boundary work to preserve the explicit live success terminal state'
  );
  assert.match(
    source,
    /__glarityResolveSummarySessionState=.*success_cache/s,
    'expected summary session boundary work to preserve the explicit cache success terminal state'
  );
});
