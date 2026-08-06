const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.css'),
  'utf8'
);

test('youtube summary panel outer card uses the video-like corner radius', () => {
  assert.match(
    css,
    /\.glarity--custom__summary\.glarity--chatgpt--youtube #GlarityStretchableBox \.glarity---card\{[^}]*border-radius:13px!important[^}]*\}/,
    'expected the YouTube summary panel outer card to use a scoped 13px radius'
  );
});

test('youtube summary panel outer card does not clip the corner minimize button', () => {
  const rule = css.match(
    /\.glarity--custom__summary\.glarity--chatgpt--youtube #GlarityStretchableBox \.glarity---card\{[^}]*\}/
  );

  assert.ok(rule, 'expected a scoped YouTube summary panel card radius rule');
  assert.doesNotMatch(
    rule[0],
    /overflow:hidden/,
    'expected the outer card to avoid clipping the half-outside resize icon'
  );
});
