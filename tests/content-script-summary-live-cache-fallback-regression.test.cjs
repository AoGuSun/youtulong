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

function extractQzaSource() {
  const start = source.indexOf('Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{');
  const end = source.indexOf('},ort=(0,bG.memo)(Qza)});', start);
  return start >= 0 && end > start ? source.slice(start, end) : '';
}

test('summary session adapter owns the shared-cache fallback contract', () => {
  const adapterSource = extractAdapterSource();

  assert.match(
    adapterSource,
    /trySharedCacheFallback:\(\)=>/,
    'expected the summary session adapter to expose a shared-cache fallback entrypoint'
  );
  assert.match(
    adapterSource,
    /getCache\(window\.location\.href,a,"youtube_summary"\)/,
    'expected the summary session adapter to keep reading the provider-specific YouTube summary cache from the current page URL'
  );
});

test('provider summary item delegates missing-live-text recovery to the summary session adapter', () => {
  const qzaSource = extractQzaSource();

  assert.match(
    qzaSource,
    /Z==="done"&&!\(b!=null&&b\.text\).*glarityQzaSessionAdapter\.trySharedCacheFallback\(\)/s,
    'expected Qza to delegate live-summary recovery to the shared summary session adapter when a request ends without live text'
  );
});

test('provider summary cache branches sync cache-hit diagnostics for subtitle diagnostics records', () => {
  const qzaSource = extractQzaSource();

  assert.match(
    source,
    /function _glaritySyncCacheSummaryDiagRecord\(e\)/,
    'expected content-script to define a cache-summary diagnostic sync helper for cached summary hits'
  );
  assert.match(
    qzaSource,
    /glarityQzaSummarySource\.current="cache".*_glaritySyncCacheSummaryDiagRecord\(glarityQzaRequestVideoId\.current\).*J\(!0\);return/s,
    'expected the local cached-summary fast path to sync subtitle diagnostics before returning'
  );
  assert.match(
    qzaSource,
    /trySharedCacheFallback\(\)\.then\(l1=>\{if\(P\|\|!l1\)return;glarityQzaSummarySource\.current="cache".*_glaritySyncCacheSummaryDiagRecord\(glarityQzaRequestVideoId\.current\)/s,
    'expected the shared cache fallback path to sync subtitle diagnostics when it restores cached summary text'
  );
});
