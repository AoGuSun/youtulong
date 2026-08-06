const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

test('youtube refresh fallback reads cached summary with the current youtube prompt hash', () => {
  assert.match(
    source,
    /getCacheByPriority\(window\.location\.href,_glarityRefreshPromptHash,"youtube_summary"\)/,
    'expected youtube refresh fallback to request a prompt-aware cached summary instead of any provider summary for the same video'
  );
  assert.match(
    source,
    /_glarityRefreshPromptHash=_gc\.hashPrompt\("",_glarityRefreshPromptText\|\|_glarityRefreshPromptProfile\|\|""\)/,
    'expected youtube refresh fallback to compute the current youtube prompt hash before reading cache'
  );
});
