const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const injectSource = fs.readFileSync(
  path.join(__dirname, '..', 'subtitle', 'inject.js'),
  'utf8',
);

test('subtitle inject diagnostics define client-level Path C fields for innerTube analysis', () => {
  assert.match(
    injectSource,
    /innerTubeClientResults: \[\]/,
    'expected inject.js to initialize per-client Path C diagnostics storage',
  );
  assert.match(
    injectSource,
    /innerTubeFinalStatus: ''/,
    'expected inject.js to initialize the summarized Path C final status field',
  );
  assert.match(
    injectSource,
    /innerTubePlayabilityStatus: ''/,
    'expected inject.js to initialize the last observed InnerTube playability status',
  );
  assert.match(
    injectSource,
    /innerTubeCaptionTrackCount: 0/,
    'expected inject.js to initialize the last observed InnerTube caption track count',
  );
  assert.match(
    injectSource,
    /recordId: /,
    'expected inject.js to initialize a stable diagnostic record id for same-session summary updates',
  );
  assert.match(
    injectSource,
    /timingVersion: 1/,
    'expected inject.js to initialize timing version metadata for speed monitoring',
  );
  assert.match(
    injectSource,
    /timingExcludedReason: ''/,
    'expected inject.js to initialize a blank timing exclusion reason',
  );
});

test('subtitle inject diagnostics record each Path C client result before final classification', () => {
  assert.match(
    injectSource,
    /function pushInnerTubeClientResult\(videoId, result\)/,
    'expected inject.js to define a helper for accumulating Path C client diagnostics',
  );
  assert.match(
    injectSource,
    /function recordClientResult\(result\)/,
    'expected innerTubeFetch to route each attempted client through a shared Path C diagnostic recorder',
  );
  assert.match(
    injectSource,
    /innerTubeFinalStatus: lastStatus/,
    'expected Path C final classification to be stored in diagnostics when all clients are exhausted',
  );
});

test('subtitle inject diagnostics preserve Phase 1A client-level decision fields for Path C analysis', () => {
  assert.match(
    injectSource,
    /decision: result\.decision \|\| ''/,
    'expected pushInnerTubeClientResult to persist a normalized Path C client decision',
  );
  assert.match(
    injectSource,
    /elapsedMs: Number\(result\.elapsedMs \|\| 0\)/,
    'expected pushInnerTubeClientResult to persist per-client elapsed time',
  );
  assert.match(
    injectSource,
    /enteredBodyFetch: !!result\.enteredBodyFetch/,
    'expected pushInnerTubeClientResult to persist whether a client entered body fetch',
  );
  assert.match(
    injectSource,
    /bodyFetchSuccess: !!result\.bodyFetchSuccess/,
    'expected pushInnerTubeClientResult to persist whether a client completed body fetch successfully',
  );
  assert.match(
    injectSource,
    /lateAfterRace: !!result\.lateAfterRace/,
    'expected pushInnerTubeClientResult to persist whether a client lost after entering the race late',
  );
  assert.match(
    injectSource,
    /decision: 'soft_blocked'/,
    'expected Phase 1A to classify no-caption playability responses as soft_blocked instead of immediate disabled',
  );
});

test('subtitle inject merges timing patches and writes subtitle probe milestones into diagnostics', () => {
  assert.match(
    injectSource,
    /timing: \{\s*\.\.\.\(\(current\.timing && typeof current\.timing === 'object'\) \? current\.timing : \{\}\),\s*\.\.\.\(\(patch && patch\.timing && typeof patch\.timing === 'object'\) \? patch\.timing : \{\}\),\s*\}/s,
    'expected patchDiag to merge nested timing updates instead of overwriting earlier milestones',
  );
  assert.match(
    injectSource,
    /subtitleProbeStartedAt: Date\.now\(\)/,
    'expected bootstrapSubtitlePipeline to mark subtitleProbeStartedAt when a new video session starts',
  );
  assert.match(
    injectSource,
    /subtitleReadyAt: Date\.now\(\)/,
    'expected storeSubtitleEvents to mark subtitleReadyAt when subtitle text becomes usable',
  );
});

test('subtitle inject classifies all-soft-blocked Path C results as a YouTube request limit', () => {
  assert.match(
    injectSource,
    /function finalizePathCStatus\(clientResults, diag = \{\}\)/,
    'expected phase 2 to thread current diagnostics into Path C final status classification',
  );
  assert.match(
    injectSource,
    /if \(decisions\.every\(\(decision\) => decision === 'soft_blocked'\)\) return 'limited'/,
    'expected all-soft-blocked Path C outcomes to be shown as YouTube request limits instead of disabled subtitles',
  );
  assert.match(
    injectSource,
    /else if \(lastStatus === 'limited'\) localStorage\.setItem\('__glarityCaptionAvailable__', 'limited'\)/,
    'expected limited Path C outcomes to publish a page-level limited flag for user-facing guidance',
  );
});
