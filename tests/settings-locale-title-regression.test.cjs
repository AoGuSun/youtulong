const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const zhCnMessages = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '..', '_locales', 'zh_CN', 'messages.json'),
    'utf8'
  )
);

const zhTwMessages = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '..', '_locales', 'zh_TW', 'messages.json'),
    'utf8'
  )
);

test('zh-CN settings title uses 提  示 词 for the prompt section', () => {
  assert.equal(
    zhCnMessages.plan_pro_funcList2 && zhCnMessages.plan_pro_funcList2.message,
    '提  示 词'
  );
});

test('zh-TW settings title uses 提  示 詞 for the prompt section', () => {
  assert.equal(
    zhTwMessages.plan_pro_funcList2 && zhTwMessages.plan_pro_funcList2.message,
    '提  示 詞'
  );
});
