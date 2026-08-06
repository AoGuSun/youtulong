const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const injectSource = fs.readFileSync(
  path.join(__dirname, '..', 'subtitle', 'inject.js'),
  'utf8',
);

test('subtitle inject phase 1 prioritizes ANDROID, then WEB, with IOS as the last fallback Path C probe', () => {
  assert.match(
    injectSource,
    /const PATH_C_PRIMARY_CLIENT_NAME = 'ANDROID'/,
    'expected phase 1 to define ANDROID as the primary Path C probe client',
  );
  assert.match(
    injectSource,
    /const PATH_C_WEB_DELAY_MS = \d+/,
    'expected phase 1 to keep an explicit delayed fallback window for WEB',
  );
  assert.match(
    injectSource,
    /const PATH_C_IOS_DELAY_MS = \d+/,
    'expected phase 1 to define an explicit tertiary fallback window for IOS',
  );
  assert.match(
    injectSource,
    /const androidClient = INNER_TUBE_CLIENTS\.find\(\(client\) => client\.name === PATH_C_PRIMARY_CLIENT_NAME\)[\s\S]*scheduleClientProbe\(androidClient, 0\)/,
    'expected phase 1 to schedule ANDROID immediately as the first Path C probe',
  );
  assert.match(
    injectSource,
    /const webClient = INNER_TUBE_CLIENTS\.find\(\(client\) => client\.name === 'WEB'\)[\s\S]*scheduleClientProbe\(webClient, PATH_C_WEB_DELAY_MS\)/,
    'expected phase 1 to schedule WEB as the second delayed Path C probe',
  );
  assert.match(
    injectSource,
    /const iosClient = INNER_TUBE_CLIENTS\.find\(\(client\) => client\.name === 'IOS'\)[\s\S]*scheduleClientProbe\(iosClient, PATH_C_IOS_DELAY_MS\)/,
    'expected phase 1 to schedule IOS as the last fallback Path C probe',
  );
});

test('subtitle inject phase 1B claims the first valid Path C track before body fetch and blocks duplicate body fetches', () => {
  assert.match(
    injectSource,
    /function claimTrackProbe\(clientName, track\)/,
    'expected phase 1B to define an explicit first-track claim helper for Path C',
  );
  assert.match(
    injectSource,
    /probeSession\.trackClaimed = true[\s\S]*probeSession\.trackClaimedBy = clientName/,
    'expected phase 1B to store which client won the Path C track claim',
  );
  assert.match(
    injectSource,
    /decision: 'skipped_after_claim'/,
    'expected non-winning Path C clients to be recorded as skipped_after_claim instead of entering body fetch',
  );
});
