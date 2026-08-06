const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

function extractQaAdapterSource() {
  const marker = '__glarityCreateQaSessionAdapter=';
  const start = source.indexOf(marker);
  return start >= 0 ? source.slice(start, start + 1600) : '';
}

test('content-script defines a qa session adapter boundary', () => {
  assert.match(
    source,
    /__glarityCreateQaSessionAdapter=/,
    'expected content-script to define a qa session adapter entrypoint'
  );
  assert.match(
    source,
    /__glarityResolveQaSessionState=/,
    'expected content-script to define a qa session state resolver'
  );
  assert.doesNotMatch(
    extractQaAdapterSource(),
    /summaryStatus/,
    'expected qa session adapter to avoid reading summary-owned status fields'
  );
});
