const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const injectSource = fs.readFileSync(
  path.join(__dirname, '..', 'subtitle', 'inject.js'),
  'utf8',
);

test('subtitle inject defines dedicated bootstrap/reset helpers for SPA subtitle recovery', () => {
  assert.match(
    injectSource,
    /function bootstrapSubtitlePipeline\(videoId, reason\)/,
    'expected inject.js to define a unified subtitle bootstrap helper for initial watch loads and SPA navigations',
  );
  assert.match(
    injectSource,
    /function resetSubtitlePipelineState\(videoId\)/,
    'expected inject.js to define a dedicated subtitle state reset helper for SPA recovery',
  );
});

test('subtitle inject routes initial watch loads and yt-navigate-finish through the shared bootstrap helper', () => {
  assert.match(
    injectSource,
    /const _initVideoId = new URLSearchParams\(location\.search\)\.get\('v'\)[\s\S]*if \(_initVideoId\) \{[\s\S]*bootstrapSubtitlePipeline\(_initVideoId, 'direct_watch'\)/,
    'expected initial watch loads to route through bootstrapSubtitlePipeline instead of duplicating startup logic inline',
  );
  assert.match(
    injectSource,
    /window\.addEventListener\('yt-navigate-finish', \(\) => \{[\s\S]*if \(!videoId\) return[\s\S]*bootstrapSubtitlePipeline\(videoId, 'spa_navigate'\)/,
    'expected yt-navigate-finish to reuse bootstrapSubtitlePipeline instead of keeping a second startup branch inline',
  );
});

test('subtitle inject reset helper clears the current SPA failure carry-over state before restarting', () => {
  assert.match(
    injectSource,
    /function resetSubtitlePipelineState\(videoId\) \{[\s\S]*clearTimeout\(_errorTimer\)[\s\S]*clearTimeout\(_spaBootstrapRetryTimer\)[\s\S]*delete _raceWon\[videoId\][\s\S]*localStorage\.removeItem\('__glarityCaptionAvailable__'\)[\s\S]*_pathACurrentCtx = null/,
    'expected resetSubtitlePipelineState to clear the timers, race winner, caption marker, and current Path A context before restarting subtitles for the next SPA video',
  );
});

test('subtitle inject bootstrap helper performs a single-shot SPA retry only when all paths remained not_invoked', () => {
  assert.match(
    injectSource,
    /bootstrapSubtitlePipeline\(videoId, 'spa_retry'\)/,
    'expected bootstrapSubtitlePipeline to support a dedicated spa_retry re-entry path',
  );
  assert.match(
    injectSource,
    /pathAAttemptState === 'not_invoked'[\s\S]*pathBAttemptState === 'not_invoked'[\s\S]*pathCAttemptState === 'not_invoked'[\s\S]*innerTubeClientsTried[\s\S]*bodyFormatsTried/,
    'expected the SPA retry watchdog to only trigger when A\/B\/C never started and no InnerTube/body attempts were recorded',
  );
  assert.match(
    injectSource,
    /const activeVideoId = new URLSearchParams\(location\.search\)\.get\('v'\)[\s\S]*if \(activeVideoId !== videoId\) return/,
    'expected the SPA retry watchdog to bail out when the page has already navigated to a different video before the timeout fires',
  );
});
