const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
);

test('content-script keeps qX0 defined when f5 initializer invokes it', () => {
  assert.match(source, /\bqX0\(\)/, 'expected f5 initializer to invoke qX0()');
  assert.match(source, /(function qX0\b|qX0\s*=)/, 'expected qX0 to be defined in content-script');
});
