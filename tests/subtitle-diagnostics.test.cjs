const test = require('node:test');
const assert = require('node:assert/strict');
const GlarityCache = require('../youtulong-cache.js');

const diag = GlarityCache.__test__;

test('exposes subtitle diagnostics test helpers', () => {
  assert.ok(diag, 'expected __test__ exports');
  assert.equal(typeof diag.normalizeDiagSampleLimit, 'function');
  assert.equal(typeof diag.createEmptySubtitleDiagAggregate, 'function');
  assert.equal(typeof diag.mergeSubtitleDiagRecord, 'function');
  assert.equal(typeof diag.replaceSubtitleDiagAggregateRecord, 'function');
  assert.equal(typeof diag.sanitizeSubtitleDiagRecord, 'function');
  assert.equal(typeof diag.sanitizeSubtitleDiagAggregate, 'function');
  assert.equal(typeof diag.updateSubtitleDiagAggregate, 'function');
  assert.equal(typeof diag.computeSubtitleDiagAggregateFromRecords, 'function');
  assert.equal(typeof diag.computeSubtitleDiagTimingAggregateFromRecords, 'function');
  assert.equal(typeof diag.mergeRecentSubtitleDiagRecords, 'function');
  assert.equal(typeof diag.selectRecentEligibleSubtitleDiagRecords, 'function');
  assert.equal(typeof diag.buildSubtitleDiagHealth, 'function');
  assert.equal(typeof diag.selectLatestSubtitleDiagRecord, 'function');
  assert.equal(typeof GlarityCache.getRecentSubtitleDiagTimingAggregate, 'function');
});

test('normalizes sample retention limit to supported values', () => {
  assert.equal(diag.normalizeDiagSampleLimit(), 200);
  assert.equal(diag.normalizeDiagSampleLimit(100), 100);
  assert.equal(diag.normalizeDiagSampleLimit(200), 200);
  assert.equal(diag.normalizeDiagSampleLimit(500), 500);
  assert.equal(diag.normalizeDiagSampleLimit(999), 200);
});

test('sanitizes a subtitle diagnostic record with defaults', () => {
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'abc123',
    entryType: 'home_to_watch',
    pathA: 'success',
    pathAAttemptState: 'success',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    resolutionType: 'success',
    subtitleSuccess: true,
    summarySuccess: false,
    bodyFormatsTried: ['json3', 'srv3'],
    bodyFormatUsed: 'srv3',
    innerTubeClientsTried: ['ANDROID', 'WEB'],
    innerTubeClientResults: [
      {
        client: 'ANDROID',
        fetchStatus: 'ok',
        decision: 'soft_blocked',
        elapsedMs: 812,
        playabilityStatus: 'OK',
        hasCaptions: false,
        captionTrackCount: 0,
        enteredBodyFetch: false,
        bodyFetchSuccess: false,
        lateAfterRace: false,
      },
      {
        client: 'WEB',
        fetchStatus: 'ok',
        decision: 'success',
        elapsedMs: 433,
        playabilityStatus: 'OK',
        hasCaptions: true,
        captionTrackCount: 2,
        enteredBodyFetch: true,
        bodyFetchSuccess: true,
        lateAfterRace: false,
      }
    ],
    innerTubeClientUsed: 'WEB',
    innerTubeTrackSource: 'WEB',
    innerTubeFinalStatus: 'success',
    innerTubePlayabilityStatus: 'OK',
    innerTubeCaptionTrackCount: 2,
    trackKindUsed: 'manual',
    trackLanguageUsed: 'en-us',
    trackIsAsr: false,
    trackIsTranslated: false,
    htmlFallbackUsed: true,
    htmlFallbackStage: 'pathB_script_player_response',
    failureStage: 'body',
    riskTags: ['early_fail'],
    failureReasons: ['timeout'],
    version: '1.2.0'
  });

  assert.equal(record.videoId, 'abc123');
  assert.equal(record.entryType, 'home_to_watch');
  assert.equal(record.pathA, 'success');
  assert.equal(record.pathB, 'unknown');
  assert.equal(record.pathAAttemptState, 'success');
  assert.equal(record.pathBAttemptState, 'not_invoked');
  assert.equal(record.qo0, 'unknown');
  assert.equal(record.finalDecision, 'success');
  assert.equal(record.finalSource, 'A');
  assert.equal(record.winningPath, 'A');
  assert.equal(record.subtitleStatus, 'success');
  assert.equal(record.summaryStatus, 'failed');
  assert.equal(record.subtitleSource, 'A');
  assert.equal(record.summarySource, 'subtitle_pipeline');
  assert.equal(record.summaryType, 'youtube_summary');
  assert.equal(record.promptHash, '');
  assert.equal(record.resolutionType, 'success');
  assert.equal(record.subtitleSuccess, true);
  assert.equal(record.summarySuccess, false);
  assert.equal(record.tracksConfirmed, false);
  assert.equal(record.noSubtitle, false);
  assert.equal('retryCount' in record, false);
  assert.equal('retryState' in record, false);
  assert.equal('retryOutcome' in record, false);
  assert.equal('retryReason' in record, false);
  assert.deepEqual(record.bodyFormatsTried, ['json3', 'srv3']);
  assert.equal(record.bodyFormatUsed, 'srv3');
  assert.deepEqual(record.innerTubeClientsTried, ['ANDROID', 'WEB']);
  assert.deepEqual(record.innerTubeClientResults, [
    {
      client: 'ANDROID',
      fetchStatus: 'ok',
      httpStatus: 0,
      decision: 'soft_blocked',
      elapsedMs: 812,
      playabilityStatus: 'OK',
      hasCaptions: false,
      captionTrackCount: 0,
      enteredBodyFetch: false,
      bodyFetchSuccess: false,
      lateAfterRace: false,
    },
    {
      client: 'WEB',
      fetchStatus: 'ok',
      httpStatus: 0,
      decision: 'success',
      elapsedMs: 433,
      playabilityStatus: 'OK',
      hasCaptions: true,
      captionTrackCount: 2,
      enteredBodyFetch: true,
      bodyFetchSuccess: true,
      lateAfterRace: false,
    }
  ]);
  assert.equal(record.innerTubeClientUsed, 'WEB');
  assert.equal(record.innerTubeTrackSource, 'WEB');
  assert.equal(record.innerTubeFinalStatus, 'success');
  assert.equal(record.innerTubePlayabilityStatus, 'OK');
  assert.equal(record.innerTubeCaptionTrackCount, 2);
  assert.equal(record.trackKindUsed, 'manual');
  assert.equal(record.trackLanguageUsed, 'en-us');
  assert.equal(record.trackIsAsr, false);
  assert.equal(record.trackIsTranslated, false);
  assert.equal(record.htmlFallbackUsed, true);
  assert.equal(record.htmlFallbackStage, 'pathB_script_player_response');
  assert.equal(record.failureStage, 'body');
  assert.deepEqual(record.riskTags, ['early_fail']);
  assert.deepEqual(record.failureReasons, ['timeout']);
  assert.equal(record.version, '1.2.0');
  assert.equal(typeof record.id, 'string');
  assert.equal(typeof record.timestamp, 'number');
});

test('sanitizeSubtitleDiagRecord drops retry fields from current schema', () => {
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'video-clean',
    retryCount: 2,
    retryState: 'retry_failed',
    retryOutcome: 'failed_after_retry',
    retryReason: 'qo0_tracks_but_gsc_miss',
  });

  assert.equal('retryCount' in record, false);
  assert.equal('retryState' in record, false);
  assert.equal('retryOutcome' in record, false);
  assert.equal('retryReason' in record, false);
});

test('sanitizes subtitle diagnostic timing fields and derives valid durations', () => {
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'timing-video',
    finalDecision: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    timingVersion: 1,
    timing: {
      sessionStartedAt: 1000,
      subtitleProbeStartedAt: 1100,
      subtitleReadyAt: 2500,
      summaryRequestStartedAt: 2600,
      summaryFirstVisibleAt: 4200,
      summaryCompletedAt: 5000,
      openToSubtitleMs: 999999,
      summaryFirstVisibleMs: -1,
    },
    version: '1.2.0',
  });

  assert.equal(record.timingVersion, 1);
  assert.deepEqual(record.timing, {
    sessionStartedAt: 1000,
    subtitleProbeStartedAt: 1100,
    subtitleReadyAt: 2500,
    summaryRequestStartedAt: 2600,
    summaryFirstVisibleAt: 4200,
    summaryCompletedAt: 5000,
    openToSubtitleMs: 1500,
    subtitleProbeMs: 1400,
    subtitleToSummaryStartMs: 100,
    summaryFirstVisibleMs: 1600,
    openToSummaryFirstVisibleMs: 3200,
    openToSummaryDoneMs: 4000,
  });

  const invalid = diag.sanitizeSubtitleDiagRecord({
    videoId: 'invalid-timing-video',
    finalDecision: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    timingVersion: 1,
    timing: {
      sessionStartedAt: 5000,
      subtitleProbeStartedAt: 5100,
      subtitleReadyAt: 4000,
      summaryRequestStartedAt: 3900,
      summaryFirstVisibleAt: 3800,
      summaryCompletedAt: 3700,
    },
    version: '1.2.0',
  });

  assert.equal(invalid.timingVersion, 1);
  assert.equal(invalid.timing.openToSubtitleMs, null);
  assert.equal(invalid.timing.subtitleProbeMs, null);
  assert.equal(invalid.timing.subtitleToSummaryStartMs, null);
  assert.equal(invalid.timing.summaryFirstVisibleMs, null);
  assert.equal(invalid.timing.openToSummaryFirstVisibleMs, null);
  assert.equal(invalid.timing.openToSummaryDoneMs, null);

  const legacy = diag.sanitizeSubtitleDiagRecord({
    videoId: 'legacy-video',
    version: '1.2.0',
  });

  assert.equal(legacy.timingVersion, 0);
  assert.equal(legacy.timing, null);
  assert.equal(legacy.timingExcludedReason, '');
});

test('updates aggregate counters from a diagnostic record', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'abc123',
    prevPageType: 'home',
    entryType: 'home_to_watch',
    pathA: 'success',
    pathAAttemptState: 'success',
    pathB: 'no-tracks',
    pathBAttemptState: 'failed',
    pathC: 'empty',
    pathCAttemptState: 'failed',
    qo0: 'parse-fail',
    qo0AttemptState: 'failed',
    gsc: 'wrong-video',
    gscAttemptState: 'failed',
    finalDecision: 'failed',
    finalSource: 'none',
    winningPath: 'A',
    resolutionType: 'late_success_after_fail',
    subtitleSuccess: false,
    summarySuccess: false,
    tracksConfirmed: false,
    noSubtitle: false,
    failureReasons: ['Qo0 parse-fail', 'gSC wrong-video'],
    riskTags: ['spa_timing', 'wrong_video'],
    version: '1.2.0'
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 1);
  assert.equal(next.subtitleFail, 1);
  assert.equal(next.summaryFail, 1);
  assert.equal(next.tracksTotal, 0);
  assert.equal(next.noSubtitleTotal, 0);
  assert.equal(next.sceneStats.home_to_watch.total, 1);
  assert.equal(next.sceneStats.home_to_watch.eligibleTotal, 1);
  assert.equal(next.sceneStats.home_to_watch.subtitleFail, 1);
  assert.equal(next.sceneStats.home_to_watch.tracksTotal, 0);
  assert.equal(next.versionStats['1.2.0'].total, 1);
  assert.equal(next.versionStats['1.2.0'].eligibleTotal, 1);
  assert.equal(next.versionStats['1.2.0'].noSubtitleTotal, 0);
  assert.equal(next.reasonStats['Qo0 parse-fail'], 1);
  assert.equal(next.reasonStats['gSC wrong-video'], 1);
  assert.equal(next.riskStats['spa_timing'], 1);
  assert.equal(next.riskStats['wrong_video'], 1);
  assert.equal(next.winnerStats.A, 1);
  assert.equal(next.resolutionStats.late_success_after_fail, 1);
  assert.equal('retryStats' in next, false);
  assert.equal(next.pathStats.pathA.attempted, 1);
  assert.equal(next.pathStats.pathA.success, 1);
  assert.equal(next.pathStats.pathA.winner, 1);
  assert.equal(next.pathStats.pathA.byAttemptState.success, 1);
  assert.equal(next.pathStats.pathA.byStatus.success, 1);
  assert.equal(next.pathStats.pathB.attempted, 1);
  assert.equal(next.pathStats.pathB.fail, 1);
  assert.equal(next.pathStats.pathB.byAttemptState.failed, 1);
  assert.equal(next.pathStats.pathB.byStatus['no-tracks'], 1);
  assert.equal(next.pathStats.pathC.byAttemptState.failed, 1);
  assert.equal(next.pathStats.qo0.fail, 1);
  assert.equal(next.pathStats.gsc.fail, 1);
});

test('disabled Path B is recorded by status but not counted as attempted or failed', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'path-b-disabled',
    entryType: 'direct_watch',
    pathA: 'success',
    pathAAttemptState: 'success',
    pathB: 'disabled',
    pathBAttemptState: 'not_invoked',
    pathC: 'unknown',
    pathCAttemptState: 'skipped_after_winner',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    resolutionType: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    tracksConfirmed: true,
    noSubtitle: false,
    version: '2.0',
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(next.pathStats.pathB.byStatus.disabled, 1);
  assert.equal(next.pathStats.pathB.byAttemptState.not_invoked, 1);
  assert.equal(next.pathStats.pathB.attempted, 0);
  assert.equal(next.pathStats.pathB.fail, 0);
  assert.equal(next.pathStats.pathB.timeout, 0);
  assert.equal(next.pathStats.pathB.winner, 0);
});

test('createEmptySubtitleDiagAggregate no longer includes retryStats', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  assert.equal('retryStats' in aggregate, false);
});

test('sanitizeSubtitleDiagAggregate tolerates legacy retryStats input but drops it from current shape', () => {
  const aggregate = diag.sanitizeSubtitleDiagAggregate({
    total: 3,
    eligibleTotal: 2,
    retryStats: {
      total: 2,
      maxCount: 3,
      outcome: { success_after_retry: 1 },
      state: { retry_success: 1 },
      reason: { qo0_tracks_but_gsc_miss: 1 },
    },
  });

  assert.equal(aggregate.total, 3);
  assert.equal(aggregate.eligibleTotal, 2);
  assert.equal('retryStats' in aggregate, false);
});

test('normalizes winner-aligned successful records before aggregate counting', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const pathARecord = diag.sanitizeSubtitleDiagRecord({
    videoId: 'winner-a',
    entryType: 'direct_watch',
    pathA: 'success',
    pathAAttemptState: 'started',
    qo0: 'tracks',
    qo0AttemptState: 'success',
    gsc: 'hit',
    gscAttemptState: 'success',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    subtitleSuccess: true,
    summarySuccess: true,
    resolutionType: 'success',
  });
  const pathCRecord = diag.sanitizeSubtitleDiagRecord({
    videoId: 'winner-c',
    entryType: 'direct_watch',
    pathA: 'no-hit',
    pathAAttemptState: 'not_invoked',
    pathC: 'disabled',
    pathCAttemptState: 'failed',
    qo0: 'tracks',
    qo0AttemptState: 'success',
    gsc: 'hit',
    gscAttemptState: 'success',
    finalDecision: 'success',
    finalSource: 'C',
    winningPath: 'C',
    subtitleSuccess: true,
    summarySuccess: true,
    resolutionType: 'success',
  });

  assert.equal(pathARecord.pathAAttemptState, 'success');
  assert.equal(pathCRecord.pathC, 'success');
  assert.equal(pathCRecord.pathCAttemptState, 'success');

  const next = diag.updateSubtitleDiagAggregate(
    diag.updateSubtitleDiagAggregate(aggregate, pathARecord),
    pathCRecord
  );

  assert.equal(next.winnerStats.A, 1);
  assert.equal(next.winnerStats.C, 1);
  assert.equal(next.pathStats.pathA.success, 1);
  assert.equal(next.pathStats.pathA.winner, 1);
  assert.equal(next.pathStats.pathC.success, 1);
  assert.equal(next.pathStats.pathC.winner, 1);
});

test('legacy retry fields do not survive into the current aggregate shape', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'retry-video',
    entryType: 'direct_watch',
    qo0: 'tracks',
    qo0AttemptState: 'success',
    gsc: 'hit',
    gscAttemptState: 'success',
    finalDecision: 'success',
    finalSource: 'gSC',
    winningPath: 'gSC',
    resolutionType: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    tracksConfirmed: true,
    noSubtitle: false,
    retryCount: 1,
    retryState: 'retry_success',
    retryOutcome: 'success_after_retry',
    retryReason: 'qo0_tracks_but_gsc_miss',
    version: '1.2.0'
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(next.eligibleTotal, 1);
  assert.equal(next.subtitleSuccess, 1);
  assert.equal(next.tracksTotal, 1);
  assert.equal(next.tracksSubtitleSuccess, 1);
  assert.equal(next.tracksSummarySuccess, 1);
  assert.equal(next.noSubtitleTotal, 0);
  assert.equal('retryStats' in next, false);
});

test('does not count pending summary rows as resolved failures', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    id: 'pending-summary',
    videoId: 'pending-video',
    entryType: 'direct_watch',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    subtitleSuccess: true,
    summarySuccess: false,
    summaryStatus: 'pending',
    tracksConfirmed: true,
    noSubtitle: false,
    version: '1.2.0',
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 1);
  assert.equal(next.summarySuccess, 0);
  assert.equal(next.summaryFail, 0);
  assert.equal(next.tracksTotal, 1);
  assert.equal(next.tracksSummarySuccess, 0);
  assert.equal(next.tracksSummaryFail, 0);
});

test('preserves manual skipped summary rows without counting them as resolved failures', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    id: 'manual-skipped-summary',
    videoId: 'manual-video',
    entryType: 'direct_watch',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    subtitleSuccess: true,
    summarySuccess: false,
    summaryStatus: 'skipped_manual',
    summarySource: 'manual',
    tracksConfirmed: true,
    noSubtitle: false,
    version: '2.0',
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(record.summaryStatus, 'skipped_manual');
  assert.equal(record.summarySource, 'manual');
  assert.equal(record.summarySuccess, false);
  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 1);
  assert.equal(next.summarySuccess, 0);
  assert.equal(next.summaryFail, 0);
  assert.equal(next.tracksTotal, 1);
  assert.equal(next.tracksSummarySuccess, 0);
  assert.equal(next.tracksSummaryFail, 0);
});

test('counts records with summary arrival timing as summary success even if a later pending write downgraded the status', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    id: 'old-cache-summary',
    videoId: 'old-video',
    entryType: 'watch_to_watch',
    finalDecision: 'success',
    finalSource: 'C',
    winningPath: 'C',
    subtitleSuccess: true,
    summarySuccess: false,
    summaryStatus: 'pending',
    summarySource: 'subtitle_pipeline',
    tracksConfirmed: true,
    noSubtitle: false,
    timingVersion: 1,
    timing: {
      sessionStartedAt: 1776790243571,
      subtitleReadyAt: 1776790245017,
      summaryFirstVisibleAt: 1776788019915,
      summaryCompletedAt: 1776788029733,
    },
    version: '1.2.0',
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(record.summaryStatus, 'success');
  assert.equal(record.summarySuccess, true);
  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 1);
  assert.equal(next.summarySuccess, 1);
  assert.equal(next.summaryFail, 0);
  assert.equal(next.tracksSummarySuccess, 1);
  assert.equal(next.tracksSummaryFail, 0);
});

test('preserves a dedicated cache load kind for old summaries independently of summary source', () => {
  const cacheRecord = diag.sanitizeSubtitleDiagRecord({
    id: 'cache-summary-load-kind',
    videoId: 'cache-video',
    entryType: 'watch_to_watch',
    finalDecision: 'success',
    finalSource: 'C',
    winningPath: 'C',
    subtitleSuccess: true,
    summarySuccess: true,
    summaryStatus: 'success',
    summarySource: 'subtitle_pipeline',
    summaryLoadKind: 'cache',
    version: '1.2.0',
  });

  assert.equal(cacheRecord.summaryLoadKind, 'cache');

  const freshRecord = diag.sanitizeSubtitleDiagRecord({
    id: 'fresh-summary-load-kind',
    videoId: 'fresh-video',
    entryType: 'direct_watch',
    finalDecision: 'success',
    finalSource: 'C',
    winningPath: 'C',
    subtitleSuccess: true,
    summarySuccess: true,
    summaryStatus: 'success',
    summarySource: 'subtitle_pipeline',
    version: '1.2.0',
  });

  assert.equal(freshRecord.summaryLoadKind, '');
});

test('computes recent aggregate from multiple records', () => {
  const records = [
    diag.sanitizeSubtitleDiagRecord({
      videoId: 'v1',
      entryType: 'direct_watch',
      pathA: 'success',
      pathAAttemptState: 'success',
      finalDecision: 'success',
      finalSource: 'A',
      winningPath: 'A',
      resolutionType: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      tracksConfirmed: true,
      noSubtitle: false,
      version: '1.2.0'
    }),
    diag.sanitizeSubtitleDiagRecord({
      videoId: 'v2',
      entryType: 'watch_to_watch',
      pathC: 'captcha',
      pathCAttemptState: 'failed',
      finalDecision: 'failed',
      finalSource: 'none',
      resolutionType: 'failed',
      subtitleSuccess: false,
      summarySuccess: false,
      tracksConfirmed: false,
      noSubtitle: true,
      failureReasons: ['Path C captcha'],
      riskTags: ['network_unstable'],
      version: '1.2.0'
    })
  ];

  const recent = diag.computeSubtitleDiagAggregateFromRecords(records);

  assert.equal(recent.total, 2);
  assert.equal(recent.eligibleTotal, 1);
  assert.equal(recent.subtitleSuccess, 1);
  assert.equal(recent.subtitleFail, 0);
  assert.equal(recent.summarySuccess, 1);
  assert.equal(recent.summaryFail, 0);
  assert.equal(recent.tracksTotal, 1);
  assert.equal(recent.tracksSubtitleSuccess, 1);
  assert.equal(recent.tracksSummarySuccess, 1);
  assert.equal(recent.noSubtitleTotal, 1);
  assert.equal(recent.sceneStats.direct_watch.total, 1);
  assert.equal(recent.sceneStats.direct_watch.eligibleTotal, 1);
  assert.equal(recent.sceneStats.watch_to_watch.total, 1);
  assert.equal(recent.sceneStats.watch_to_watch.eligibleTotal, 0);
  assert.equal(recent.sceneStats.direct_watch.tracksTotal, 1);
  assert.equal(recent.sceneStats.watch_to_watch.noSubtitleTotal, 1);
  assert.equal(recent.reasonStats['Path C captcha'], 1);
  assert.equal(recent.riskStats['network_unstable'], 1);
  assert.equal(recent.winnerStats.A, 1);
  assert.equal(recent.resolutionStats.success, 1);
  assert.equal(recent.resolutionStats.failed, 1);
});

test('computes recent timing aggregate from valid subtitle and summary samples', () => {
  const records = [
    diag.sanitizeSubtitleDiagRecord({
      id: 'old-success',
      videoId: 'old',
      timestamp: 1000,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 0,
        subtitleReadyAt: 900,
        summaryRequestStartedAt: 1000,
        summaryFirstVisibleAt: 2500,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-1',
      videoId: 'v1',
      timestamp: 5000,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 1000,
        subtitleProbeStartedAt: 1100,
        subtitleReadyAt: 2000,
        summaryRequestStartedAt: 2100,
        summaryFirstVisibleAt: 3100,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-2',
      videoId: 'v2',
      timestamp: 4000,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 2000,
        subtitleReadyAt: 4000,
        summaryRequestStartedAt: 4100,
        summaryFirstVisibleAt: 7100,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'subtitle-only',
      videoId: 'v3',
      timestamp: 3000,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: false,
      timing: {
        sessionStartedAt: 3000,
        subtitleReadyAt: 7000,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'no-subtitle',
      videoId: 'v4',
      timestamp: 2000,
      finalDecision: 'no-subtitle',
      noSubtitle: true,
      subtitleSuccess: false,
      summarySuccess: false,
      timing: {
        sessionStartedAt: 4000,
        subtitleReadyAt: 4200,
        summaryFirstVisibleAt: 4500,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'excluded',
      videoId: 'v5',
      timestamp: 6000,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timingExcludedReason: 'stale_session',
      timing: {
        sessionStartedAt: 5000,
        subtitleReadyAt: 5100,
        summaryFirstVisibleAt: 5200,
      },
      version: '1.2.0',
    }),
  ];

  const aggregate = diag.computeSubtitleDiagTimingAggregateFromRecords(records, { limit: 3, minSamples: 3 });

  assert.equal(aggregate.limit, 3);
  assert.equal(aggregate.minSamples, 3);
  assert.equal(aggregate.subtitle.count, 3);
  assert.equal(aggregate.subtitle.medianMs, 2000);
  assert.equal(aggregate.subtitle.averageMs, 7000 / 3);
  assert.equal(aggregate.subtitle.minMs, 1000);
  assert.equal(aggregate.subtitle.maxMs, 4000);
  assert.equal(aggregate.subtitle.hasEnoughSamples, true);
  assert.equal(aggregate.summaryFirstVisible.count, 2);
  assert.equal(aggregate.summaryFirstVisible.medianMs, 3600);
  assert.equal(aggregate.summaryFirstVisible.averageMs, 3600);
  assert.equal(aggregate.summaryFirstVisible.hasEnoughSamples, false);
  assert.equal(aggregate.summaryFirstVisible.insufficientReason, 'sample_count_below_minimum');
});

test('excludes invalid timing order and shared SPA session drift from recent timing aggregates', () => {
  const invalidOrder = diag.sanitizeSubtitleDiagRecord({
    id: 'invalid-order',
    videoId: 'invalid-order-video',
    timestamp: 9100,
    finalDecision: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    timing: {
      sessionStartedAt: 7000,
      subtitleReadyAt: 7600,
      summaryRequestStartedAt: 7800,
      summaryFirstVisibleAt: 9000,
      summaryCompletedAt: 8900,
    },
    version: '1.2.0',
  });

  assert.equal(
    invalidOrder.timingExcludedReason,
    'time_order_invalid',
    'expected impossible summary timing order to be auto-excluded before aggregate computation',
  );

  const anchorDrift = diag.sanitizeSubtitleDiagRecord({
    id: 'anchor-drift',
    videoId: 'anchor-drift-video',
    timestamp: 9150,
    finalDecision: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    timing: {
      sessionStartedAt: 1000,
      subtitleProbeStartedAt: 96000,
      subtitleReadyAt: 97000,
      summaryRequestStartedAt: 100200,
      summaryFirstVisibleAt: 101100,
    },
    version: '1.2.0',
  });

  assert.equal(
    anchorDrift.timingExcludedReason,
    'session_anchor_drift',
    'expected records whose active probe starts far after the stored session anchor to be auto-excluded as SPA timing drift',
  );

  const records = [
    diag.sanitizeSubtitleDiagRecord({
      id: 'spa-drift-a',
      videoId: 'watch-a',
      timestamp: 9500,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 1000,
        subtitleProbeStartedAt: 9100,
        subtitleReadyAt: 10000,
        summaryRequestStartedAt: 10100,
        summaryFirstVisibleAt: 10900,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'spa-drift-b',
      videoId: 'watch-b',
      timestamp: 9400,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 1000,
        subtitleProbeStartedAt: 9200,
        subtitleReadyAt: 10100,
        summaryRequestStartedAt: 10200,
        summaryFirstVisibleAt: 11000,
      },
      version: '1.2.0',
    }),
    invalidOrder,
    anchorDrift,
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-a',
      videoId: 'valid-a',
      timestamp: 9300,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 7000,
        subtitleProbeStartedAt: 7200,
        subtitleReadyAt: 7800,
        summaryRequestStartedAt: 8000,
        summaryFirstVisibleAt: 8600,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-b',
      videoId: 'valid-b',
      timestamp: 9200,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 6000,
        subtitleProbeStartedAt: 6300,
        subtitleReadyAt: 6800,
        summaryRequestStartedAt: 7100,
        summaryFirstVisibleAt: 8200,
      },
      version: '1.2.0',
    }),
  ];

  const aggregate = diag.computeSubtitleDiagTimingAggregateFromRecords(records, { limit: 10, minSamples: 2 });

  assert.equal(aggregate.subtitle.count, 2);
  assert.equal(aggregate.subtitle.medianMs, 800);
  assert.equal(aggregate.summaryFirstVisible.count, 2);
  assert.equal(aggregate.summaryFirstVisible.medianMs, 1900);
  assert.equal(aggregate.summaryFirstVisible.averageMs, 1900);
  assert.equal(aggregate.summaryFirstVisible.maxMs, 2200);
  assert.equal(aggregate.summaryFirstVisible.hasEnoughSamples, true);
});

test('excludes delayed summary-start outliers from summary timing aggregate only', () => {
  const records = [
    diag.sanitizeSubtitleDiagRecord({
      id: 'delayed-summary-start',
      videoId: 'delayed-summary-start',
      timestamp: 9600,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 1000,
        subtitleProbeStartedAt: 1200,
        subtitleReadyAt: 1800,
        summaryRequestStartedAt: 51800,
        summaryFirstVisibleAt: 52600,
        summaryCompletedAt: 56800,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-summary-a',
      videoId: 'valid-summary-a',
      timestamp: 9500,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 6000,
        subtitleProbeStartedAt: 6200,
        subtitleReadyAt: 6800,
        summaryRequestStartedAt: 7800,
        summaryFirstVisibleAt: 8700,
        summaryCompletedAt: 11800,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-summary-b',
      videoId: 'valid-summary-b',
      timestamp: 9400,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 7000,
        subtitleProbeStartedAt: 7300,
        subtitleReadyAt: 7900,
        summaryRequestStartedAt: 8200,
        summaryFirstVisibleAt: 9300,
        summaryCompletedAt: 12100,
      },
      version: '1.2.0',
    }),
  ];

  const aggregate = diag.computeSubtitleDiagTimingAggregateFromRecords(records, { limit: 10, minSamples: 2 });

  assert.equal(aggregate.subtitle.count, 3);
  assert.equal(
    aggregate.summaryFirstVisible.count,
    2,
    'expected delayed summary-start sample to stay in subtitle timing but drop out of summary timing aggregate',
  );
  assert.equal(aggregate.summaryFirstVisible.medianMs, 2500);
  assert.equal(aggregate.summaryFirstVisible.maxMs, 2700);
  assert.equal(aggregate.summaryFirstVisible.hasEnoughSamples, true);
});

test('excludes cache-backed old summaries from summary timing aggregate only', () => {
  const records = [
    diag.sanitizeSubtitleDiagRecord({
      id: 'cache-summary',
      videoId: 'cache-summary',
      timestamp: 9800,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      summarySource: 'cache',
      summaryLoadKind: 'cache',
      timing: {
        sessionStartedAt: 1000,
        subtitleProbeStartedAt: 1200,
        subtitleReadyAt: 1900,
        summaryRequestStartedAt: 2100,
        summaryFirstVisibleAt: 121000,
        summaryCompletedAt: 124000,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-cache-aggregate-a',
      videoId: 'valid-cache-aggregate-a',
      timestamp: 9700,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 6000,
        subtitleProbeStartedAt: 6200,
        subtitleReadyAt: 6800,
        summaryRequestStartedAt: 7600,
        summaryFirstVisibleAt: 8500,
        summaryCompletedAt: 11800,
      },
      version: '1.2.0',
    }),
    diag.sanitizeSubtitleDiagRecord({
      id: 'valid-cache-aggregate-b',
      videoId: 'valid-cache-aggregate-b',
      timestamp: 9600,
      finalDecision: 'success',
      subtitleSuccess: true,
      summarySuccess: true,
      timing: {
        sessionStartedAt: 7000,
        subtitleProbeStartedAt: 7300,
        subtitleReadyAt: 7900,
        summaryRequestStartedAt: 8700,
        summaryFirstVisibleAt: 9800,
        summaryCompletedAt: 12600,
      },
      version: '1.2.0',
    }),
  ];

  const aggregate = diag.computeSubtitleDiagTimingAggregateFromRecords(records, { limit: 10, minSamples: 2 });

  assert.equal(aggregate.subtitle.count, 3);
  assert.equal(
    aggregate.summaryFirstVisible.count,
    2,
    'expected cache-backed old summaries to stay out of the summary timing aggregate',
  );
  assert.equal(aggregate.summaryFirstVisible.medianMs, 2650);
  assert.equal(aggregate.summaryFirstVisible.maxMs, 2800);
  assert.equal(aggregate.summaryFirstVisible.hasEnoughSamples, true);
});

test('treats no-subtitle records as excluded from success-rate denominator', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'no-subtitle-video',
    entryType: 'watch_to_watch',
    finalDecision: 'no-subtitle',
    finalSource: 'none',
    resolutionType: 'no_subtitle',
    subtitleSuccess: false,
    summarySuccess: false,
    tracksConfirmed: false,
    noSubtitle: true,
    version: '1.2.0'
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(next.total, 1);
  assert.equal(next.eligibleTotal, 0);
  assert.equal(next.noSubtitleTotal, 1);
  assert.equal(next.subtitleSuccess, 0);
  assert.equal(next.subtitleFail, 0);
  assert.equal(next.summarySuccess, 0);
  assert.equal(next.summaryFail, 0);
  assert.equal(next.sceneStats.watch_to_watch.total, 1);
  assert.equal(next.sceneStats.watch_to_watch.eligibleTotal, 0);
  assert.equal(next.sceneStats.watch_to_watch.noSubtitleTotal, 1);
  assert.equal(next.sceneStats.watch_to_watch.subtitleFail, 0);
  assert.equal(next.versionStats['1.2.0'].total, 1);
  assert.equal(next.versionStats['1.2.0'].eligibleTotal, 0);
  assert.equal(next.versionStats['1.2.0'].noSubtitleTotal, 1);
  assert.equal(next.versionStats['1.2.0'].summaryFail, 0);
});

test('derives standard subtitleState contract before aggregate counting', () => {
  const noSubtitleRecord = diag.sanitizeSubtitleDiagRecord({
    videoId: 'standard-no-subtitle',
    entryType: 'watch_to_watch',
    subtitleState: 'no_subtitle',
    finalDecision: 'failed',
    resolutionType: 'failed',
    version: '1.2.0'
  });

  assert.equal(noSubtitleRecord.subtitleState, 'no_subtitle');
  assert.equal(noSubtitleRecord.subtitleStatus, 'no_subtitle');
  assert.equal(noSubtitleRecord.summaryStatus, 'skipped_no_subtitle');
  assert.equal(noSubtitleRecord.summarySource, 'skipped');
  assert.equal(noSubtitleRecord.noSubtitle, true);
  assert.equal(noSubtitleRecord.tracksConfirmed, false);

  const tracksReadyRecord = diag.sanitizeSubtitleDiagRecord({
    videoId: 'standard-tracks-ready',
    entryType: 'direct_watch',
    subtitleState: 'tracks_ready',
    version: '1.2.0'
  });

  assert.equal(tracksReadyRecord.subtitleState, 'tracks_ready');
  assert.equal(tracksReadyRecord.subtitleStatus, 'failed');
  assert.equal(tracksReadyRecord.summaryStatus, 'failed');
  assert.equal(tracksReadyRecord.noSubtitle, false);
  assert.equal(tracksReadyRecord.tracksConfirmed, true);
});

test('distinguishes not-invoked and skipped paths from failures', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  const record = diag.sanitizeSubtitleDiagRecord({
    videoId: 'v3',
    entryType: 'direct_watch',
    pathA: 'unknown',
    pathAAttemptState: 'not_invoked',
    pathB: 'success',
    pathBAttemptState: 'success',
    pathC: 'unknown',
    pathCAttemptState: 'skipped_after_winner',
    qo0: 'tracks',
    qo0AttemptState: 'success',
    gsc: 'unknown',
    gscAttemptState: 'not_invoked',
    finalDecision: 'success',
    finalSource: 'B',
    winningPath: 'B',
    resolutionType: 'success',
    subtitleSuccess: true,
    summarySuccess: true,
    tracksConfirmed: true,
    noSubtitle: false,
    version: '1.2.0'
  });

  const next = diag.updateSubtitleDiagAggregate(aggregate, record);

  assert.equal(next.pathStats.pathA.attempted, 0);
  assert.equal(next.pathStats.pathA.fail, 0);
  assert.equal(next.pathStats.pathA.byAttemptState.not_invoked, 1);
  assert.equal(next.pathStats.pathB.attempted, 1);
  assert.equal(next.pathStats.pathB.success, 1);
  assert.equal(next.pathStats.pathB.winner, 1);
  assert.equal(next.pathStats.pathC.skipped, 1);
  assert.equal(next.pathStats.pathC.fail, 0);
  assert.equal(next.pathStats.qo0.attempted, 1);
  assert.equal(next.pathStats.qo0.success, 1);
  assert.equal(next.pathStats.gsc.attempted, 0);
  assert.equal(next.winnerStats.B, 1);
  assert.equal(next.resolutionStats.success, 1);
  assert.equal(next.tracksTotal, 1);
  assert.equal(next.tracksSubtitleSuccess, 1);
  assert.equal(next.tracksSummarySuccess, 1);
});

test('selects the latest diagnostic record for the current video', () => {
  const older = diag.sanitizeSubtitleDiagRecord({
    id: 'older',
    videoId: 'video-1',
    timestamp: 1000,
    entryType: 'direct_watch',
    finalDecision: 'failed',
    finalSource: 'none',
    resolutionType: 'failed',
    version: '1.2.0'
  });
  const newer = diag.sanitizeSubtitleDiagRecord({
    id: 'newer',
    videoId: 'video-1',
    timestamp: 3000,
    entryType: 'watch_to_watch',
    pathB: 'success',
    pathBAttemptState: 'success',
    finalDecision: 'success',
    finalSource: 'B',
    winningPath: 'B',
    resolutionType: 'success',
    version: '1.2.0'
  });
  const otherVideo = diag.sanitizeSubtitleDiagRecord({
    id: 'other',
    videoId: 'video-2',
    timestamp: 4000,
    entryType: 'direct_watch',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    resolutionType: 'success',
    version: '1.2.0'
  });

  const selected = diag.selectLatestSubtitleDiagRecord([older, otherVideo, newer], 'video-1');

  assert.equal(selected.id, 'newer');
  assert.equal(selected.videoId, 'video-1');
  assert.equal(selected.winningPath, 'B');
});

test('merges recent diagnostic records and respects retention limit', () => {
  const existing = [
    diag.sanitizeSubtitleDiagRecord({ id: 'old-1', videoId: 'a', timestamp: 1000, version: '1.2.0' }),
    diag.sanitizeSubtitleDiagRecord({ id: 'old-2', videoId: 'b', timestamp: 2000, version: '1.2.0' }),
  ];
  const next = diag.sanitizeSubtitleDiagRecord({ id: 'new-1', videoId: 'c', timestamp: 3000, version: '1.2.0' });

  const merged = diag.mergeRecentSubtitleDiagRecords(existing, next, 100);

  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, 'new-1');
  assert.equal(merged[1].id, 'old-2');
  assert.equal(merged[2].id, 'old-1');

  const trimmed = diag.mergeRecentSubtitleDiagRecords(existing, next, 2);
  assert.equal(trimmed.length, 2);
  assert.equal(trimmed[0].id, 'new-1');
  assert.equal(trimmed[1].id, 'old-2');
});

test('merges a same-id diagnostic update instead of keeping stale summary timing fields', () => {
  const existing = [
    diag.sanitizeSubtitleDiagRecord({
      id: 'same-session',
      videoId: 'video-1',
      timestamp: 1000,
      pathA: 'success',
      pathAAttemptState: 'success',
      finalDecision: 'success',
      finalSource: 'A',
      winningPath: 'A',
      subtitleSuccess: true,
      summarySuccess: false,
      summaryStatus: 'pending',
      timingVersion: 1,
      timing: {
        sessionStartedAt: 1000,
        subtitleProbeStartedAt: 1100,
        subtitleReadyAt: 2000,
      },
      version: '1.2.0',
    }),
  ];

  const merged = diag.mergeRecentSubtitleDiagRecords(existing, {
    id: 'same-session',
    videoId: 'video-1',
    timestamp: 3000,
    summarySuccess: true,
    summaryStatus: 'success',
    timingVersion: 1,
    timing: {
      summaryRequestStartedAt: 2200,
      summaryFirstVisibleAt: 3600,
      summaryCompletedAt: 4100,
    },
    version: '1.2.0',
  }, 100);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'same-session');
  assert.equal(merged[0].summaryStatus, 'success');
  assert.equal(merged[0].summarySuccess, true);
  assert.equal(merged[0].pathA, 'success');
  assert.equal(merged[0].timing.subtitleReadyAt, 2000);
  assert.equal(merged[0].timing.summaryRequestStartedAt, 2200);
  assert.equal(merged[0].timing.summaryFirstVisibleAt, 3600);
  assert.equal(merged[0].timing.openToSummaryFirstVisibleMs, 2600);
  assert.equal(merged[0].timestamp, 3000);
});

test('replaces aggregate contribution for the same record id without double counting', () => {
  const pending = diag.sanitizeSubtitleDiagRecord({
    id: 'same-session',
    videoId: 'video-1',
    timestamp: 1000,
    entryType: 'direct_watch',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    subtitleSuccess: true,
    summarySuccess: false,
    summaryStatus: 'pending',
    tracksConfirmed: true,
    noSubtitle: false,
    version: '1.2.0',
  });
  const resolved = diag.sanitizeSubtitleDiagRecord({
    id: 'same-session',
    videoId: 'video-1',
    timestamp: 2000,
    entryType: 'direct_watch',
    finalDecision: 'success',
    finalSource: 'A',
    winningPath: 'A',
    subtitleSuccess: true,
    summarySuccess: true,
    summaryStatus: 'success',
    tracksConfirmed: true,
    noSubtitle: false,
    version: '1.2.0',
  });

  const aggregate = diag.updateSubtitleDiagAggregate(diag.createEmptySubtitleDiagAggregate(), pending);
  const replaced = diag.replaceSubtitleDiagAggregateRecord(aggregate, pending, resolved);

  assert.equal(replaced.total, 1);
  assert.equal(replaced.eligibleTotal, 1);
  assert.equal(replaced.subtitleSuccess, 1);
  assert.equal(replaced.summarySuccess, 1);
  assert.equal(replaced.summaryFail, 0);
  assert.equal(replaced.tracksTotal, 1);
  assert.equal(replaced.tracksSummarySuccess, 1);
  assert.equal(replaced.tracksSummaryFail, 0);
  assert.equal(replaced.winnerStats.A, 1);
});

test('selects the latest eligible subtitle diagnostic records and excludes no-subtitle rows', () => {
  const records = [
    diag.sanitizeSubtitleDiagRecord({ id: 'r1', videoId: 'v1', timestamp: 1000, noSubtitle: true, finalDecision: 'no-subtitle', version: '1.2.0' }),
    diag.sanitizeSubtitleDiagRecord({ id: 'r2', videoId: 'v2', timestamp: 2000, subtitleSuccess: true, summarySuccess: true, finalDecision: 'success', version: '1.2.0' }),
    diag.sanitizeSubtitleDiagRecord({ id: 'r3', videoId: 'v3', timestamp: 3000, subtitleSuccess: false, summarySuccess: false, finalDecision: 'failed', version: '1.2.0' }),
    diag.sanitizeSubtitleDiagRecord({ id: 'r4', videoId: 'v4', timestamp: 4000, noSubtitle: true, finalDecision: 'no-subtitle', version: '1.2.0' }),
    diag.sanitizeSubtitleDiagRecord({ id: 'r5', videoId: 'v5', timestamp: 5000, subtitleSuccess: true, summarySuccess: false, finalDecision: 'success', version: '1.2.0' }),
  ];

  const eligible = diag.selectRecentEligibleSubtitleDiagRecords(records, 2);

  assert.equal(eligible.length, 2);
  assert.equal(eligible[0].id, 'r5');
  assert.equal(eligible[1].id, 'r3');
  assert.equal(eligible.every((record) => record.noSubtitle === false), true);
});

test('builds subtitle diagnostic health warnings from inconsistent aggregate and record state', () => {
  const aggregate = diag.createEmptySubtitleDiagAggregate();
  aggregate.total = 27;
  aggregate.subtitleSuccess = 23;
  aggregate.subtitleFail = 4;

  const health = diag.buildSubtitleDiagHealth({
    aggregate,
    recentAggregate: diag.createEmptySubtitleDiagAggregate(),
    records: [],
  });

  assert.equal(health.hasIssues, true);
  assert.equal(health.recordCount, 0);
  assert.equal(health.aggregateTotal, 27);
  assert.equal(health.recentTotal, 0);
  assert.ok(health.issues.includes('records_empty_with_nonzero_aggregate'));
  assert.ok(health.issues.includes('recent_aggregate_record_mismatch') || health.issues.includes('recent_zero_with_empty_records'));
});

test('builds a neutral subtitle diagnostic health state before any video has been sampled', () => {
  const health = diag.buildSubtitleDiagHealth({
    aggregate: diag.createEmptySubtitleDiagAggregate(),
    recentAggregate: diag.createEmptySubtitleDiagAggregate(),
    records: [],
  });

  assert.equal(health.hasIssues, false);
  assert.equal(health.status, 'no_data');
  assert.equal(health.recordCount, 0);
  assert.equal(health.aggregateTotal, 0);
  assert.equal(health.recentTotal, 0);
  assert.deepEqual(health.issues, []);
});
