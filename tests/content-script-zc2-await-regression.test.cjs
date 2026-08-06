const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

test('zc2 awaits mO0 so async mount failures surface in diagnostics', () => {
  assert.match(
    source,
    /yield\s+mO0\(\{userConfig:e,SitesConfig:Dat\}\)/,
    'expected zc2 to await mO0 instead of fire-and-forget invocation'
  );
});
