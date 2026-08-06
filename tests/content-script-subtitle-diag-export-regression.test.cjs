const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs')
const path = require('node:path');

const contentScriptPath = path.join(__dirname, '..', 'content-script.js');
const source = fs.readFileSync(contentScriptPath, 'utf8');

test('content-script subtitle diag export forwards Path C client fields to cache records', () => {
  const idx = source.indexOf('yield r.recordSubtitleDiag({videoId:e');
  assert.notEqual(idx, -1, 'recordSubtitleDiag payload not found');
  const snippet = source.slice(idx, idx + 2600);

  assert.match(snippet, /id:y\.recordId\|\|""/);
  assert.match(snippet, /innerTubeClientsTried:y\.innerTubeClientsTried\|\|\[\]/);
  assert.match(snippet, /innerTubeClientResults:y\.innerTubeClientResults\|\|\[\]/);
  assert.match(snippet, /innerTubeFinalStatus:y\.innerTubeFinalStatus\|\|""/);
  assert.match(snippet, /innerTubePlayabilityStatus:y\.innerTubePlayabilityStatus\|\|""/);
  assert.match(snippet, /innerTubeCaptionTrackCount:Number\(y\.innerTubeCaptionTrackCount\)\|\|0/);
  assert.match(snippet, /summarySource:y\.summarySource\|\|""/);
  assert.match(snippet, /summaryLoadKind:y\.summaryLoadKind\|\|""/);
  assert.match(snippet, /summaryType:y\.summaryType\|\|""/);
  assert.match(snippet, /promptHash:y\.promptHash\|\|""/);
  assert.doesNotMatch(snippet, /retryCount:Number\(y\.retryCount\)\|\|0/);
  assert.doesNotMatch(snippet, /retryState:y\.retryState\|\|"idle"/);
  assert.doesNotMatch(snippet, /retryOutcome:y\.retryOutcome\|\|"none"/);
  assert.doesNotMatch(snippet, /retryReason:y\.retryReason\|\|""/);
  assert.match(snippet, /timingVersion:Number\(y\.timingVersion\)\|\|0/);
  assert.match(snippet, /timing:y\.timing\|\|null/);
  assert.match(snippet, /timingExcludedReason:y\.timingExcludedReason\|\|""/);
  assert.match(snippet, /summaryStatus:y\.summaryStatus\|\|"pending"/);
  assert.match(snippet, /version:"2\.0"/);
});

test('content-script creates auto subtitle-success records as pending and manual ones as skipped summary rows', () => {
  assert.match(
    source,
    /summarySuccess:!1,summaryStatus:a\.triggerMode==="always"\?"pending":"skipped_manual",summarySource:a\.triggerMode==="always"\?"":"manual"/,
    'expected subtitle success to be pending only in auto mode and skipped_manual in manual trigger mode',
  );
});

test('content-script preserves an already-resolved summary success instead of downgrading it back to pending', () => {
  assert.match(
    source,
    /function _glarityResolveDiagSummaryState\(e,a,r\)/,
    'expected content-script subtitle diagnostics to centralize summary-state resolution before writing records',
  );
  assert.match(
    source,
    /\(r==="pending"\|\|r==="skipped_manual"\)&&e\.summaryStatus==="success"&&e\.summarySuccess===!0\?{summarySuccess:!0,summaryStatus:"success"}/,
    'expected cached summary success to remain success when later subtitle-ready events try to write a pending or manual-skipped summary state',
  );
});
