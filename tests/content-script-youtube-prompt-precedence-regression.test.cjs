const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

const qzaStart = source.indexOf(
  'Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{'
);
const qzaEnd = source.indexOf('},ort=(0,bG.memo)(Qza)});', qzaStart);
const qzaSource = qzaStart >= 0 && qzaEnd > qzaStart ? source.slice(qzaStart, qzaEnd) : '';

test('youtube summary requests let the active youtube prompt override inherited default prompt data', () => {
  assert.match(
    qzaSource,
    /promptProfile:cY1\.promptProfile\|\|\(\(P==null\?void 0:P\.data\)==null\?void 0:P\.data\.promptProfile\)\|\|""/,
    'expected Qza to prioritize the active YouTube prompt profile over any inherited prompt profile'
  );
  assert.match(
    qzaSource,
    /prompt:cY1\.promptText\|\|\(\(P==null\?void 0:P\.data\)==null\?void 0:P\.data\.prompt\)\|\|""/,
    'expected Qza to prioritize the active YouTube prompt text over any inherited default prompt'
  );
});
