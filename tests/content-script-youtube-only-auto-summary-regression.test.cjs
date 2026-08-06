const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
);

function extractAutoSummaryMountSource() {
  const start = source.indexOf('function aXa(r){');
  const end = source.indexOf('}var qR1,$R1,eXa,mO0,bO0=A(()=>{"use strict";', start);
  return start >= 0 && end > start ? source.slice(start, end) : '';
}

test('automatic summary panel mount is limited to YouTube', () => {
  const mountSource = extractAutoSummaryMountSource();

  assert.match(
    mountSource,
    /let i=ll\(\),o=Vf\(\);if\(\(o==null\?void 0:o\.siteName\)!=="youtube"\)\{/,
    'expected aXa to return before automatic summary panel mounting for non-YouTube sites',
  );
  assert.match(
    mountSource,
    /\(Z=document\.querySelector\("section\.glarity--custom__summary"\)\)==null\|\|Z\.remove\(\);return/,
    'expected non-YouTube guard to remove any existing automatic summary panel',
  );
  assert.match(
    mountSource,
    /if\(\(o==null\?void 0:o\.siteName\)==="youtube"\)\{C=yield _glarityWaitForMountTarget\(y\|\|\[\],\{timeoutMs:600,intervalMs:50\}\)\}/,
    'expected YouTube mount path to keep its bounded mount-target wait',
  );
});
