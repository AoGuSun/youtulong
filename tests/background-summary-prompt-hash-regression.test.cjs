const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8'
);

const ehStart = source.indexOf('Eh=(l,I,G,c,b)=>');
const ehEnd = source.indexOf('}),uh=', ehStart);
const ehSource = ehStart >= 0 && ehEnd > ehStart ? source.slice(ehStart, ehEnd) : '';

const vbStart = source.indexOf('function VB(l){');
const vbEnd = source.indexOf('function wJ(l){', vbStart);
const vbSource = vbStart >= 0 && vbEnd > vbStart ? source.slice(vbStart, vbEnd) : '';

test('summary cache fast-path computes a prompt hash from the resolved summary prompt', () => {
  assert.match(
    vbSource,
    /_gcPromptHashSource=.*promptProfile/,
    'expected background summary cache flow to derive a prompt-aware hash source that includes prompt profile identity'
  );
  assert.match(
    vbSource,
    /_gcPromptHash=typeof GlarityCache!=="undefined"&&_gcPromptHashSource\?GlarityCache\.hashPrompt\("",_gcPromptHashSource\|\|""\):""/,
    'expected background summary cache flow to hash the prompt-aware cache identity before using shared summary cache'
  );
});

test('summary cache fast-path only accepts entries whose prompt hash matches the current request', () => {
  assert.match(
    vbSource,
    /if\(_gcHit&&_gcHit\.summary&&[\s\S]*\(!_gcPromptHash\|\|_gcHit\.prompt_hash===_gcPromptHash\)\)/,
    'expected background summary cache hits to be gated by the current prompt hash'
  );
});

test('summary cache fast-path uses the request-scoped summary type', () => {
  assert.match(
    vbSource,
    /_gcSummaryType=typeof _gcRouteRuntime\.resolveSummaryCacheType=="function"\?_gcRouteRuntime\.resolveSummaryCacheType\(\{requestData:F&&F\.data\}\):\(F&&F\.data&&F\.data\.summaryType\)\|\|"youtube_summary"/,
    'expected background summary cache flow to derive the cache summary type from request runtime data with a youtube_summary fallback'
  );
  assert.match(
    vbSource,
    /GlarityCache\.getCache\(_gcUrl,_gcProvider,_gcSummaryType\)/,
    'expected background summary cache reads to use the request summary type instead of always reading youtube_summary'
  );
  assert.doesNotMatch(
    vbSource,
    /GlarityCache\.getCache\(_gcUrl,_gcProvider,"youtube_summary"\)/,
    'expected background summary cache reads not to hardcode youtube_summary'
  );
});

test('summary cache writes preserve the prompt hash and request summary type for future prompt-aware lookups', () => {
  assert.match(
    vbSource,
    /summaryType:_gcSummaryType,promptHash:_gcPromptHash/,
    'expected background summary cache writes to persist the prompt hash and request summary type alongside the summary entry'
  );
});

test('videoPrompt prefers the request-scoped youtube prompt over the global fallback prompt', () => {
  assert.match(
    source,
    /function _glarityBuildVideoPromptPayloadWithFallback[\s\S]*prompt:Z\.prompt\|\|\(u==null\?void 0:u\.prompt\)\|\|\(E\.includes\("claude"\)\?En:en\)/,
    'expected videoPrompt to prefer the request-scoped YouTube prompt before falling back to the global prompt'
  );
});
