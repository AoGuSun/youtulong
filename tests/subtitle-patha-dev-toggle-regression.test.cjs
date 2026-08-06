const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const injectSource = fs.readFileSync(
  path.join(__dirname, '..', 'subtitle', 'inject.js'),
  'utf8',
);

test('subtitle inject exposes a dev-only Path A disable toggle', () => {
  assert.match(
    injectSource,
    /const PATH_A_DEV_DISABLE_KEY = '__glarityDevDisablePathA__'/,
    'expected inject.js to define a dedicated localStorage key for disabling Path A in dev mode',
  );
  assert.match(
    injectSource,
    /function isPathADevDisabled\(\) \{[\s\S]*localStorage\.getItem\(PATH_A_DEV_DISABLE_KEY\) === '1'/,
    'expected inject.js to expose a helper that reads the dev-only Path A disable flag from localStorage',
  );
});

test('subtitle inject marks Path A disabled without blocking Path C when the dev toggle is enabled', () => {
  assert.match(
    injectSource,
    /function bootstrapSubtitlePipeline\(videoId, reason\)[\s\S]*if \(isPathADevDisabled\(\)\) \{[\s\S]*markPathStatus\(videoId, 'pathA', 'disabled'[\s\S]*markPathAttemptState\(videoId, 'pathA', 'not_invoked'\)[\s\S]*\} else \{[\s\S]*_pathACurrentCtx = ctxA[\s\S]*\}[\s\S]*innerTubeFetch\(ctxC\)/,
    'expected bootstrapSubtitlePipeline to disable only Path A while keeping Path C active',
  );
});

test('subtitle inject skips Path A interception when the dev toggle is enabled', () => {
  assert.match(
    injectSource,
    /if \(isSubtitleUrl\(this\._url\)\) \{[\s\S]*if \(isLiveStream\(videoId\)\) return send\.apply\(this, params\)[\s\S]*if \(isPathADevDisabled\(\)\) return send\.apply\(this, params\)/,
    'expected the Path A interceptor to short-circuit when the dev-only Path A disable toggle is enabled',
  );
});
