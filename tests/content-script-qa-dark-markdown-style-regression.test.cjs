const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.css'),
  'utf8'
);

test('qa markdown emphasis remains readable in dark mode', () => {
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--tabs-gpt--qa \.markdown-body (?:strong|b|em)[^{]*\{[^}]*color:rgba\(255,255,255,\.92\)!important[^}]*\}/,
    'expected dark QA markdown emphasis such as question labels to use a readable light color'
  );
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--faq__list \.glarity--faq-markdown (?:h3|h4|h5|h6)[^{]*\{[^}]*color:rgba\(255,255,255,\.92\)!important[^}]*\}/,
    'expected dark QA FAQ question headings to use a readable light color'
  );
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--faq__list \.glarity--faq-markdown p strong:first-child\{[^}]*color:rgba\(255,255,255,\.92\)!important[^}]*\}/,
    'expected dark QA FAQ leading emphasis labels to use a readable light color'
  );
});

test('qa faq expanded details are readable but still secondary in dark mode', () => {
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--faq__list \.glarity--faq-markdown p\{[^}]*color:rgba\(255,255,255,\.50\)!important[^}]*\}/,
    'expected dark QA FAQ detail paragraphs to be brighter than the light-mode fixed gray'
  );
});

test('qa markdown separators are subtle in dark mode', () => {
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--tabs-gpt--qa \.markdown-body hr\{[^}]*background:rgba\(255,255,255,\.08\)!important[^}]*border-color:rgba\(255,255,255,\.08\)!important[^}]*\}/,
    'expected dark QA markdown separators to be low-contrast instead of bright white'
  );
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--faq__list \.glarity--faq-markdown h3:not\(:first-child\)[^{]*\{[^}]*border-top:1px solid rgba\(255,255,255,\.08\)!important[^}]*\}/,
    'expected dark QA FAQ item top separators to be low-contrast'
  );
  assert.match(
    css,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--faq__list \.glarity--faq-markdown > :last-child\{[^}]*border-bottom:1px solid rgba\(255,255,255,\.08\)!important[^}]*\}/,
    'expected dark QA FAQ item bottom separator to be low-contrast'
  );
});
