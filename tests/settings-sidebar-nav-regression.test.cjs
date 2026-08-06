const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const optionsSource = fs.readFileSync(
  path.join(__dirname, '..', 'options.js'),
  'utf8'
);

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

test('settings sidebar uses the requested tab order', () => {
  const order = Array.from(
    optionsSource.matchAll(/\},\"(youtube|provider|enableGlarity|customizePrompt|pageSummary|subtitleDiagnostics|cacheManagement|backupMigrate)\"\)/g),
    (match) => match[1]
  );

  assert.deepEqual(
    order.slice(-5),
    [
      'subtitleDiagnostics',
      'youtube',
      'provider',
      'cacheManagement',
      'backupMigrate',
    ]
  );
  assert.ok(
    !order.slice(-5).includes('enableGlarity'),
    'expected enableGlarity to be removed from the visible settings sidebar order'
  );
  assert.ok(
    !order.slice(-5).includes('customizePrompt'),
    'expected customizePrompt to be removed from the visible settings sidebar order'
  );
  assert.ok(
    !order.slice(-5).includes('pageSummary'),
    'expected pageSummary to be removed from the visible settings sidebar order'
  );
});

test('settings page defaults to subtitle diagnostics and keeps the special tab icons aligned', () => {
  assert.match(
    optionsSource,
    /\[P,t1\]=\(0,\$t\.useState\)\("subtitleDiagnostics"\)/,
    'expected settings page to default to subtitleDiagnostics on first open'
  );
  assert.match(
    optionsSource,
    /defaultActiveKey:"subtitleDiagnostics"/,
    'expected tabs defaultActiveKey to stay aligned with the subtitleDiagnostics default state'
  );
  assert.doesNotMatch(
    optionsSource,
    /h1x=new Set\(\["youtube","provider","enableGlarity","customizePrompt","pageSummary","subtitleDiagnostics","cacheManagement"\]\)/,
    'expected settings route whitelist to drop enableGlarity, customizePrompt, and pageSummary after the YouTube-only UI cleanup'
  );
  assert.doesNotMatch(
    optionsSource,
    /h1x=new Set\(\["youtube","provider","customizePrompt","pageSummary","subtitleDiagnostics","cacheManagement"\]\)/,
    'expected settings route whitelist to stop accepting customizePrompt once the page is removed'
  );
  assert.doesNotMatch(
    optionsSource,
    /h1x=new Set\(\["youtube","provider","pageSummary","subtitleDiagnostics","cacheManagement"\]\)/,
    'expected settings route whitelist to stop accepting pageSummary once the page is removed'
  );
  assert.match(
    optionsSource,
    /\(0,c0\.jsx\)\("span",\{style:\{display:"inline-flex",width:"16px",justifyContent:"center"\},children:"📈"\}\)/,
    'expected subtitle diagnostics tab to wrap its icon in a fixed-width inline-flex span for alignment'
  );
  assert.match(
    optionsSource,
    /\(0,c0\.jsx\)\("span",\{style:\{display:"inline-flex",width:"16px",justifyContent:"center"\},children:"🗂️"\}\)/,
    'expected cache management tab to wrap its icon in a fixed-width inline-flex span for alignment'
  );
  assert.doesNotMatch(
    optionsSource,
    /children:\["🧪"," "/,
    'expected subtitle diagnostics tab to stop using a raw emoji string in the nav label'
  );
  assert.doesNotMatch(
    optionsSource,
    /children:\["📊"," "/,
    'expected cache management tab to stop using a raw emoji string in the nav label'
  );
});

test('settings sidebar uses the requested zh-CN labels', () => {
  assert.equal(zhCnMessages.plan_pro_funcList2 && zhCnMessages.plan_pro_funcList2.message, '提  示 词');
  assert.equal(zhCnMessages.option_general && zhCnMessages.option_general.message, 'API 设置');
  assert.equal(zhCnMessages.enable_disable_glarity && zhCnMessages.enable_disable_glarity.message, '启用/禁用');
  assert.equal(zhCnMessages.customize_prompt && zhCnMessages.customize_prompt.message, '自定义摘要指令');
  assert.equal(zhCnMessages.page_summary && zhCnMessages.page_summary.message, '总结页面');
  assert.match(optionsSource, /数据面板/);
  assert.doesNotMatch(optionsSource, /字幕诊断/);
  assert.doesNotMatch(optionsSource, /字幕抓取诊断/);
});

test('settings sidebar uses the requested zh-TW labels', () => {
  assert.equal(zhTwMessages.plan_pro_funcList2 && zhTwMessages.plan_pro_funcList2.message, '提  示 詞');
  assert.equal(zhTwMessages.option_general && zhTwMessages.option_general.message, 'API 設定');
  assert.equal(zhTwMessages.enable_disable_glarity && zhTwMessages.enable_disable_glarity.message, '啟用/禁用');
  assert.equal(zhTwMessages.customize_prompt && zhTwMessages.customize_prompt.message, '自定義摘要指令');
  assert.equal(zhTwMessages.page_summary && zhTwMessages.page_summary.message, '總結頁面');
  assert.match(optionsSource, /數據面板/);
  assert.doesNotMatch(optionsSource, /字幕診斷/);
});
