const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const cachePageSource = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache-page.js'),
  'utf8'
);

test('youtube panel height sync clears inline heights while the summary host is minimized', () => {
  assert.match(
    cachePageSource,
    /function clearPanelHeight\(card\)[\s\S]*card\.style\.height\s*=\s*'';[\s\S]*card\.style\.maxHeight\s*=\s*'';/,
    'expected cache page to define a helper that clears the host shell inline height'
  );
  assert.match(
    cachePageSource,
    /function clearPanelHeight\(card\)[\s\S]*if \(stretchBox\) stretchBox\.style\.height\s*=\s*'';[\s\S]*if \(innerCard\)\s+innerCard\.style\.height\s*=\s*'';/,
    'expected the clear-height helper to clear stretch box and inner card inline heights'
  );
  assert.match(
    cachePageSource,
    /function clearPanelHeight\(card\)[\s\S]*if \(container\) \{[\s\S]*container\.style\.height\s*=\s*'';[\s\S]*container\.style\.maxHeight\s*=\s*'';[\s\S]*container\.style\.overflowY\s*=\s*'';[\s\S]*\}/,
    'expected the clear-height helper to clear container sizing styles as well'
  );
  assert.match(
    cachePageSource,
    /if \(card\.classList\.contains\('glarity--minimized'\)\) \{[\s\S]*clearPanelHeight\(card\);[\s\S]*return;[\s\S]*\}/,
    'expected syncPanelHeight to use the clear-height helper when the summary host is minimized'
  );
});

test('youtube panel height sync observes minimize and expand changes so restored shells regain player-aligned height', () => {
  assert.match(
    cachePageSource,
    /new MutationObserver\(applyHeight\)/,
    'expected a mutation observer to rerun height sync when the summary shell changes state'
  );
  assert.match(
    cachePageSource,
    /attributeFilter:\s*\['class'\]/,
    'expected the mutation observer to watch class changes on the summary host'
  );
  assert.match(
    cachePageSource,
    /childList:\s*true,\s*subtree:\s*true/,
    'expected the mutation observer to watch remounting of stretch box content after expand'
  );
});

test('youtube panel height sync keeps watching when player or summary panel mounts late', () => {
  assert.match(
    cachePageSource,
    /let _heightInitOb = null;/,
    'expected cache page to keep a dedicated observer for late YouTube player/panel mounting'
  );
  assert.match(
    cachePageSource,
    /function stopHeightInitObserver\(\)[\s\S]*_heightInitOb\.disconnect\(\);[\s\S]*_heightInitOb = null;/,
    'expected cache page to stop the late-mount observer once height sync is attached'
  );
  assert.match(
    cachePageSource,
    /_heightInitOb = new MutationObserver\(trySync\);[\s\S]*_heightInitOb\.observe\(document\.documentElement \|\| document\.body, \{ childList: true, subtree: true \}\);/,
    'expected initSyncPanelHeight to observe YouTube SPA DOM changes instead of relying only on short polling'
  );
  assert.doesNotMatch(
    cachePageSource,
    /Date\.now\(\) \+ 10000/,
    'expected height sync not to give up permanently after a 10 second deadline'
  );
});

test('youtube panel height sync records bounded session diagnostics for key lifecycle events', () => {
  assert.match(
    cachePageSource,
    /const PANEL_HEIGHT_DIAG_KEY = '__glarityPanelHeightDiag__';/,
    'expected panel height diagnostics to use the documented sessionStorage key'
  );
  assert.match(
    cachePageSource,
    /const PANEL_HEIGHT_DIAG_LIMIT = 20;/,
    'expected panel height diagnostics to retain only a small bounded history'
  );
  assert.match(
    cachePageSource,
    /function recordPanelHeightDiag\(event, details = \{\}\)[\s\S]*sessionStorage\.getItem\(PANEL_HEIGHT_DIAG_KEY\)[\s\S]*entries\.slice\(-PANEL_HEIGHT_DIAG_LIMIT\)[\s\S]*sessionStorage\.setItem\(PANEL_HEIGHT_DIAG_KEY, JSON\.stringify\(bounded\)\);/,
    'expected panel height diagnostics to append bounded records into sessionStorage'
  );
  assert.match(
    cachePageSource,
    /recordPanelHeightDiag\('init-start'/,
    'expected initSyncPanelHeight to record when height initialization starts'
  );
  assert.match(
    cachePageSource,
    /recordPanelHeightDiag\('waiting-late-mount'/,
    'expected initSyncPanelHeight to record when it starts waiting for late player or panel mounting'
  );
  assert.match(
    cachePageSource,
    /recordPanelHeightDiag\('sync-attached'/,
    'expected syncPanelHeight to record when resize and panel observers are attached'
  );
  assert.match(
    cachePageSource,
    /recordPanelHeightDiag\('height-applied'/,
    'expected applyHeight to record the measured player and panel heights after syncing'
  );
  assert.match(
    cachePageSource,
    /recordPanelHeightDiag\('init-stopped'/,
    'expected stopHeightInitObserver to record when the late-mount observer is stopped'
  );
});
