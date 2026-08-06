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
  if (!fs.existsSync(basePath)) return [];
  return fs
    .readdirSync(basePath)
    .sort()
    .map((locale) => ({
      locale,
      relativePath: path.join(baseRelativePath, locale, 'messages.json'),
    }))
    .filter(({ relativePath }) => fs.existsSync(path.join(repoRoot, relativePath)));
}

test('video QA placeholder uses Ask anything for every locale', () => {
  for (const baseRelativePath of ['_locales', 'build/chromium/_locales']) {
    for (const { locale, relativePath } of listLocaleFiles(baseRelativePath)) {
      const messages = readMessages(relativePath);
      const placeholder = messages.ask_video_placeholder.message;
      assert.equal(placeholder, 'Ask anything', `${baseRelativePath}/${locale} should use Ask anything`);
    }
  }
});
