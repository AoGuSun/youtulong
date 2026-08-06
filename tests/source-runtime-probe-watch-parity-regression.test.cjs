const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const subtitleCore = require('../subtitle/subtitle-core.js');

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'subtitle', 'runtime.js'),
).href;

async function loadRuntimeBridge() {
  return import(runtimeModuleUrl);
}

function loadLegacySubtitleServiceWithCore() {
  const modulePath = path.join(__dirname, '..', 'subtitle', 'subtitle-content-service.js');
  delete require.cache[modulePath];
  const previous = globalThis.GlaritySubtitleCore;
  globalThis.GlaritySubtitleCore = subtitleCore;
  try {
    return require(modulePath);
  } finally {
    if (typeof previous === 'undefined') delete globalThis.GlaritySubtitleCore;
    else globalThis.GlaritySubtitleCore = previous;
  }
}

async function probeBoth(html) {
  const runtime = await loadRuntimeBridge();
  const legacy = loadLegacySubtitleServiceWithCore();
  const options = {
    nowSeconds: 1_700_000_000,
    fetchImpl: async () => ({
      text: async () => html,
    }),
    patchDiag() {},
  };
  const [sourceResult, legacyResult] = await Promise.all([
    runtime.probeWatchPage('video-123', options),
    legacy.probeWatchPage('video-123', options),
  ]);
  return { sourceResult, legacyResult };
}

function normalizeProbeResult(result) {
  return {
    subtitleState: result.subtitleState,
    transcriptLangOptionsWithLink: result.transcriptLangOptionsWithLink.map((item) => ({
      language: item.language,
      languageCode: item.languageCode,
      link: item.link,
    })),
    category: result.category,
    keywords: result.keywords,
    duration: result.duration,
    uploadDate: result.uploadDate,
    ownerChannelName: result.ownerChannelName,
    description: result.description,
  };
}

test('source runtime probeWatchPage matches legacy service when watch html uses ytInitialPlayerResponse assignment', async () => {
  const { sourceResult, legacyResult } = await probeBoth(`
    <html>
      <head>
        <meta itemprop="genre" content="Education" />
        <script>
          window["ytInitialPlayerResponse"] = {"videoDetails":{"lengthSeconds":"245"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"name":{"simpleText":"English"},"baseUrl":"https://www.youtube.com/api/timedtext?v=video-123&lang=en","languageCode":"en"}]}}};
        </script>
      </head>
      <body>
        "ownerChannelName":"Parity Channel"
        "shortDescription":"Line one with enough detail to keep.\\nLine two keeps the cleaned description alive."
      </body>
    </html>
  `);

  assert.deepEqual(normalizeProbeResult(sourceResult), normalizeProbeResult(legacyResult));
});

test('source runtime probeWatchPage matches legacy service when watch html only exposes captions JSON fallback', async () => {
  const { sourceResult, legacyResult } = await probeBoth(`
    <html>
      <head>
        <meta itemprop="genre" content="Education" />
      </head>
      <body>
        "captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"name":{"simpleText":"English"},"baseUrl":"https://www.youtube.com/api/timedtext?v=video-123&lang=en","languageCode":"en"}]}},"videoDetails":{"lengthSeconds":"245"}
        "ownerChannelName":"Fallback Channel"
        "shortDescription":"Fallback caption path still needs enough cleaned description to stay alive."
      </body>
    </html>
  `);

  assert.deepEqual(normalizeProbeResult(sourceResult), normalizeProbeResult(legacyResult));
});
