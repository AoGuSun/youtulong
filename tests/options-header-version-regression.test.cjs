const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const optionsSource = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8'
);

test('options header shows a plain version string without the old glarity prefix', () => {
  assert.match(
    optionsSource,
    /className:"glarity--header-version"/,
    'expected the options header version node to exist'
  );
  assert.doesNotMatch(
    optionsSource,
    /children:\["glarity ",\$y\(\)\]/,
    'options header version should not prepend the old glarity brand'
  );
  assert.match(
    optionsSource,
    /children:\[\$y\(\)\]/,
    'options header version should render the version number by itself'
  );
});
