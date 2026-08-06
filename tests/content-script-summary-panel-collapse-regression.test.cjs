const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

const qzaStart = source.indexOf('function qza(){');
const qzaEnd = source.indexOf('var o3,oO0,vQ,hrt,mc,sO0,dO0=A(()=>', qzaStart);
const qzaSource = qzaStart >= 0 && qzaEnd > qzaStart ? source.slice(qzaStart, qzaEnd) : '';

test('youtube summary collapse toggles a minimized class on the host shell', () => {
  assert.match(
    qzaSource,
    /classList\.remove\("glarity--minimized"\).*classList\.add\("glarity--minimized"\)/s,
    'expected qza to toggle a glarity--minimized class on the host shell'
  );
});

test('youtube summary collapse resolves the host shell from the current instance', () => {
  assert.match(
    qzaSource,
    /querySelector\("#glarity--custom-container"\).*closest\("section\.glarity--custom__summary"\).*(document\.querySelector\("section\.glarity--custom__summary"\)|querySelector\("section\.glarity--custom__summary"\))/s,
    'expected qza to resolve the summary host section for minimized class sync'
  );
});

test('youtube summary collapse keeps the summary tree mounted instead of swapping to a minimized-only shell', () => {
  assert.doesNotMatch(
    qzaSource,
    /i1\?\(0,mc\.jsx\)\(gR1/,
    'expected qza to stop unmounting the expanded summary tree when minimized'
  );
  assert.doesNotMatch(
    qzaSource,
    /glarity--summary-shell--minimized/,
    'expected qza to stop rendering a dedicated minimized-only shell branch'
  );
  assert.match(
    qzaSource,
    /\(0,mc\.jsx\)\(gR1,\{/,
    'expected the stretchable summary shell to remain mounted while minimized'
  );
  assert.match(
    qzaSource,
    /glarity--summary-body--collapsed/,
    'expected minimized state to mark the summary body collapsed without unmounting it'
  );
});

test('youtube summary collapse keeps using the same resize icon', () => {
  assert.doesNotMatch(
    qzaSource,
    /glarity--minimized-bar/,
    'expected qza to stop rendering a dedicated minimized bar when collapsed'
  );
  assert.match(
    qzaSource,
    /className:"glarity-resize-icon",onClick:\(\)=>d1\(!i1\)/,
    'expected the original resize icon toggle to remain available'
  );
});

test('youtube summary collapse no longer relies on inner display toggling as the primary mechanism', () => {
  assert.doesNotMatch(
    qzaSource,
    /style:\{display:i1\?"block":"none"\}/,
    'expected qza to stop relying on inner display toggling as the primary collapse mechanism'
  );
});

test('content-script defines minimized shell styles for the youtube summary host', () => {
  assert.match(
    source,
    /section\.glarity--custom__summary\.glarity--minimized/,
    'expected content-script css to define minimized host-shell rules'
  );
  assert.match(
    source,
    /section\.glarity--custom__summary\.glarity--minimized[\s\S]*height:\s*36px\s*!important;[\s\S]*max-height:\s*36px\s*!important;[\s\S]*min-height:\s*36px\s*!important;/,
    'expected minimized host-shell css to keep a 36px expand chip so the restore icon remains visible/clickable'
  );
  assert.match(
    source,
    /section\.glarity--custom__summary\.glarity--minimized #GlarityStretchableBox,[\s\S]*opacity:\s*1\s*!important;/,
    'expected minimized shell ancestors of the expand icon to stay opacity:1'
  );
  assert.match(
    source,
    /\.glarity--summary-body--collapsed/,
    'expected content-script css to hide the mounted summary body while minimized'
  );
  assert.match(
    source,
    /\.glarity--custom__summary:hover \.glarity-resize-icon[\s\S]*opacity:\s*1/,
    'expected expanded youtube summary panels to reveal the resize icon when the host is hovered'
  );
});

test('youtube summary collapse preserves restore height through an explicit stretch-height state', () => {
  assert.match(
    qzaSource,
    /glarityQzaStretchHeight|glaritySetQzaStretchHeight/,
    'expected qza to keep an explicit stretch-height state for restore'
  );
});

test('youtube minimized host keeps a compact expand chip without filling the right rail', () => {
  assert.match(
    source,
    /section\.glarity--custom__summary\.glarity--minimized[\s\S]*width:\s*36px\s*!important;[\s\S]*min-width:\s*36px\s*!important;/,
    'expected minimized host shell to keep a compact chip width for the expand control'
  );
  assert.match(
    source,
    /section\.glarity--custom__summary\.glarity--minimized \.glarity-resize-icon[\s\S]*pointer-events:\s*auto/,
    'expected minimized expand icon to remain clickable'
  );
});
