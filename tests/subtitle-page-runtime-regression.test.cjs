const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
const injectorSource = fs.readFileSync(
  path.join(projectRoot, 'subtitle', 'injector.js'),
  'utf8',
)
const injectSource = fs.readFileSync(
  path.join(projectRoot, 'subtitle', 'inject.js'),
  'utf8',
)

const runtimePath = path.join(projectRoot, 'subtitle', 'subtitle-runtime.js')

function loadFreshRuntime() {
  delete globalThis.GlaritySubtitlePageRuntime
  delete require.cache[runtimePath]
  return require(runtimePath)
}

function createStorage() {
  const data = new Map()
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
    removeItem(key) {
      data.delete(key)
    },
    keys() {
      return Array.from(data.keys())
    },
  }
}

test('subtitle injector loads subtitle runtime before inject.js', () => {
  assert.match(
    injectorSource,
    /inject\('subtitle\/subtitle-core\.js'\)[\s\S]*inject\('subtitle\/subtitle-runtime\.js'\)[\s\S]*inject\('subtitle\/inject\.js'\)/,
    'expected subtitle injector to load subtitle/subtitle-runtime.js before subtitle/inject.js',
  )
})

test('subtitle page runtime exports the phase-1 contract on its dedicated page-runtime global', () => {
  const runtime = loadFreshRuntime()

  assert.equal(typeof runtime, 'object')
  assert.equal(typeof globalThis.GlaritySubtitlePageRuntime, 'object')
  ;[
    'bumpEpoch',
    'RequestContext',
    'commitSubtitle',
    'readSubtitle',
    'readSubtitleEntry',
  ].forEach((key) => {
    assert.ok(
      key in runtime,
      `expected subtitle page runtime to expose ${key}`,
    )
  })
})

test('subtitle page runtime marks stale request contexts after epoch changes', () => {
  const runtime = loadFreshRuntime()

  runtime.bumpEpoch('video-1')
  const ctx = new runtime.RequestContext('video-1', 'A')

  assert.equal(ctx.isStale(), false)

  runtime.bumpEpoch('video-1')

  assert.equal(ctx.isStale(), true)
})

test('subtitle page runtime commits subtitle buckets and exposes the latest entry through readSubtitle', () => {
  const runtime = loadFreshRuntime()
  const storage = createStorage()

  runtime.bumpEpoch('video-1')
  const ctx = new runtime.RequestContext('video-1', 'A')

  const ok = runtime.commitSubtitle(
    ctx,
    [{ tStartMs: 0, dDurationMs: 1000, text: 'hello world' }],
    { bodyFormatUsed: 'json3' },
    { storage },
  )

  assert.equal(ok, true)
  assert.equal(storage.getItem('__glarityCaptionAvailable__'), '1')
  assert.equal(
    storage.keys().some((key) => key.startsWith('__glaritySubtitleBucket__:video-1:')),
    true,
  )

  const read = runtime.readSubtitle('video-1', { storage })
  assert.deepEqual(read, [{ tStartMs: 0, dDurationMs: 1000, text: 'hello world' }])
})

test('subtitle page runtime stores rawEvents while readSubtitle keeps returning compressed events', () => {
  const runtime = loadFreshRuntime()
  const storage = createStorage()

  runtime.bumpEpoch('video-raw')
  const ctx = new runtime.RequestContext('video-raw', 'A')
  const compressedEvents = [
    { tStartMs: 0, dDurationMs: 60_000, text: 'compressed summary transcript' },
  ]
  const rawEvents = [
    { tStartMs: 0, dDurationMs: 1000, text: 'raw 0' },
    { tStartMs: 4000, dDurationMs: 1000, text: 'raw 4' },
    { tStartMs: 8000, dDurationMs: 1000, text: 'raw 8' },
  ]

  assert.equal(
    runtime.commitSubtitle(ctx, compressedEvents, { bodyFormatUsed: 'json3' }, { storage, rawEvents }),
    true,
  )

  assert.deepEqual(runtime.readSubtitle('video-raw', { storage }), compressedEvents)

  const entry = runtime.readSubtitleEntry('video-raw', { storage })
  assert.deepEqual(entry.events, compressedEvents)
  assert.deepEqual(entry.rawEvents, rawEvents)
  assert.equal(entry.meta.bodyFormatUsed, 'json3')
})

test('subtitle page runtime keeps the first winner and rejects stale commits', () => {
  const runtime = loadFreshRuntime()
  const storage = createStorage()

  runtime.bumpEpoch('video-2')
  const firstCtx = new runtime.RequestContext('video-2', 'A')
  const secondCtx = new runtime.RequestContext('video-2', 'B')

  assert.equal(
    runtime.commitSubtitle(firstCtx, [{ tStartMs: 0, dDurationMs: 1000, text: 'winner' }], {}, { storage }),
    true,
  )
  assert.equal(
    runtime.commitSubtitle(secondCtx, [{ tStartMs: 0, dDurationMs: 1000, text: 'late loser' }], {}, { storage }),
    false,
  )

  runtime.bumpEpoch('video-2')

  assert.equal(
    runtime.commitSubtitle(firstCtx, [{ tStartMs: 0, dDurationMs: 1000, text: 'stale' }], {}, { storage }),
    false,
  )
})

test('subtitle page runtime reports expired buckets as expired', () => {
  const runtime = loadFreshRuntime()
  const storage = createStorage()
  const realNow = Date.now

  try {
    Date.now = () => 1_000
    runtime.bumpEpoch('video-3')
    const ctx = new runtime.RequestContext('video-3', 'A')
    runtime.commitSubtitle(ctx, [{ tStartMs: 0, dDurationMs: 1000, text: 'old body' }], {}, { storage })
  } finally {
    Date.now = realNow
  }

  const diagCalls = []
  const read = runtime.readSubtitle('video-3', {
    storage,
    nowMs: 1_000 + 30 * 60 * 1000 + 1,
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch })
    },
  })

  assert.equal(read, null)
  assert.equal(diagCalls.at(-1).patch.gsc, 'expired')
})

test('subtitle inject phase-1 flow bumps epochs, starts active paths, and disables Path B', () => {
  assert.match(
    injectSource,
    /function bootstrapSubtitlePipeline\(videoId, reason\)[\s\S]*GlaritySubtitlePageRuntime\.bumpEpoch\(videoId\)[\s\S]*const ctxA = new GlaritySubtitlePageRuntime\.RequestContext\(videoId, 'A'\)[\s\S]*const ctxC = new GlaritySubtitlePageRuntime\.RequestContext\(videoId, 'C'\)[\s\S]*if \(isPathADevDisabled\(\)\) \{[\s\S]*markPathStatus\(videoId, 'pathA', 'disabled'\)[\s\S]*markPathAttemptState\(videoId, 'pathA', 'not_invoked'\)[\s\S]*\} else \{[\s\S]*_pathACurrentCtx = ctxA[\s\S]*\}[\s\S]*markPathStatus\(videoId, 'pathB', 'disabled', \{ failureStage: 'body_empty_evidence' \}\)[\s\S]*markPathAttemptState\(videoId, 'pathB', 'not_invoked'\)[\s\S]*innerTubeFetch\(ctxC\)/,
    'expected bootstrapSubtitlePipeline to start Path A/C after bumping the subtitle epoch while marking Path B disabled/not_invoked',
  )
  assert.match(
    injectSource,
    /const _initVideoId = new URLSearchParams\(location\.search\)\.get\('v'\)[\s\S]*if \(_initVideoId\) \{[\s\S]*bootstrapSubtitlePipeline\(_initVideoId, 'direct_watch'\)[\s\S]*window\.addEventListener\('yt-navigate-finish', \(\) => \{[\s\S]*if \(!videoId\) return[\s\S]*bootstrapSubtitlePipeline\(videoId, 'spa_navigate'\)/,
    'expected initial watch loads and yt-navigate-finish navigations to both reuse bootstrapSubtitlePipeline',
  )
})

test('subtitle inject phase-1 flow commits through the page runtime before writing the compatibility slot', () => {
  assert.match(
    injectSource,
    /function storeSubtitleEvents\(ctx, rawEvents, meta = \{\}\)[\s\S]*const events = chunkEvents\(rawEvents\)[\s\S]*GlaritySubtitlePageRuntime\.commitSubtitle\(ctx, events, meta, \{ storage: localStorage, rawEvents \}\)[\s\S]*localStorage\.setItem\('__subtitleContent__', JSON\.stringify\(\{[\s\S]*epoch: ctx\.epoch[\s\S]*\}\)\)/,
    'expected storeSubtitleEvents to commit through GlaritySubtitlePageRuntime before the phase-1 compatibility write',
  )
  assert.match(
    injectSource,
    /function fetchSubtitleTrack\(ctx, track, meta = \{\}\)/,
    'expected Path B/C body fetching to accept a request context instead of raw videoId/sourcePath pairs',
  )
  assert.match(
    injectSource,
    /function storeSubtitle\(ctx, responseText, meta = \{\}\)/,
    'expected Path A storage to accept a request context instead of reconstructing identity from the request URL',
  )
})

test('subtitle inject keeps the global error timer track-aware so slow subtitle bodies can still arrive', () => {
  assert.match(
    injectSource,
    /function hasSubtitleTrackEvidence\(videoId\)[\s\S]*subtitleState === 'tracks_ready'[\s\S]*innerTubeCaptionTrackCount[\s\S]*pathAAttemptState === 'started'/,
    'expected inject.js to centralize subtitle track evidence checks',
  )
  assert.match(
    injectSource,
    /function startErrorTimer\(videoId, startedAt = Date\.now\(\)\)[\s\S]*const timeoutMs = hasSubtitleTrackEvidence\(videoId\)[\s\S]*TRACK_CONFIRMED_ERROR_TIMEOUT_MS[\s\S]*DEFAULT_ERROR_TIMEOUT_MS[\s\S]*setTimeout/,
    'expected the global subtitle error timer to use a longer timeout after tracks are confirmed',
  )
})
