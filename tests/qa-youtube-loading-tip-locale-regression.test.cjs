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

test('YouTube QA loading tip does not include Glarity brand name', () => {
  for (const baseRelativePath of ['_locales', 'build/chromium/_locales']) {
    for (const { locale, relativePath } of listLocaleFiles(baseRelativePath)) {
      const messages = readMessages(relativePath);
      const loadingTip = messages.aiAskYoutubeTip.message;
      assert.ok(!loadingTip.includes('Glarity'), `${relativePath} should not include Glarity`);
      if (locale === 'zh_CN') {
        assert.equal(loadingTip, '正在预测您想了解的问题');
      } else if (locale === 'zh_TW') {
        assert.equal(loadingTip, '正在預測您感興趣的問題');
      } else {
        assert.equal(loadingTip, 'Predicting the questions you might be interested in');
      }
    }
  }
});

