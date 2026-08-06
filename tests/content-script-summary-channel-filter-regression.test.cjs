const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

const hookStart = source.indexOf('vNa=n=>{');
const hookEnd = source.indexOf('},id=vNa});', hookStart);
const hookSource = hookStart >= 0 && hookEnd > hookStart ? source.slice(hookStart, hookEnd) : '';

test('summary message acceptance filter is scoped to summary channels only', () => {
  assert.match(
    hookSource,
    /_gcShouldFilterSummaryMessages=!n\|\|n==="mainSummary"\|\|n\.indexOf\("summary_"\)===0/,
    'expected request hook to compute a summary-only gating flag before applying regen message filtering'
  );
  assert.match(
    hookSource,
    /if\(_gcShouldFilterSummaryMessages&&window\.__glarityShouldAcceptSummaryMessage&&!window\.__glarityShouldAcceptSummaryMessage\(E\)\)\{/,
    'expected regen message acceptance filter to run only for summary channels'
  );
});
