const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const cachePageSource = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache-page.js'),
  'utf8'
);

test('cache page first-cut runtime consumption loads the source cache runtime bridge from src/cache/runtime.js', () => {
  assert.match(
    cachePageSource,
    /import\s*\(\s*chrome\.runtime\.getURL\('src\/cache\/runtime\.js'\)\s*\)/,
    'expected old cache page runtime to lazy-load the source cache runtime bridge'
  );
});

test('cache page first-cut runtime consumption delegates prompt-aware cache lookup to the runtime bridge', () => {
  assert.match(
    cachePageSource,
    /resolvePromptAwareCacheEntry\s*\(\s*\{/,
    'expected old cache page runtime to delegate prompt-aware cache lookup to the source runtime bridge'
  );
  assert.match(
    cachePageSource,
    /resolveYouTubePromptContext\s*\(\s*storage\s*\)/,
    'expected stream-done cache writes to use the shared prompt context from the runtime bridge'
  );
});

test('cache page first-cut runtime consumption delegates panel height helpers to the runtime bridge', () => {
  assert.match(
    cachePageSource,
    /runtime\.clearPanelHeight\s*\(\s*card\s*\)/,
    'expected minimized panel height clearing to delegate to the source runtime bridge'
  );
  assert.match(
    cachePageSource,
    /runtime\.applyPanelHeight\s*\(\s*player\s*,\s*card\s*,/,
    'expected expanded panel height application to delegate to the source runtime bridge'
  );
});

test('cache page first-cut runtime consumption records summary timing milestones on the same subtitle diagnostic session', () => {
  assert.match(
    cachePageSource,
    /summaryRequestStartedAt/,
    'expected cache page to mark when the summary request starts',
  );
  assert.match(
    cachePageSource,
    /summaryFirstVisibleAt/,
    'expected cache page to mark the first visible summary timestamp',
  );
  assert.match(
    cachePageSource,
    /summaryCompletedAt/,
    'expected cache page to mark when the summary stream is fully done',
  );
  assert.match(
    cachePageSource,
    /timingExcludedReason:\s*'stale_session'/,
    'expected cache page to exclude stale cross-navigation sessions from timing aggregates',
  );
  assert.match(
    cachePageSource,
    /recordId/,
    'expected cache page to patch the same subtitle diagnostic record instead of creating a second row',
  );
});

test('cache page marks the first visible summary as success and does not downgrade visible summaries back to failed', () => {
  assert.match(
    cachePageSource,
    /const effectiveSuccess = !!success \|\| _summaryHasText;/,
    'expected cache page to keep a summary session successful once visible text has already appeared',
  );
  assert.match(
    cachePageSource,
    /summarySuccess:\s*true,\s*[\s\S]*summaryStatus:\s*'success'[\s\S]*summaryFirstVisibleAt/,
    'expected cache page to mark the first visible summary milestone as a successful summary arrival instead of keeping it pending',
  );
  assert.match(
    cachePageSource,
    /sessionStartedAt:\s*_requestSessionStartedAt[\s\S]*summaryRequestStartedAt:\s*Date\.now\(\)/,
    'expected summary request patches to refresh the current page-session timing before recording request-start timestamps',
  );
});

test('cache page resets summary timing baseline per video session instead of pinning it to content-script boot', () => {
  assert.doesNotMatch(
    cachePageSource,
    /const PAGE_SESSION_STARTED_AT = Date\.now\(\);/,
    'expected cache page to stop pinning summary timing to a fixed content-script boot timestamp',
  );
  assert.match(
    cachePageSource,
    /let _pageSessionStartedAt = Date\.now\(\);/,
    'expected cache page to keep a mutable page-session start timestamp that can move with the current video session',
  );
  assert.match(
    cachePageSource,
    /function resetPageSessionForVideo\(videoId = ''\)/,
    'expected cache page to define a per-video page-session reset helper',
  );
  assert.match(
    cachePageSource,
    /function getPageSessionStartedAt\(videoId = ''\)/,
    'expected cache page to resolve timing baselines through a per-video session helper',
  );
  assert.match(
    cachePageSource,
    /const currentVideoId = getCurrentVideoId\(window\.GlarityCache,\s*window\.location\.href\);[\s\S]*const shouldReset = \([\s\S]*normalizedVideoId === currentVideoId[\s\S]*\);[\s\S]*if \(shouldReset\) \{\s*resetPageSessionForVideo\(normalizedVideoId\);/s,
    'expected cache page to refresh the timing baseline only when the target video becomes the current page video, without rewinding stale sessions',
  );
  assert.match(
    cachePageSource,
    /window\.addEventListener\('yt-navigate-finish', \(\) => \{[\s\S]*const currentVideoId = getCurrentVideoId\(window\.GlarityCache,\s*window\.location\.href\);[\s\S]*resetPageSessionForVideo\(currentVideoId\);/s,
    'expected SPA watch-to-watch navigation to reset the current video timing baseline before timing metrics continue',
  );
});

test('cache page syncs visible cache summaries back into the same subtitle diagnostic record as success', () => {
  assert.match(
    cachePageSource,
    /async function syncVisibleSummarySuccess\(\)/,
    'expected cache page to define a visible-summary reconciler for live and cached summaries',
  );
  assert.match(
    cachePageSource,
    /summarySource:\s*shouldTreatVisibleSummaryAsCache\s*\?\s*'cache'\s*:\s*'subtitle_pipeline'/,
    'expected visible-summary reconciliation to distinguish fresh subtitle-pipeline summaries from cache hits',
  );
  assert.match(
    cachePageSource,
    /function hasNoSubtitleDiag\(diag\)/,
    'expected cache page to centralize no-subtitle detection before reconciling visible summaries',
  );
  assert.match(
    cachePageSource,
    /if \(hasNoSubtitleDiag\(diag\)\) return diag;/,
    'expected visible-summary reconciliation to stop upgrading no-subtitle sessions into summary success states',
  );
  assert.match(
    cachePageSource,
    /\[data-glarity-no-transcript\], #gc-no-transcript-actions/,
    'expected cache page summary-text reads to ignore the no-transcript action block so no-subtitle pages do not look like successful summaries',
  );
  assert.match(
    cachePageSource,
    /syncVisibleSummarySuccess\(\);/,
    'expected cache page to run visible-summary reconciliation from the shadow-root watch loop',
  );
  assert.match(
    cachePageSource,
    /summaryLoadKind:\s*'cache'/,
    'expected cached-summary reconciliation to persist a dedicated cache load kind instead of relying on the old decision fields',
  );
});

test('cache page still treats a visible old summary as cache when an earlier-session summary record exists', () => {
  assert.match(
    cachePageSource,
    /const shouldTreatVisibleSummaryAsCache = !hasRequestStarted \|\| !hasCurrentRequestStreamText \|\| hasPreviousSessionSummary\(diag,\s*timing\)/,
    'expected visible-summary reconciliation to keep classifying old summaries as cache hits when only a previous-session summary record exists',
  );
  assert.match(
    cachePageSource,
    /summarySource:\s*shouldTreatVisibleSummaryAsCache\s*\?\s*'cache'\s*:\s*'subtitle_pipeline'/,
    'expected old-summary reconciliation to preserve cache source instead of downgrading to subtitle_pipeline after a new request starts',
  );
  assert.match(
    cachePageSource,
    /function hasPreviousSessionSummary\(diag,\s*timing = \{\}\)/,
    'expected cache page to centralize previous-session summary detection for old-summary cache hits',
  );
});

test('cache page treats a visible summary as cache until the current request has actually emitted stream text', () => {
  assert.match(
    cachePageSource,
    /function hasCurrentRequestStreamTextSeen\(videoId\)/,
    'expected cache page to track whether the current request has produced any stream text before classifying visible summaries as fresh results',
  );
  assert.match(
    cachePageSource,
    /const hasCurrentRequestStreamText = hasCurrentRequestStreamTextSeen\(videoId\);/,
    'expected visible-summary reconciliation to consult the current-request stream-text flag before choosing cache vs fresh summary source',
  );
  assert.match(
    cachePageSource,
    /window\.__glarity_summary_request_video_id = _requestVideoId \|\| '';/,
    'expected request start handling to stamp the current request video id for later cache-vs-fresh summary classification',
  );
  assert.match(
    cachePageSource,
    /window\.__glarity_summary_stream_text_seen = false;/,
    'expected request start handling to reset the current-request stream-text flag before new summary traffic arrives',
  );
  assert.match(
    cachePageSource,
    /if \(liveText\) \{[\s\S]*window\.__glarity_summary_stream_text_seen = true;/,
    'expected live stream text handling to mark that the current request has produced fresh summary content',
  );
});

test('cache page forwards cached-summary load kind into aggregate subtitle diagnostic storage', () => {
  assert.match(
    cachePageSource,
    /recordSubtitleDiag\(\{[\s\S]*summaryLoadKind:\s*resolvedPatch\.summaryLoadKind\s*\|\|\s*diag\.summaryLoadKind\s*\|\|\s*''/s,
    'expected cache page aggregate writes to preserve cached-summary load kind so the diagnostics settings rows can show 旧摘要',
  );
});

test('cache page forwards local subtitle outcome context when syncing summary timing', () => {
  assert.match(
    cachePageSource,
    /recordSubtitleDiag\(\{[\s\S]*subtitleState:\s*diag\.subtitleState\s*\|\|\s*''[\s\S]*subtitleStatus:\s*diag\.subtitleStatus\s*\|\|\s*''[\s\S]*subtitleSuccess:\s*diag\.subtitleSuccess[\s\S]*tracksConfirmed:\s*diag\.tracksConfirmed[\s\S]*winningPath:\s*diag\.winningPath\s*\|\|\s*''[\s\S]*finalSource:\s*diag\.finalSource\s*\|\|\s*''[\s\S]*pathA:\s*diag\.pathA\s*\|\|\s*'unknown'[\s\S]*pathC:\s*diag\.pathC\s*\|\|\s*'unknown'[\s\S]*qo0:\s*diag\.qo0\s*\|\|\s*'unknown'[\s\S]*gsc:\s*diag\.gsc\s*\|\|\s*'unknown'/s,
    'expected summary timing aggregate writes to carry the local subtitle result and path context instead of creating summary-success/subtitle-failed false negatives',
  );
});

test('cache page seeds a record id before syncing cached-summary success into aggregate storage', () => {
  assert.match(
    cachePageSource,
    /function createSubtitleDiagSeed\(videoId, current = null\)/,
    'expected cache page to create a diagnostic seed when visible cached summaries appear before subtitle diagnostics have created a record id',
  );
  assert.match(
    cachePageSource,
    /recordId:\s*\(current && current\.recordId\)\s*\|\|/,
    'expected cache page diagnostic seeds to guarantee a recordId so cache-hit summary success can be recorded into aggregate storage',
  );
  assert.match(
    cachePageSource,
    /const current = readSubtitleDiag\(videoId\);[\s\S]*const next = \{\s*\.\.\.createSubtitleDiagSeed\(videoId, current\)/s,
    'expected cache page local diag patches to start from a seeded diagnostic object instead of an empty object',
  );
});

test('cache page refuses to downgrade an already visible summary back to pending', () => {
  assert.match(
    cachePageSource,
    /function resolveSummaryDiagPatch\(diag, patch = \{\}\)/,
    'expected cache page to centralize summary patch resolution before persisting diagnostics',
  );
  assert.match(
    cachePageSource,
    /patch\.summaryStatus === 'pending'[\s\S]*diag\.summaryStatus === 'success'[\s\S]*diag\.summarySuccess === true/,
    'expected pending cache-page writes to preserve an already successful visible-summary state',
  );
});

test('cache page shows actionable guidance for YouTube subtitle request limits', () => {
  assert.match(
    cachePageSource,
    /limited:\s*'YouTube 限制了当前设备或网络的字幕请求，请清除 YouTube 页面缓存或更换代理节点后重试'/,
    'expected limited subtitle states to explain cache clearing or VPN node switching instead of a generic plugin failure',
  );
  assert.match(
    cachePageSource,
    /captionFlag === '1' \|\| captionFlag === 'error' \|\| captionFlag === 'captcha' \|\| captionFlag === 'limited'/,
    'expected limited subtitle states to keep the retry-subtitle action visible',
  );
});
