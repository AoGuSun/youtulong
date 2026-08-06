const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.join(__dirname, '..');
const optionsStyle = fs.readFileSync(path.join(repoRoot, 'options.css'), 'utf8');
const apiTestSource = fs.readFileSync(path.join(repoRoot, 'api-test.js'), 'utf8');
const priceUiSource = fs.readFileSync(path.join(repoRoot, 'youtulong-price-ui.js'), 'utf8');
const cacheUiSource = fs.readFileSync(path.join(repoRoot, 'youtulong-cache-options-ui.js'), 'utf8');

test('API Status panel has dark-mode surface and readable text overrides', () => {
  assert.match(apiTestSource, /#api-test-panel\{[^}]*background:#181818!important[^}]*border-color:rgba\(255,255,255,\.16\)!important[^}]*color:#e8e8e8!important/s);
  assert.match(apiTestSource, /#api-test-panel #api-test-results \.api-test-muted\{[^}]*color:#8f98a3!important/s);
});

test('model price panel has dark-mode overrides for title, rate box, table, and inputs', () => {
  assert.match(priceUiSource, /class="glarity-price-panel"/);
  assert.match(optionsStyle, /\.glarity--dark #glarity-price-mount \.glarity-price-panel\{[^}]*border-top-color:rgba\(255,255,255,\.16\)!important/s);
  assert.match(optionsStyle, /\.glarity--dark #glarity-price-mount \.glarity-price-panel table tr\[style\]\{[^}]*border-bottom-color:rgba\(255,255,255,\.16\)!important/s);
  assert.match(optionsStyle, /\.glarity--dark #glarity-price-mount input\[data-id\]\{[^}]*background:#202020!important[^}]*color:#f5f7fa!important/s);
});

test('summary cache options panel has dark-mode section, header, form, and button styles', () => {
  assert.match(cacheUiSource, /\.glarity--dark \.gc-panel\{[^}]*color:#e8e8e8/s);
  assert.match(cacheUiSource, /\.glarity--dark \.gc-section\{[^}]*background:#151515[^}]*border-color:rgba\(255,255,255,\.16\)/s);
  assert.match(cacheUiSource, /\.glarity--dark \.gc-section-header\{[^}]*background:#1b1b1b[^}]*color:#f5f7fa/s);
  assert.match(cacheUiSource, /\.glarity--dark \.gc-btn,.glarity--dark \.gc-select,.glarity--dark \.gc-input,.glarity--dark \.gc-priority-btn,.glarity--dark \.gc-page-btn\{[^}]*background:#202020[^}]*color:#f5f7fa/s);
});
