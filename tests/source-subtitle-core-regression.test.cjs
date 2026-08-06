const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

async function loadSourceSubtitleCore() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, '..', 'src', 'subtitle', 'core.ts'),
  ).href
  return import(moduleUrl)
}

test('source subtitle core exposes timedtext variants in the same priority order', async () => {
  const subtitleCore = await loadSourceSubtitleCore()
  const variants = subtitleCore.buildTimedtextRequestVariants(
    'https://www.youtube.com/api/timedtext?v=abc123&lang=en&fmt=json3',
  )

  assert.deepEqual(
    variants.map((item) => item.format),
    ['json3', 'srv3', 'xml'],
  )
  assert.match(variants[0].url, /fmt=json3/)
  assert.match(variants[1].url, /fmt=srv3/)
  assert.doesNotMatch(variants[2].url, /fmt=/)
})

test('source subtitle core prefers same-language manual tracks over asr and translated tracks', async () => {
  const subtitleCore = await loadSourceSubtitleCore()
  const picked = subtitleCore.pickTrack(
    [
      { languageCode: 'en', kind: 'asr', baseUrl: 'https://example.com/en-asr' },
      { languageCode: 'en-US', baseUrl: 'https://example.com/en-manual' },
      {
        languageCode: 'en-US',
        isTranslated: true,
        baseUrl: 'https://example.com/en-translated&tlang=zh-CN',
      },
    ],
    'en-US',
  )

  assert.equal(picked.languageCode, 'en-US')
  assert.equal(picked.kind, undefined)
  assert.equal(Boolean(picked.isTranslated), false)
})

test('source subtitle core extracts player response and innertube api key from html', async () => {
  const subtitleCore = await loadSourceSubtitleCore()
  const html = `
    <script>
      var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc123"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"languageCode":"en","baseUrl":"https://www.youtube.com/api/timedtext?v=abc123&lang=en"}]}}};
      ytcfg.set({"INNERTUBE_API_KEY":"test-api-key-123"});
    </script>
  `

  const playerResponse = subtitleCore.extractYtInitialPlayerResponse(html)

  assert.equal(playerResponse.videoDetails.videoId, 'abc123')
  assert.equal(subtitleCore.extractInnertubeApiKey(html), 'test-api-key-123')
})
