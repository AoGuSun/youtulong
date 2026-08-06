const test = require('node:test');
const assert = require('node:assert/strict');

const subtitleCore = require('../subtitle/subtitle-core.js');

test('buildTimedtextRequestVariants returns json3, srv3, and classic xml variants in order', () => {
  const variants = subtitleCore.buildTimedtextRequestVariants(
    'https://www.youtube.com/api/timedtext?v=abc123&lang=en&fmt=json3'
  );

  assert.deepEqual(
    variants.map((item) => item.format),
    ['json3', 'srv3', 'xml']
  );
  assert.match(variants[0].url, /fmt=json3/);
  assert.match(variants[1].url, /fmt=srv3/);
  assert.doesNotMatch(variants[2].url, /fmt=/);
});

test('pickTrack prefers same-language manual track over ASR and other-language manual tracks', () => {
  const picked = subtitleCore.pickTrack(
    [
      { languageCode: 'en', kind: 'asr', baseUrl: 'https://example.com/asr' },
      { languageCode: 'es', baseUrl: 'https://example.com/es-manual' },
      { languageCode: 'en-US', baseUrl: 'https://example.com/en-manual' }
    ],
    'en-US'
  );

  assert.equal(picked.languageCode, 'en-US');
  assert.equal(picked.kind, undefined);
});

test('pickTrack falls back to ASR when no manual track is available', () => {
  const picked = subtitleCore.pickTrack(
    [
      { languageCode: 'ja', kind: 'asr', baseUrl: 'https://example.com/ja-asr' },
      { languageCode: 'fr', kind: 'asr', baseUrl: 'https://example.com/fr-asr' }
    ],
    'ja-JP'
  );

  assert.equal(picked.languageCode, 'ja');
  assert.equal(picked.kind, 'asr');
});

test('pickTrack leaves translated tracks as the last fallback bucket', () => {
  const picked = subtitleCore.pickTrack(
    [
      { languageCode: 'en', kind: 'asr', baseUrl: 'https://example.com/en-asr' },
      { languageCode: 'en', isTranslated: true, baseUrl: 'https://example.com/en-translated&tlang=zh-CN' }
    ],
    'zh-CN'
  );

  assert.equal(picked.kind, 'asr');
  assert.equal(Boolean(picked.isTranslated), false);
});

test('extractYtInitialPlayerResponse parses nested player response JSON from html', () => {
  const html = `
    <script>
      var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc123","title":"hello } world"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"languageCode":"en","baseUrl":"https://www.youtube.com/api/timedtext?v=abc123&lang=en"}]}}};
    </script>
  `;

  const playerResponse = subtitleCore.extractYtInitialPlayerResponse(html);

  assert.equal(playerResponse.videoDetails.videoId, 'abc123');
  assert.equal(
    playerResponse.captions.playerCaptionsTracklistRenderer.captionTracks[0].languageCode,
    'en'
  );
});

test('extractInnertubeApiKey finds api key from html payload', () => {
  const html = `
    <script>
      ytcfg.set({"INNERTUBE_API_KEY":"test-api-key-123","INNERTUBE_CONTEXT_CLIENT_NAME":"1"});
    </script>
  `;

  assert.equal(subtitleCore.extractInnertubeApiKey(html), 'test-api-key-123');
});
