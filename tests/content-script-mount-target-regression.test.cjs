const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

test('aXa uses local mount-target helpers instead of depending on kN directly', () => {
  assert.match(source, /function _glarityFindMountTarget\(/, 'expected local mount-target helper to exist');
  assert.match(source, /function _glarityWaitForMountTarget\(/, 'expected bounded mount-target helper to exist');
  assert.match(
    source,
    /C=yield _glarityWaitForMountTarget\(y\|\|\[\]/,
    'expected YouTube append branch to use bounded local mount-target helper',
  );
  assert.match(
    source,
    /C=_glarityFindMountTarget\(y\|\|\[\]\)/,
    'expected non-YouTube append branch to keep using local mount-target helper',
  );
});
