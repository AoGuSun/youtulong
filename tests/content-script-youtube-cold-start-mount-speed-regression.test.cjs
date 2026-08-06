const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
);

test('youtube cold-start mount uses bounded target wait instead of fixed sleeps or direct Zf', () => {
  assert.match(
    source,
    /function _glarityWaitForMountTarget\(/,
    'expected a local bounded mount-target wait helper',
  );
  assert.match(
    source,
    /function _glarityWaitForMountTarget\([\s\S]*?_glarityFindMountTarget\([\s\S]*?_glaritySleep\(/,
    'expected bounded wait helper to reuse local target lookup and sleep',
  );
  assert.doesNotMatch(
    source,
    /if\(\(o==null\?void 0:o\.siteName\)==="youtube"\)\{yield _glaritySleep\(300\)\}/,
    'expected YouTube cold-start path not to hard wait before target lookup',
  );
  assert.doesNotMatch(
    source,
    /if\(!C&&\(o==null\?void 0:o\.siteName\)==="youtube"\)\{yield _glaritySleep\(300\);/,
    'expected YouTube fallback path not to hard wait after target miss',
  );
  assert.match(
    source,
    /if\(\(o==null\?void 0:o\.siteName\)==="youtube"\)\{C=yield _glarityWaitForMountTarget\(/,
    'expected YouTube cold-start path to use the bounded target wait helper',
  );
  assert.doesNotMatch(
    source,
    /if\(\(o==null\?void 0:o\.siteName\)==="youtube"\)\{yield Zf\(/,
    'expected YouTube cold-start path not to call Zf directly',
  );
});

test('youtube cold-start mount rechecks duplicate panel before prepend and removes empty post-render delay', () => {
  assert.match(
    source,
    /if\(!C\)\{return\}if\(\(o==null\?void 0:o\.siteName\)==="youtube"&&document\.querySelector\("section\.glarity--custom__summary"\)\)\{return\}C\.prepend\(E\)/,
    'expected duplicate panel recheck immediately before YouTube prepend',
  );
  assert.doesNotMatch(
    source,
    /setTimeout\(\(\)=>\{let J=document\.querySelector\("section\.glarity--custom__summary"\)\},300\);return/,
    'expected empty post-render 300ms timeout to be removed',
  );
});
