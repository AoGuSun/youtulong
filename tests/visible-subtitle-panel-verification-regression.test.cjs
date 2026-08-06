const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const toolPath = path.join(__dirname, '..', 'tools', 'verify-visible-subtitle-panel.mjs');

function runLocalVerifier() {
  const output = execFileSync(process.execPath, [toolPath, '--local', '--json'], {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf8',
  });
  return JSON.parse(output);
}

test('visible subtitle panel verifier proves local display builders split the 00:17 social-credit fixture', () => {
  const report = runLocalVerifier();
  const legacyRows = report.local.legacyService.analysis.rows.map((row) => row.text);
  const sourceRows = report.local.sourceRuntime.analysis.rows.map((row) => row.text);

  assert.equal(report.local.legacyService.ok, true);
  assert.equal(report.local.sourceRuntime.ok, true);
  assert.deepEqual(sourceRows, legacyRows);
  assert.ok(sourceRows.includes('Now big brother meets big data.'));
  assert.ok(sourceRows.some((row) => row.startsWith('For the last decade or so, Western media has been talking')));
  assert.ok(sourceRows.some((row) => row.startsWith('What you do, say, and even think is being monitored')));
  assert.ok(sourceRows.some((row) => row.startsWith('Back in 2018, we were being told')));
  assert.equal(report.local.sourceRuntime.analysis.longRowCount, 0);
  assert.equal(report.local.sourceRuntime.analysis.nonTerminalRowCount, 0);
  assert.equal(report.local.sourceRuntime.analysis.suspectSocialCreditRow, null);
});

test('visible subtitle panel verifier checks the initial Sub-tab display chain separately from browser DOM', () => {
  const report = runLocalVerifier();
  const markers = report.bundle.markers;

  assert.equal(report.bundle.ok, true);
  assert.equal(markers.readsDisplaySubtitleCache, true);
  assert.equal(markers.buildsDisplayTranscriptEntries, true);
  assert.equal(markers.returnsDisplayTranscriptToSubTab, true);
  assert.equal(markers.topTabRendersCurrentTranscriptByDefault, true);
  assert.equal(markers.hasOriginalTranscriptToggleBranch, true);
  assert.equal(
    markers.sourceRuntimeImportCacheBusted,
    true,
    'content-script should cache-bust the source subtitle runtime import so a reloaded extension cannot keep using a stale runtime module',
  );
  assert.equal(
    markers.languageSwitchUsesDisplayTranscriptList,
    true,
    'manual language switching should feed displayTranscriptList into the visible Sub panel',
  );
  assert.equal(
    markers.languageSwitchStillUsesCompressedTranscriptList,
    false,
    'manual language switching should no longer feed the compressed transcriptList into the visible Sub panel',
  );
});
