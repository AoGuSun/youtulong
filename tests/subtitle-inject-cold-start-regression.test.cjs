const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const injectSource = fs.readFileSync(
  path.join(__dirname, '..', 'subtitle', 'inject.js'),
  'utf8',
);

test('subtitle inject keeps Path B implementation available for diagnostic research', () => {
  assert.match(
    injectSource,
    /function activeFetch\(ctx\)/,
    'expected Path B implementation to remain available as diagnostic or research code',
  );
});

test('subtitle inject no longer starts Path B as a main race path', () => {
  assert.doesNotMatch(
    injectSource,
    /activeFetch\(ctxB\)/,
    'expected Path B to be removed from the main A/B/C race because live probes show body_empty in 30/30 samples',
  );
  assert.match(
    injectSource,
    /markPathStatus\(videoId, 'pathB', 'disabled', \{[\s\S]*failureStage: 'body_empty_evidence'[\s\S]*\}\)/,
    'expected bootstrapSubtitlePipeline to mark Path B as disabled for diagnostics compatibility',
  );
  assert.match(
    injectSource,
    /markPathAttemptState\(videoId, 'pathB', 'not_invoked'\)/,
    'expected disabled Path B not to count as attempted or failed',
  );
  assert.match(
    injectSource,
    /innerTubeFetch\(ctxC\)/,
    'expected Path C to remain active after Path B is disabled',
  );
});
