const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.css'),
  'utf8'
);

test('content-script.css hides the resize icon by default and reveals it from the actual active style source', () => {
  assert.match(
    css,
    /\.glarity-resize-icon\{[^}]*opacity:0[^}]*visibility:hidden[^}]*\}/,
    'expected the active css source to hide the resize icon by default with visibility:hidden'
  );
  assert.match(
    css,
    /\.glarity--custom__summary:hover \.glarity-resize-icon\{[^}]*opacity:1[^}]*visibility:visible[^}]*\}/,
    'expected expanded youtube summary panels to reveal the resize icon on host hover from content-script.css'
  );
});

test('content-script.css keeps the same resize icon persistently visible when the youtube summary is minimized', () => {
  assert.match(
    css,
    /section\.glarity--custom__summary\.glarity--minimized \.glarity-resize-icon\{[^}]*opacity:1[^}]*visibility:visible!important[^}]*z-index:2147483000[^}]*\}/,
    'expected minimized youtube summary shells to keep the expand icon fully visible from content-script.css'
  )
  assert.match(
    css,
    /section\.glarity--custom__summary\.glarity--minimized #GlarityStretchableBox,[\s\S]*opacity:1!important/,
    'expected content-script.css to keep stretchbox/card opacity:1 while minimized'
  );
  assert.match(
    css,
    /section\.glarity--custom__summary\.glarity--minimized \.glarity-resize-icon:hover\{[^}]*opacity:1[^}]*\}/,
    'expected minimized youtube summary shells to raise the icon opacity on hover from content-script.css'
  );
});
