const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..');

function readMessages(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, relativePath), 'utf8'));
}

function listLocaleFiles(baseRelativePath) {
  const basePath = path.join(repoRoot, baseRelativePath);
  return fs
    .readdirSync(basePath)
    .sort()
    .map((locale) => ({
      locale,
      relativePath: path.join(baseRelativePath, locale, 'messages.json'),
    }))
    .filter(({ relativePath }) => fs.existsSync(path.join(repoRoot, relativePath)));
}

test('API settings header copy only mentions AI summaries', () => {
  for (const baseRelativePath of ['_locales', 'build/chromium/_locales']) {
    for (const { locale, relativePath } of listLocaleFiles(baseRelativePath)) {
      const messages = readMessages(relativePath);
      const header = messages.how_to_use.message;
      assert.ok(!header.includes('Glarity'), `${relativePath} header should not include Glarity`);
      assert.ok(!/translat|翻譯|翻译/i.test(header), `${relativePath} header should not mention translation`);
      if (locale === 'zh_CN') {
        assert.equal(header, '连接AI启动摘要');
      } else if (locale === 'zh_TW') {
        assert.equal(header, '連接AI啟動摘要');
      } else {
        assert.equal(header, 'Connect AI to start summaries');
      }
      assert.equal(messages.three_ways_to_access.message, '');
    }
  }
});
