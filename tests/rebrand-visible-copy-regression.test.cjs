const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const localesRoot = path.join(root, '_locales');
const internalHtmlIds = [
  /glarity-error-guide-to-options/g,
];
const oldVisiblePatterns = [
  /\bGlarity\b/,
  /https:\/\/glarity\.app/i,
  /Glarity\s+(Pro|Plus|Membership)/i,
  /Sign in to Glarity/i,
  /Glarity Account/i,
];
const oldIntermediateBrandPatterns = [
  /DeepView/g,
  /深观/g,
  /深觀/g,
];
const neutralizedKeys = [
  'chat_quota_used_up_free_plan',
  'chat_quota_used_up_limited_plan',
  'chat_quota_used_up_not_login',
  'glarity_not_use_desc',
  'glarity_not_use_desc_day',
  'plan_plus',
  'plan_pro',
  'quota_insufficiently_login',
  'quota_insufficiently_update',
  'sign_in_glarity',
  'subscribe_pricing_tip',
  'table_glarity',
  'usage_reached',
  'usage_used',
];

function visibleText(text) {
  return internalHtmlIds.reduce((value, pattern) => value.replace(pattern, ''), text);
}

function assertNoOldVisibleCopy(label, text) {
  const normalized = visibleText(String(text || ''));
  for (const pattern of oldVisiblePatterns) {
    assert(
      !pattern.test(normalized),
      `${label} contains old visible brand/service copy: ${pattern}`
    );
  }
}

function assertNoIntermediateBrand(label, text) {
  const normalized = visibleText(String(text || ''));
  for (const pattern of oldIntermediateBrandPatterns) {
    assert(
      !pattern.test(normalized),
      `${label} contains old intermediate brand copy: ${pattern}`
    );
  }
}

for (const manifestPath of [
  'manifest.json',
  'src/manifest.json',
  'src/manifest.runtime.json',
]) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, manifestPath), 'utf8'));
  assert.strictEqual(manifest.version_name, '2.0', `${manifestPath} version_name`);
}

const optionsHtml = fs.readFileSync(path.join(root, 'options.html'), 'utf8');
assert(optionsHtml.includes('<title>YoutuLong</title>'), 'options.html title should use YoutuLong');
assertNoIntermediateBrand('options.html', optionsHtml);

const sourceOptionsHtml = fs.readFileSync(path.join(root, 'src/options/index.html'), 'utf8');
assert(
  sourceOptionsHtml.includes('<title>YoutuLong Source Shell</title>'),
  'source options title should use YoutuLong'
);
assert(
  sourceOptionsHtml.includes('<h1>YoutuLong Source Shell</h1>'),
  'source options heading should use YoutuLong'
);
assertNoIntermediateBrand('src/options/index.html', sourceOptionsHtml);

for (const locale of fs.readdirSync(localesRoot)) {
  const file = path.join(localesRoot, locale, 'messages.json');
  if (!fs.existsSync(file)) continue;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const expectedBrand = 'YoutuLong';
  assert.strictEqual(data.appName?.message, expectedBrand, `${locale} appName`);

  for (const [key, value] of Object.entries(data)) {
    if (!value || typeof value !== 'object') continue;
    assertNoOldVisibleCopy(`${locale}.${key}.message`, value.message);
    assertNoIntermediateBrand(`${locale}.${key}.message`, value.message);

    if (value.placeholders) {
      for (const [placeholderKey, placeholder] of Object.entries(value.placeholders)) {
        assertNoOldVisibleCopy(
          `${locale}.${key}.placeholders.${placeholderKey}.example`,
          placeholder && placeholder.example
        );
        assertNoIntermediateBrand(
          `${locale}.${key}.placeholders.${placeholderKey}.example`,
          placeholder && placeholder.example
        );
      }
    }
  }

  for (const key of neutralizedKeys) {
    if (!data[key]) continue;
    const message = visibleText(data[key].message || '');
    assert(!/\b(Upgrade|Subscribe|Sign in|Pro|Plus|Membership)\b/i.test(message), `${locale}.${key} should be neutralized`);
  }
}

console.log('rebrand visible copy ok');
