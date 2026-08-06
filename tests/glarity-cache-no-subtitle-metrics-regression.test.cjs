const test = require('node:test');
const assert = require('node:assert/strict');
const GlarityCache = require('../youtulong-cache.js');

const diag = GlarityCache.__test__;

test('no_subtitle records stay out of subtitle and summary failure counters', () => {
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'no-subtitle-video',
    entryType: 'direct_watch',
    finalDecision: 'no-subtitle',
    noSubtitle: true,
    subtitleSuccess: false,
    summarySuccess: false,
    version: '1.2.0'
  });

  const next = diag.updateSubtitleDiagAggregate(
    diag.createEmptySubtitleDiagAggregate(),
    record
  );

  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 0);
  assert.equal(next.noSubtitleTotal, 1);
  assert.equal(next.subtitleFail, 0);
  assert.equal(next.summaryFail, 0);
});

test('no_subtitle records stay out of scene and version failure counters', () => {
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'no-subtitle-scene-video',
    entryType: 'watch_to_watch',
    finalDecision: 'no-subtitle',
    noSubtitle: true,
    subtitleSuccess: false,
    summarySuccess: false,
    version: '1.2.0'
  });

  const next = diag.updateSubtitleDiagAggregate(
    diag.createEmptySubtitleDiagAggregate(),
    record
  );

  assert.equal(next.sceneStats.watch_to_watch.eligibleTotal, 0);
  assert.equal(next.sceneStats.watch_to_watch.noSubtitleTotal, 1);
  assert.equal(next.sceneStats.watch_to_watch.subtitleFail, 0);
  assert.equal(next.sceneStats.watch_to_watch.summaryFail, 0);
  assert.equal(next.versionStats['1.2.0'].eligibleTotal, 0);
  assert.equal(next.versionStats['1.2.0'].noSubtitleTotal, 1);
  assert.equal(next.versionStats['1.2.0'].subtitleFail, 0);
  assert.equal(next.versionStats['1.2.0'].summaryFail, 0);
});


test('isLive records stay out of eligible and path failure counters like no_subtitle', () => {
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'live-video',
    entryType: 'direct_watch',
    isLive: true,
    pathA: 'timeout',
    pathAAttemptState: 'timeout',
    gsc: 'miss',
    gscAttemptState: 'failed',
    finalDecision: 'failed',
    subtitleSuccess: false,
    summarySuccess: false,
    version: '2.0',
  });

  assert.equal(record.isLive, true);
  assert.equal(record.noSubtitle, true);
  assert.equal(record.finalDecision, 'no-subtitle');
  assert.equal(record.gscAttemptState, 'not_invoked');
  assert.equal(record.pathAAttemptState, 'not_invoked');

  const next = diag.updateSubtitleDiagAggregate(
    diag.createEmptySubtitleDiagAggregate(),
    record
  );

  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 0);
  assert.equal(next.noSubtitleTotal, 1);
  assert.equal(next.subtitleFail, 0);
  assert.equal(next.summaryFail, 0);
  const gsc = next.pathStats && next.pathStats.gsc;
  if (gsc) {
    assert.equal(Number(gsc.attempted || 0), 0);
    assert.equal(Number(gsc.fail || 0), 0);
  }
});
