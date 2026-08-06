const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

function extractResolverSource() {
  const marker = '__glarityResolveSummarySessionState=';
  const start = source.indexOf(marker);
  return start >= 0 ? source.slice(start, start + 1400) : '';
}

function extractQzaSource() {
  const start = source.indexOf('Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{');
  const end = source.indexOf('},ort=(0,bG.memo)(Qza)});', start);
  return start >= 0 && end > start ? source.slice(start, end) : '';
}

test('summary session resolver preserves explicit live and cache success terminal states', () => {
  const resolverSource = extractResolverSource();

  assert.match(
    resolverSource,
    /success_live/,
    'expected the summary session resolver to preserve the explicit live success terminal state'
  );
  assert.match(
    resolverSource,
    /success_cache/,
    'expected the summary session resolver to preserve the explicit cache success terminal state'
  );
});

test('summary panel routes visible state through the summary session adapter instead of a local inline mapper', () => {
  const qzaSource = extractQzaSource();

  assert.match(
    qzaSource,
    /__glarityCreateSummarySessionAdapter\(/,
    'expected Qza to construct a shared summary session adapter'
  );
  assert.match(
    qzaSource,
    /glarityQzaSessionAdapter\.resolveVisibleState\(\)/,
    'expected Qza to resolve UI state through the summary session adapter boundary'
  );
  assert.doesNotMatch(
    qzaSource,
    /glarityQzaResolveUiStatus=/,
    'expected Qza to stop owning its own inline summary status mapper'
  );
  assert.doesNotMatch(
    qzaSource,
    /o==null\|\|o\(Z\)/,
    'expected Qza to stop passing raw request status directly to the UI status callback'
  );
});
