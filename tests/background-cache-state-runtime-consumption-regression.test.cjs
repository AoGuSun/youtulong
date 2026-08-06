const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8',
)

test('background cache query side channel lazy-loads the source runtime and prefers the cache-state helper before the inline fallback remains as L1', () => {
  assert.match(
    source,
    /function _glarityResolveCacheStateWithRuntimeFallback\(/,
    'expected GLARITY_CACHE_QUERY side channel to centralize runtime/fallback cache-state resolution behind a dedicated local helper during structure convergence',
  )
  assert.match(
    source,
    /_gcCacheRuntimePromise=_glarityLoadBackgroundRuntime\(\)/,
    'expected GLARITY_CACHE_QUERY side channel to lazy-load the source runtime bridge',
  )
  assert.match(
    source,
    /typeof _gcCacheRuntime\.resolveSummaryCacheProbeState=="function"/,
    'expected GLARITY_CACHE_QUERY side channel to guard runtime delegation behind the exported resolveSummaryCacheProbeState helper',
  )
  assert.match(
    source,
    /resolveSummaryCacheProbeState\(\{url:_gcUrl2,storageResult:_gcR,cache:GlarityCache\}\)/,
    'expected GLARITY_CACHE_QUERY side channel to delegate state resolution to the source runtime helper',
  )
  assert.match(
    source,
    /_glarityResolveCacheStateWithRuntimeFallback\(\{url:_gcUrl2,storageResult:_gcR,cache:GlarityCache,provider:_gcProv,runtimePromise:_gcCacheRuntimePromise\}\)/,
    'expected GLARITY_CACHE_QUERY side channel to go through the local structure-convergence helper instead of open-coding runtime and fallback probe branches',
  )
  assert.match(
    source,
    /GlarityCache\.getCache\(_gcUrl2,_gcProv,"youtube_summary"\)/,
    'expected GLARITY_CACHE_QUERY side channel to retain the old inline exact-cache branch as the L1 fallback path',
  )
  assert.match(
    source,
    /GlarityCache\.getCacheAnyModel\(_gcUrl2,_gcProv,"youtube_summary"\)/,
    'expected GLARITY_CACHE_QUERY side channel to retain the old inline any-model branch as the L1 fallback path',
  )
})
