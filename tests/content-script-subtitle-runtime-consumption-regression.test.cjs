const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
);

test('content-script second-cut runtime consumption lazy-loads the source subtitle runtime bridge', () => {
  assert.match(
    source,
    /import\s*\(\s*chrome\.runtime\.getURL\('src\/subtitle\/runtime\.js'\)\s*\)/,
    'expected old content-script to lazy-load src/subtitle/runtime.js for the second-cut bridge',
  );
});

test('content-script second-cut runtime consumption prefers the source subtitle runtime bridge over the legacy global service', () => {
  assert.match(
    source,
    /function _glarityGetLegacySubtitleContentService\(\)\{return typeof globalThis<"u"&&globalThis\.GlaritySubtitleContentService\?globalThis\.GlaritySubtitleContentService:null\}/,
    'expected legacy subtitle content service lookup to remain available as the fallback path',
  );
  assert.match(
    source,
    /function _glarityGetSourceSubtitleRuntimeSync\(\)\{return typeof globalThis<"u"&&globalThis\.GlaritySourceSubtitleRuntime\?globalThis\.GlaritySourceSubtitleRuntime:null\}/,
    'expected content-script to use a dedicated GlaritySourceSubtitleRuntime global instead of the page subtitle runtime global',
  );
  assert.match(
    source,
    /function _glarityGetSubtitleContentService\(\)\{return _glarityGetSourceSubtitleRuntimeSync\(\)\|\|_glarityGetLegacySubtitleContentService\(\)\}/,
    'expected wrapper consumption to prefer the source subtitle runtime bridge before falling back to the legacy global service',
  );
});

test('content-script second-cut runtime consumption only preloads the source bridge inside the allowed remaining subtitle wrappers', () => {
  assert.match(
    source,
    /globalThis\.GlaritySourceSubtitleRuntime=\s*_glarityRuntime/,
    'expected source subtitle runtime lazy-load to cache the imported bridge on GlaritySourceSubtitleRuntime',
  );
  assert.doesNotMatch(
    source,
    /function _glarityRetrySubtitleBody\(/,
    'expected retry wrapper to be removed from content-script after subtitle retry cleanup',
  );
  assert.match(
    source,
    /function KX0\(e,a\)\{return g1\(this,null,function\*\(\)\{let r=\(yield _glarityLoadSourceSubtitleRuntime\(\)\)\|\|_glarityGetLegacySubtitleContentService\(\);/,
    'expected waitForSubtitleCache wrapper to preload the source subtitle runtime bridge',
  );
  assert.match(
    source,
    /function Qo0\(e\)\{return g1\(this,null,function\*\(\)\{let a=\(yield _glarityLoadSourceSubtitleRuntime\(\)\)\|\|_glarityGetLegacySubtitleContentService\(\);/,
    'expected probeWatchPage wrapper to preload the source subtitle runtime bridge',
  );
  assert.match(
    source,
    /function lA0\(e,a\)\{return g1\(this,null,function\*\(\)\{let r=\(yield _glarityLoadSourceSubtitleRuntime\(\)\)\|\|_glarityGetLegacySubtitleContentService\(\);/,
    'expected chunkTranscriptEntries wrapper to preload the source subtitle runtime bridge',
  );
});

test('legacy page-side subtitle injection path also injects subtitle runtime before inject.js', () => {
  assert.match(
    source,
    /runtime\.getURL\("subtitle\/subtitle-core\.js"\),a=OX0\.default\.runtime\.getURL\("subtitle\/subtitle-runtime\.js"\),r=OX0\.default\.runtime\.getURL\("subtitle\/inject\.js"\)/,
    'expected the legacy subtitle bootstrap path in content-script to resolve subtitle-runtime.js between subtitle-core.js and inject.js',
  );
  assert.match(
    source,
    /if\(!window\.GlaritySubtitleCore&&!document\.querySelector\(`script\[src='\$\{e\}'\]`\)\)\{[\s\S]*if\(!window\.GlaritySubtitlePageRuntime&&!document\.querySelector\(`script\[src='\$\{a\}'\]`\)\)\{[\s\S]*if\(!document\.querySelector\(`script\[src='\$\{r\}'\]`\)\)\{/,
    'expected the legacy subtitle bootstrap path to inject subtitle page runtime before inject.js',
  );
});
