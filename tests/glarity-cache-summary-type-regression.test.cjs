const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const cacheSource = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache.js'),
  'utf8'
);
const backgroundSource = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8'
);
const cachePageSource = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache-page.js'),
  'utf8'
);
const vbStart = backgroundSource.indexOf('function VB(l){');
const vbEnd = backgroundSource.indexOf('function wJ(l){', vbStart);
const vbSource = vbStart >= 0 && vbEnd > vbStart ? backgroundSource.slice(vbStart, vbEnd) : '';

test('cache keys include summaryType so summary and qa payloads cannot share the same entry key', () => {
  assert.match(
    cacheSource,
    /function generateKey\(url, provider, summaryType\)/,
    'expected cache key generator to accept summaryType'
  );
  assert.match(
    cacheSource,
    /return `\$\{vid\}_\$\{provider\}_\$\{normalizedSummaryType\}`;/,
    'expected YouTube cache keys to include summaryType in the primary key'
  );
  assert.match(
    cacheSource,
    /return `\$\{clean\}_\$\{provider\}_\$\{normalizedSummaryType\}`;/,
    'expected generic cache keys to include summaryType in the primary key'
  );
});

test('cache read and write APIs thread summaryType through generateKey', () => {
  assert.match(
    cacheSource,
    /async function getCache\(url, provider, summaryType\)/,
    'expected getCache to accept summaryType'
  );
  assert.match(
    cacheSource,
    /const key = generateKey\(url, provider, summaryType\);/,
    'expected getCache to read from a summaryType-aware key'
  );
  assert.match(
    cacheSource,
    /const key\s+= generateKey\(url, provider, summaryType\);/,
    'expected setCache to write to a summaryType-aware key'
  );
  assert.match(
    cacheSource,
    /const existing = await getCacheByKey\(generateKey\(url, provider, summaryType\)\);/,
    'expected setCache to compare against the same summaryType-aware key'
  );
});

test('cross-model cache lookup is restricted to the same summaryType namespace', () => {
  assert.match(
    cacheSource,
    /async function getCacheAnyModel\(url, excludeProvider, summaryType, promptHash, targetLanguage\)/,
    'expected getCacheAnyModel to accept summaryType, promptHash and targetLanguage'
  );
  assert.match(
    cacheSource,
    /const normalizedSummaryType = summaryType \|\| 'youtube_summary';/,
    'expected getCacheAnyModel to normalize summaryType before filtering'
  );
  assert.match(
    cacheSource,
    /if \(\(e\.summary_type \|\| 'youtube_summary'\) !== normalizedSummaryType\) return false;/,
    'expected getCacheAnyModel to ignore entries from other summary namespaces'
  );
  assert.match(
    cacheSource,
    /if \(promptHash && e\.prompt_hash && e\.prompt_hash !== promptHash\) return false;/,
    'expected cross-model cache lookup to ignore entries from other prompt namespaces when a prompt hash is provided'
  );
});

test('priority cache lookup is prompt-aware for YouTube summary refresh fallback', () => {
  assert.match(
    cacheSource,
    /async function getCacheByPriority\(url, promptHash, summaryType, targetLanguage\)/,
    'expected getCacheByPriority to accept promptHash, summaryType and targetLanguage so faq_summary refresh fallbacks can stay in the current language namespace'
  );
  assert.match(
    cacheSource,
    /const hit = await getCache\(url, provider, normalizedSummaryType\);[\s\S]*isLanguageCompatibleCacheEntry\(hit, normalizedSummaryType, targetLanguage\)[\s\S]*\(!promptHash \|\| !hit\.prompt_hash \|\| hit\.prompt_hash === promptHash\)/,
    'expected getCacheByPriority to reject provider hits whose prompt hash or faq_summary language does not match the current request'
  );
  assert.match(
    cacheSource,
    /return await getCacheAnyModel\(url, null, normalizedSummaryType, promptHash, targetLanguage\);/,
    'expected getCacheByPriority to keep prompt and target language filtering when it falls back to other providers'
  );
});

test('faq_summary cache lookup rejects stale entries from a different target language', () => {
  assert.match(
    cacheSource,
    /function isLanguageCompatibleCacheEntry\(entry, summaryType, targetLanguage\)/,
    'expected cache runtime to centralize target-language compatibility checks'
  );
  assert.match(
    cacheSource,
    /normalizeSummaryType\(summaryType\) !== 'faq_summary'/,
    'expected language filtering to be scoped to faq_summary only'
  );
  assert.match(
    cacheSource,
    /return normalizeCacheLanguage\(entry && entry\.language\) === normalizedTargetLanguage;/,
    'expected faq_summary caches with missing or different language to be rejected when target language is explicit'
  );
});

test('background summary cache fast-path keeps main summaries as default while honoring request summary types', () => {
  assert.match(
    vbSource,
    /_gcSummaryType=typeof _gcRouteRuntime\.resolveSummaryCacheType=="function"\?_gcRouteRuntime\.resolveSummaryCacheType\(\{requestData:F&&F\.data\}\):\(F&&F\.data&&F\.data\.summaryType\)\|\|"youtube_summary"/,
    'expected requestGpt shared cache to default to youtube_summary while honoring request summary types such as faq_summary'
  );
  assert.match(
    vbSource,
    /GlarityCache\.getCache\(_gcUrl,_gcProvider,_gcSummaryType\)/,
    'expected requestGpt shared cache reads to use the request summary namespace'
  );
  assert.match(
    vbSource,
    /summaryType:_gcSummaryType/,
    'expected requestGpt shared cache writes to persist under the request summary namespace'
  );
});

test('background faq_summary cache fast-path persists and validates target language', () => {
  assert.match(
    vbSource,
    /_gcTargetLanguage=\(F&&F\.data&&\(\(F\.data\.language\)\|\|\(F\.data\.translationLangCode\)\)\)\|\|""/,
    'expected requestGpt shared cache to derive a target language from summary request data'
  );
  assert.match(
    vbSource,
    /_gcSummaryType!=="faq_summary"\|\|!_gcTargetLanguage\|\|_gcHit\.language===_gcTargetLanguage/,
    'expected faq_summary cache hits to be rejected when their persisted language does not match the current target language'
  );
  assert.match(
    vbSource,
    /language:_gcTargetLanguage/,
    'expected faq_summary cache writes to persist the target language for later isolation'
  );
});

test('cache page traffic-light refresh only checks summary entries', () => {
  assert.match(
    cachePageSource,
    /const entry = await cache\.getCache\(url, provider, 'youtube_summary'\);/,
    'expected traffic-light refresh to read only summary entries'
  );
  assert.match(
    cachePageSource,
    /const other = await cache\.getCacheAnyModel\(url, provider, 'youtube_summary'\);/,
    'expected cross-model traffic-light refresh to stay within summary entries'
  );
});

test('cache page load-cache affordance stays inside the current youtube prompt namespace', () => {
  assert.match(
    cachePageSource,
    /const runtime = await loadSourceCachePageRuntime\(\);[\s\S]*const promptContext = runtime && runtime\.resolveYouTubePromptContext[\s\S]*resolveLegacyPromptContext\(storage\);/,
    'expected cache page to resolve the current youtube prompt context before deciding whether cached summaries are available'
  );
  assert.match(
    cachePageSource,
    /const entry = runtime && runtime\.resolvePromptAwareCacheEntry[\s\S]*await runtime\.resolvePromptAwareCacheEntry\(\{ url, storage, cache \}\)[\s\S]*await cache\.getCacheByPriority\([\s\S]*cache\.hashPrompt\('', promptContext\.promptHashSource\),[\s\S]*'youtube_summary'/,
    'expected the load-cache action to check for summaries inside the current youtube prompt namespace only, whether the source runtime bridge is available or not'
  );
});

test('cache page does not scrape YouTube DOM summaries back into cache after stream completion', () => {
  assert.match(
    cachePageSource,
    /const videoId = cache\.extractYouTubeId \? cache\.extractYouTubeId\(url\) : '';/,
    'expected onStreamDone to resolve the current YouTube video id before deciding whether to persist a DOM summary'
  );
  assert.match(
    cachePageSource,
    /if \(videoId\) return;/,
    'expected onStreamDone to skip DOM-to-cache persistence on YouTube pages so only the real summary pipeline writes YouTube cache'
  );
});
