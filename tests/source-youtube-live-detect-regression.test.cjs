const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'cache', 'youtube-live-detect.js'),
).href

async function load() {
  return import(moduleUrl)
}

test('detectPlayerResponseLive recognizes isLive and isLiveNow', async () => {
  const { detectPlayerResponseLive } = await load()
  assert.equal(detectPlayerResponseLive({ videoDetails: { isLive: true } }), true)
  assert.equal(
    detectPlayerResponseLive({
      microformat: { playerMicroformatRenderer: { liveBroadcastDetails: { isLiveNow: true } } },
    }),
    true,
  )
  assert.equal(detectPlayerResponseLive({ playabilityStatus: { liveStreamability: {} } }), true)
  assert.equal(detectPlayerResponseLive({ videoDetails: { isLiveContent: true } }), false)
  assert.equal(detectPlayerResponseLive({ videoDetails: { isLive: false } }), false)
})

test('detectYouTubeLiveNow uses player live control DOM', async () => {
  const { detectYouTubeLiveNow } = await load()
  const badge = {
    className: 'ytp-live',
    classList: { contains: (v) => v === 'ytp-live' },
    getBoundingClientRect: () => ({ width: 40, height: 20, top: 10, left: 10 }),
  }
  const doc = {
    defaultView: {
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    },
    querySelector(sel) {
      if (String(sel).includes('ytp-live')) return badge
      return null
    },
  }
  const result = detectYouTubeLiveNow(doc, { requireStrongSignal: true })
  assert.equal(result.live, true)
  assert.ok(result.signals.includes('player_live_control'))
})

test('detectYouTubeLiveNow ignores bare /watch URL without live signals', async () => {
  const { detectYouTubeLiveNow } = await load()
  const doc = {
    defaultView: { getComputedStyle: () => ({ display: 'none' }) },
    querySelector() { return null },
  }
  const result = detectYouTubeLiveNow(doc, {
    href: 'https://www.youtube.com/watch?v=abc',
    requireStrongSignal: true,
    playerResponse: { videoDetails: { isLive: false } },
  })
  assert.equal(result.live, false)
})


test('hidden leftover ytp-live chrome does not count as live now', async () => {
  const { detectYouTubeLiveNow } = await load()
  const hidden = {
    className: 'ytp-live',
    classList: { contains: (v) => v === 'ytp-live' },
    getBoundingClientRect: () => ({ width: 40, height: 20, top: 10, left: 10 }),
  }
  const doc = {
    defaultView: {
      getComputedStyle: () => ({ display: 'none', visibility: 'hidden', opacity: '0' }),
    },
    querySelector(sel) {
      if (String(sel).includes('ytp-live')) return hidden
      return null
    },
  }
  const result = detectYouTubeLiveNow(doc, {
    requireStrongSignal: true,
    href: 'https://www.youtube.com/watch?v=GV4T3FPE4c4',
    playerResponse: { videoDetails: { videoId: 'GV4T3FPE4c4', isLive: false } },
  })
  assert.equal(result.live, false)
})

test('stale playerResponse from another live videoId is ignored', async () => {
  const { detectPlayerResponseLive } = await load()
  assert.equal(
    detectPlayerResponseLive(
      { videoDetails: { videoId: 'LIVE123', isLive: true } },
      { expectedVideoId: 'GV4T3FPE4c4' },
    ),
    false,
  )
  assert.equal(
    detectPlayerResponseLive(
      { videoDetails: { videoId: 'GV4T3FPE4c4', isLive: true } },
      { expectedVideoId: 'GV4T3FPE4c4' },
    ),
    true,
  )
})
