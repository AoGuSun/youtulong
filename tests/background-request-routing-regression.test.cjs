const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8'
);

const vbStart = source.indexOf('function VB(l){');
const vbEnd = source.indexOf('function wJ(l){', vbStart);
const vbSource = vbStart >= 0 && vbEnd > vbStart ? source.slice(vbStart, vbEnd) : '';

test('requestGpt cache-hit response routes through the named summary bridge and keeps the inline fallback as L1', () => {
  assert.match(
    vbSource,
    /_gcRequestBridge\.postCacheHit\(_gcHit\.summary\)/,
    'expected cached requestGpt response to flow through the named summary bridge'
  );
  assert.match(
    vbSource,
    /postCacheHit:function\(_gcSummary\)\{I\.postMessage\(\{text:_gcSummary,messageId:"cache",conversationId:"cache",name:F\.name\}\);\}/,
    'expected requestGpt to retain the old named cache payload as the inline L1 fallback bridge'
  );
});

test('requestGpt done events route through the named summary bridge and keep the inline fallback as L1', () => {
  const doneMatches = vbSource.match(/_gcRequestBridge\.postDone\(\)/g) || [];
  assert.ok(
    doneMatches.length >= 3,
    'expected requestGpt to route cache-hit, stream-finish, and final-text DONE events through the named summary bridge'
  );
  assert.match(
    vbSource,
    /postDone:function\(\)\{I\.postMessage\(\{event:"DONE",name:F\.name\}\);\}/,
    'expected requestGpt to retain the old named DONE payload as the inline L1 fallback bridge'
  );
});

test('requestGpt streamed answers route through the named summary bridge and keep the inline fallback as L1', () => {
  assert.match(
    vbSource,
    /_gcRequestBridge\.postAnswer\(v\.data\)/,
    'expected streamed requestGpt answer payloads to flow through the named summary bridge'
  );
  assert.match(
    vbSource,
    /postAnswer:function\(_gcData\)\{I\.postMessage\(M\(M\(\{\},_gcData\),\{name:F\.name\}\)\);\}/,
    'expected requestGpt to retain the old named streamed payload as the inline L1 fallback bridge'
  );
});

test('requestGpt shared summary cache is protected by a cache-eligibility gate', () => {
  assert.match(
    vbSource,
    /_gcCanUseCache/,
    'expected requestGpt shared cache fast-path to be guarded by a cache-eligibility flag'
  );
  assert.match(
    vbSource,
    /if\(typeof GlarityCache!=="undefined"&&_gcUrl&&_gcCanUseCache&&!_gcRegenPending&&!_gcSkipCache&&!GlarityCache\.isLiveStreamUrl\(_gcUrl\)\)\{/,
    'expected requestGpt cache-hit branch to require cache eligibility before reading shared summary cache'
  );
});

test('requestGpt shared summary cache keeps a qa-aware background runtime fallback', () => {
  assert.match(
    vbSource,
    /typeof _gcRouteRuntime\.resolveSummaryCacheEligibility=="function"\?_gcRouteRuntime\.resolveSummaryCacheEligibility\(\{requestName:_gcRequestName\}\):/,
    'expected requestGpt cache eligibility to prefer the background runtime helper before inline fallback'
  );
  assert.match(
    source,
    /function _glarityCreateBackgroundRuntimeFallback\(\)/,
    'expected background runtime loading to have an inline runtime fallback when dynamic import fails'
  );
  assert.match(
    source,
    /_gcRequestName==="mainSummary"\|\|_gcRequestName==="qaSummary"\|\|_gcRequestName==="faqList"\|\|String\(_gcRequestName\)\.indexOf\("summary_"\)===0/,
    'expected the inline runtime fallback to allow main summary and default Q-A cache names'
  );
  assert.doesNotMatch(
    source,
    /_gcRequestName==="aiAsk"/,
    'expected background runtime fallback to keep aiAsk out of persistent summary cache'
  );
});

test('requestGpt shared summary cache writes are also protected by the cache-eligibility gate', () => {
  assert.match(
    vbSource,
    /if\(typeof GlarityCache!=="undefined"&&_gcUrl&&_gcText&&_gcCanUseCache&&!GlarityCache\.isLiveStreamUrl\(_gcUrl\)\)\{/,
    'expected requestGpt cache write branch to require cache eligibility before persisting shared summary cache'
  );
});

test('requestGpt content-risk fallback only follows explicit provider2/provider3 chain and preserves named terminal events', () => {
  assert.match(
    vbSource,
    /if\(_gcFallbackNeeded&&!e\)\{/,
    'expected requestGpt to retain the content-risk fallback branch instead of silently stalling'
  );
  assert.match(
    vbSource,
    /\[R\.provider2,R\.provider3\]\.find\(function\(_gcName\)\{return _gcName&&_gcName!==_gcProvider;\}\)/,
    'expected content-risk fallback branch to select the first explicit provider2/provider3 fallback instead of hard-coding Glarity'
  );
  assert.doesNotMatch(
    vbSource,
    /let _gcRi=yield rI\(\),_gcGlarity=new aW\(_gcRi\.token\|\|b\);I\.postMessage\(\{text:"⚡ 模型判定敏感\\n\\n",name:F\.name\}\);try\{yield _gcGlarity\.generateAnswer\(/,
    'expected content-risk fallback branch to stop hard-coding an unconditional Glarity retry'
  );
  assert.match(
    vbSource,
    /_gcRequestBridge\.postAnswer\(\{text:"⚡ 模型判定敏感\\n\\n"\}\)/,
    'expected content-risk fallback branch to surface the concise sensitivity message through the named summary bridge'
  );
  assert.match(
    vbSource,
    /_gcRequestBridge\.postError\(_gcFallbackErrorMessage\|\|"Content Exists Risk"\)/,
    'expected content-risk fallback branch to surface the original provider error when no explicit fallback provider exists'
  );
  assert.doesNotMatch(
    vbSource,
    /v\.data\.error\.includes\("invalid_request_error"\)/,
    'invalid_request_error is an ambiguous provider error type and must not trigger content-risk fallback by itself'
  );
  assert.match(
    vbSource,
    /content exists risk|content_filter|content policy|policy violation|responsibleaipolicyviolation/i,
    'expected content-risk fallback to be gated by explicit content policy signals'
  );
  assert.match(
    vbSource,
    /_gcRequestBridge\.postDone\(\)/,
    'expected content-risk fallback branch to preserve named DONE events through the summary bridge'
  );
  assert.match(
    vbSource,
    /_gcRequestBridge\.postAnswer\(v\.data\)/,
    'expected content-risk fallback branch to preserve named streamed payloads through the summary bridge'
  );
});

test('requestGpt content-risk fallback failures preserve named error payloads', () => {
  assert.match(
    vbSource,
    /catch\(_gcFallbackError\)\{_gcRequestBridge\.postError\(_gcFallbackError instanceof Error\?_gcFallbackError\.message:`\$\{_gcFallbackError\}`\)\}/,
    'expected content-risk fallback failures to surface a named error instead of stalling silently'
  );
  assert.match(
    vbSource,
    /_gcFallbackErrorMessage=v\.data\.error\|\|"Content Exists Risk"/,
    'expected content-risk fallback branch to retain the original provider error before deciding whether a fallback is allowed'
  );
});

test('requestGpt restores a named summary text payload from final provider results when live text is missing', () => {
  assert.match(
    vbSource,
    /_gcRunResult=yield Al\.generateAnswer\(/,
    'expected requestGpt to retain the provider return value so it can recover missing live summary text'
  );
  assert.match(
    vbSource,
    /_gcFinalText=.*_gcRunResult/,
    'expected requestGpt to derive a final summary text from the provider return value when no live text arrived'
  );
  assert.match(
    vbSource,
    /_gcRequestBridge\.postFinalText\(_gcFinalText\)/,
    'expected requestGpt to synthesize a named final summary text payload through the summary bridge for the live UI path'
  );
  assert.match(
    vbSource,
    /postFinalText:function\(_gcFinalText\)\{I\.postMessage\(\{text:_gcFinalText,messageId:"final",conversationId:"final",name:F\.name\}\);\}/,
    'expected requestGpt to retain the old named final-summary payload as the inline L1 fallback bridge'
  );
  assert.match(
    vbSource,
    /_gcRequestBridge\.postDone\(\)/,
    'expected requestGpt final-text recovery to also close the named summary stream cleanly'
  );
});
