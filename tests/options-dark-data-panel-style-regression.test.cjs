const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.join(__dirname, '..');
const optionsStyle = fs.readFileSync(path.join(repoRoot, 'options.css'), 'utf8');
const diagnosticsUi = fs.readFileSync(path.join(repoRoot, 'youtulong-subtitle-diagnostics-ui.js'), 'utf8');

test('options dark mode paints the document surface and softens the header divider', () => {
  assert.match(
    optionsStyle,
    /html:has\(body \.glarity--dark\),body:has\(\.glarity--dark\),html\.glarity--dark,body\.glarity--dark\{[^}]*background:#111[^}]*color:#f5f7fa[^}]*\}/,
    'expected the dark options root to paint the browser overscroll surface dark'
  );
  assert.match(
    optionsStyle,
    /\.glarity--dark\.glarity---container,\.glarity--dark \.glarity---container\{[^}]*background:#111[^}]*\}/,
    'expected the actual dark class on the options container to paint the app shell dark'
  );
  assert.match(
    optionsStyle,
    /\.glarity--dark \.glarity--header\{[^}]*border-bottom-color:rgba\(255,255,255,\.18\)[^}]*\}/,
    'expected the Options header divider to use a softer dark-mode gray'
  );
});

test('subtitle diagnostics data panel has explicit dark-mode section and card surfaces', () => {
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-panel\{[^}]*color:#f5f7fa[^}]*\}/,
    'expected the diagnostics panel text to adapt in dark mode'
  );
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-section\{[^}]*background:#151515[^}]*border-color:rgba\(255,255,255,\.14\)[^}]*\}/,
    'expected diagnostics sections such as 总览/路径统计/场景统计 to use a dark surface'
  );
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-header\{[^}]*background:#1b1b1b[^}]*border-bottom-color:rgba\(255,255,255,\.12\)[^}]*\}/,
    'expected diagnostics section headers to use a dark header surface'
  );
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-card\{[^}]*background:#181818[^}]*border-color:rgba\(255,255,255,\.12\)[^}]*\}/,
    'expected overview metric cards to stop using the light gradient in dark mode'
  );
});

test('subtitle diagnostics dark mode covers tables, advanced details, and form controls', () => {
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-table\{[^}]*background:#151515[^}]*color:#e8e8e8[^}]*\}/,
    'expected diagnostics tables to use dark backgrounds'
  );
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-table th\{[^}]*background:#1b1b1b[^}]*border-bottom-color:rgba\(255,255,255,\.12\)[^}]*\}/,
    'expected diagnostics table headers to use dark backgrounds'
  );
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-details\{[^}]*background:#151515[^}]*border-color:rgba\(255,255,255,\.14\)[^}]*\}/,
    'expected the advanced export details block to use a dark surface'
  );
  assert.match(
    diagnosticsUi,
    /\.glarity--dark \.gsd-select\{[^}]*background:#1b1b1b[^}]*color:#f5f7fa[^}]*border-color:rgba\(255,255,255,\.18\)[^}]*\}/,
    'expected diagnostic selects to remain readable in dark mode'
  );
});
