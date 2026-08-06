const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

function extractRequestAssemblySource() {
  const marker = '__glarityCreateSummaryRequestAssembly='
  const start = source.indexOf(marker)

  return start >= 0 ? source.slice(start, start + 4200) : ''
}

const qzaStart = source.indexOf('Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{');
const qzaEnd = source.indexOf('},ort=(0,bG.memo)(Qza)});', qzaStart);
const qzaSource = qzaStart >= 0 && qzaEnd > qzaStart ? source.slice(qzaStart, qzaEnd) : '';
const requestAssemblySource = extractRequestAssemblySource()

test('youtube local summary cache key includes active custom prompt identity', () => {
  assert.match(
    requestAssemblySource,
    /youtubePromptActiveSlot/,
    'expected the request-assembly helper fallback to read the active YouTube prompt slot'
  );
  assert.match(
    requestAssemblySource,
    /youtubePromptProfiles/,
    'expected the request-assembly helper fallback to read the configured YouTube prompt profiles'
  );
  assert.match(
    requestAssemblySource,
    /resolvePromptSignature:\(\)=>/,
    'expected the request-assembly helper boundary to derive a prompt-sensitive signature before building its local cache key'
  );
  assert.match(
    requestAssemblySource,
    /buildCacheKey:\(\{runtimeBridge:[a-zA-Z0-9_$]+\}=\{\}\)=>\{[\s\S]*resolvePromptSignature\(\)/,
    'expected the request-assembly helper local cache key to include the derived prompt-sensitive signature'
  );
  assert.match(
    qzaSource,
    /glarityQzaRequestAssembly=__glarityCreateSummaryRequestAssembly\(/,
    'expected Qza to consume the unified request-assembly helper when assembling YouTube prompt-aware cache identity'
  );
});

test('youtube summary requests preserve prompt profile identity for prompt-aware cache matching', () => {
  assert.match(
    qzaSource,
    /promptProfile:/,
    'expected Qza to stamp promptProfile onto YouTube summary requests so background and page-side cache logic stay aligned'
  );
});
