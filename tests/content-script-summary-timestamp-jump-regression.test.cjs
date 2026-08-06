const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const contentScript = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

const contentCss = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.css'),
  'utf8'
);

function getSummaryTimestampRuntimeSource() {
  const markerIndex = contentScript.indexOf('window.__glaritySummaryTimestampJumpBound');
  return markerIndex >= 0 ? contentScript.slice(markerIndex) : '';
}

test('summary timestamp jump runtime is bound as a small post-bundle patch', () => {
  assert.match(
    contentScript,
    /__glaritySummaryTimestampJumpBound/,
    'expected content-script to bind a dedicated summary timestamp jump runtime'
  );
  assert.match(
    contentScript,
    /glarityEnhanceSummaryTimestamps/,
    'expected runtime to expose a summary timestamp enhancement entrypoint'
  );
});

test('summary timestamp parser supports mm:ss and h:mm:ss while rejecting invalid minute or second ranges', () => {
  const runtimeSource = getSummaryTimestampRuntimeSource();
  assert.match(
    runtimeSource,
    /function glarityParseSummaryTimestampToSeconds\(value\)/,
    'expected a focused timestamp parser helper'
  );
  assert.match(
    runtimeSource,
    /hours \* 3600 \+ minutes \* 60 \+ seconds/,
    'expected parser to convert h:mm:ss into seconds'
  );
  assert.match(
    runtimeSource,
    /seconds > 59 \|\| minutes > 59/,
    'expected parser to reject impossible mm:ss values'
  );
});

test('summary timestamp enhancement accepts bracketed and bare leading highlight timestamps', () => {
  const runtimeSource = getSummaryTimestampRuntimeSource();
  assert.match(
    runtimeSource,
    /glarityGetSummaryTimestampMatch/,
    'expected timestamp enhancement to normalize bracketed [00:30] and bare leading 00:30 forms'
  );
  assert.match(
    runtimeSource,
    /button\.textContent = timestampText/,
    'expected both timestamp forms to render only the time text inside the button'
  );
});

test('summary timestamp enhancement is scoped to Summary tab and text nodes only', () => {
  const runtimeSource = getSummaryTimestampRuntimeSource();
  assert.match(
    runtimeSource,
    /\.glarity--tabs-gpt--summary[\s\S]*\.glarity--summary-scroll/,
    'expected enhancement to target the Summary tab scroll area'
  );
  assert.match(
    runtimeSource,
    /document\.createTreeWalker[\s\S]*NodeFilter\.SHOW_TEXT/,
    'expected enhancement to process text nodes instead of rewriting summary HTML wholesale'
  );
  assert.match(
    runtimeSource,
    /closest\("\.glarity--tabs-gpt--qa,\s*\.glarity--tabs-gpt--transcript"\)/,
    'expected enhancement to explicitly skip Q-A and Sub pages'
  );
});

test('summary timestamp click seeks the current YouTube video without forcing playback', () => {
  const runtimeSource = getSummaryTimestampRuntimeSource();
  assert.match(
    runtimeSource,
    /closest\("\.glarity--summary-time-jump"\)/,
    'expected click delegation to target summary timestamp buttons'
  );
  assert.match(
    runtimeSource,
    /document\.querySelector\("video"\)/,
    'expected click handler to seek the current page video element'
  );
  assert.match(
    runtimeSource,
    /video\.currentTime = seconds/,
    'expected click handler to set currentTime directly'
  );
  assert.doesNotMatch(
    runtimeSource,
    /\.play\(\)/,
    'expected timestamp click not to force playback'
  );
});

test('summary timestamp button style is summary-only and matches the Sub timestamp badge', () => {
  assert.match(
    contentCss,
    /\.glarity--tabs-gpt--summary \.glarity--summary-time-jump/,
    'expected timestamp button styles to be scoped to the Summary tab'
  );
  assert.match(
    contentCss,
    /border-radius:\s*6px/,
    'expected timestamp button to match the Sub tab timestamp badge radius'
  );
  assert.match(
    contentCss,
    /background:\s*var\(--yt-spec-suggested-action,\s*#1677ff\)/,
    'expected timestamp button to match the Sub tab timestamp blue'
  );
});

test('summary timestamp button displays time without source brackets', () => {
  const runtimeSource = getSummaryTimestampRuntimeSource();
  assert.match(
    runtimeSource,
    /button\.textContent = timestampText/,
    'expected [00:30] source text to render as 00:30 inside the button'
  );
});
