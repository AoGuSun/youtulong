const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function readLocaleMessages(locale) {
  return JSON.parse(read(`_locales/${locale}/messages.json`));
}

function collectFiles(rootDir) {
  const results = [];

  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
      continue;
    }
    results.push(fullPath);
  }

  return results;
}

test('published runtime sources do not retain legacy service domains or old site sync hooks', () => {
  const backgroundSource = read('background.js');
  const offlinePatchSource = read('offline-patch.js');
  const contentScriptSource = read('content-script.js');

  for (const pattern of [
    /account\.felo\.ai/i,
    /log\.felo\.ai/i,
    /google-analytics\.com/i,
  ]) {
    assert.doesNotMatch(
      `${backgroundSource}\n${offlinePatchSource}`,
      pattern,
      `background/offline runtime should not retain legacy service domain: ${pattern}`
    );
  }

  for (const pattern of [
    /a7\.includes\("glarity\.app"\)/,
    /window\.location\.origin==="https:\/\/glarity\.app"/,
    /window\.localStorage\.getItem\("gToken"\)/,
    /dA0\(window\.location\.href,"subscript"\)/,
    /pathname\.includes\("myaccount"\)/,
    /https:\/\/glarity\.app/,
  ]) {
    assert.doesNotMatch(
      contentScriptSource,
      pattern,
      `content script should not retain legacy site sync hook: ${pattern}`
    );
  }
});

test('legacy quota and login prompts are neutralized in primary locales', () => {
  const expectations = [
    {
      locale: 'en',
      values: {
        get_plan_get_more: 'Review Provider Options',
        get_plan_modal_text: 'Provider Options',
        get_plan_modal_title: 'Provider Limit Reached',
        get_unlimited_plan: 'Review Provider Options',
        is_login_expires_tip:
          "<a id='glarity-error-guide-to-options'>Open settings to choose another provider or API key.</a>",
      },
    },
    {
      locale: 'zh_CN',
      values: {
        get_plan_get_more: '查看 Provider 选项',
        get_plan_modal_text: 'Provider 选项',
        get_plan_modal_title: 'Provider 使用受限',
        get_unlimited_plan: '查看 Provider 选项',
        is_login_expires_tip:
          "<a id='glarity-error-guide-to-options'>请打开设置，选择其他 Provider 或配置 API Key。</a>",
      },
    },
    {
      locale: 'zh_TW',
      values: {
        get_plan_get_more: '查看 Provider 選項',
        get_plan_modal_text: 'Provider 選項',
        get_plan_modal_title: 'Provider 使用受限',
        get_unlimited_plan: '查看 Provider 選項',
        is_login_expires_tip:
          "<a id='glarity-error-guide-to-options'>請打開設定，選擇其他 Provider 或配置 API Key。</a>",
      },
    },
  ];

  for (const { locale, values } of expectations) {
    const messages = readLocaleMessages(locale);
    for (const [key, expected] of Object.entries(values)) {
      assert.equal(messages[key] && messages[key].message, expected, `${locale}.${key}`);
    }
  }
});

test('all locales avoid the old commercial fallback prompts for provider guidance keys', () => {
  const localeRoot = path.join(root, '_locales');
  const blockedLegacyValues = new Map([
    ['get_plan_get_more', 'Get More Queries'],
    ['get_plan_modal_text', 'Advanced Queries'],
    ['get_plan_modal_title', 'Insufficient Advanced Queries'],
    ['get_unlimited_plan', 'Get Unlimited Plan For'],
    [
      'is_login_expires_tip',
      "<a id='glarity-error-guide-to-options'>Switch to ChatGPT mode with your ChatGPT account for free continued use</a>",
    ],
  ]);

  for (const locale of fs.readdirSync(localeRoot).sort()) {
    const localePath = path.join(localeRoot, locale);
    if (!fs.statSync(localePath).isDirectory()) continue;

    const messages = readLocaleMessages(locale);
    for (const [key, blockedValue] of blockedLegacyValues) {
      assert.notEqual(
        messages[key] && messages[key].message,
        blockedValue,
        `${locale}.${key} should not keep old commercial fallback wording`
      );
    }
  }
});

test('all locales avoid deeper advanced-query commercial wording', () => {
  const localeRoot = path.join(root, '_locales');
  const blockedLegacyValues = new Map([
    ['advanced', 'Advanced Queries'],
    ['advanced_queries', 'Advanced Queries'],
    ['advanced_queries_size', '$balance$ / $total$ Advanced Queries'],
    ['unlimited_advanced_queries', 'Unlimited Advanced Queries'],
  ]);

  for (const locale of fs.readdirSync(localeRoot).sort()) {
    const localePath = path.join(localeRoot, locale);
    if (!fs.statSync(localePath).isDirectory()) continue;

    const messages = readLocaleMessages(locale);
    for (const [key, blockedValue] of blockedLegacyValues) {
      assert.notEqual(
        messages[key] && messages[key].message,
        blockedValue,
        `${locale}.${key} should not keep deeper advanced-query commercial wording`
      );
    }
  }
});

test('offline compatibility mocks avoid old commercial plan and quota semantics', () => {
  const runtimeBundle = `${read('background.js')}\n${read('offline-patch.js')}`;

  for (const pattern of [
    /planType:\s*['"]PRO['"]/,
    /product_item_type:\s*['"]GLARITY_QUERIES['"]/,
    /product_item_type:\s*['"]GLARITY_TOKENS['"]/,
  ]) {
    assert.doesNotMatch(
      runtimeBundle,
      pattern,
      `offline compatibility mocks should not retain legacy commercial semantics: ${pattern}`
    );
  }

  for (const pattern of [
    /usedTokenCount/,
    /totalTokenCount/,
  ]) {
    assert.match(
      runtimeBundle,
      pattern,
      `offline compatibility mocks should still expose quota-like numeric state for compatibility: ${pattern}`
    );
  }
});

test('published source tree avoids legacy telemetry domains and keeps local telemetry sinks', () => {
  const filesToScan = [
    path.join(root, 'manifest.json'),
    path.join(root, 'src', 'manifest.json'),
    path.join(root, 'src', 'manifest.runtime.json'),
    ...collectFiles(path.join(root, 'src')).filter((filePath) => /\.(js|ts|json)$/.test(filePath)),
  ];

  const sourceBundle = filesToScan
    .map((filePath) => fs.readFileSync(filePath, 'utf8'))
    .join('\n');
  const runtimeBundle = `${read('background.js')}\n${read('offline-patch.js')}`;

  for (const pattern of [
    /account\.felo\.ai/i,
    /log\.felo\.ai/i,
    /google-analytics\.com/i,
  ]) {
    assert.doesNotMatch(
      sourceBundle,
      pattern,
      `published source tree should not retain legacy telemetry domain: ${pattern}`
    );
  }

  for (const pattern of [
    /analytics\/collect/,
    /telemetry\/collect/,
    /register-websocket/,
  ]) {
    assert.match(
      runtimeBundle,
      pattern,
      `runtime compatibility layer should still locally absorb telemetry/websocket path: ${pattern}`
    );
  }
});
