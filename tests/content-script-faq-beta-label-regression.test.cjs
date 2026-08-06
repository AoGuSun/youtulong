const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

test('faq panel title no longer appends beta label, while ai_chapter beta remains', () => {
  assert.doesNotMatch(
    source,
    /\$\{K1\("faq_about"\)\}\s*\(\$\{K1\("beta"\)\}\)/,
    'faq_about should not append beta label'
  );
  assert.match(
    source,
    /\$\{K1\("ai_chapter"\)\}\s*\(\$\{K1\("beta"\)\}\)/,
    'ai_chapter beta label should remain unchanged'
  );
});
