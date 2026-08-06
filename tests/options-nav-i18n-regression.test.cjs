const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.join(__dirname, '..')

const expectedMessages = {
  zh_CN: {
    option_nav_data_panel: '数据面板',
    option_nav_prompts: '提示词',
    option_nav_qa_prompts: 'Q-A问答',
    option_nav_backup_migrate: '备份迁移',
    option_nav_settings: 'API设置',
    option_nav_summary_cache: '摘要缓存',
    option_nav_subtitle: '字幕翻译',
  },
  zh_TW: {
    option_nav_data_panel: '數據面板',
    option_nav_prompts: '提示詞',
    option_nav_qa_prompts: 'Q-A問答',
    option_nav_backup_migrate: '備份遷移',
    option_nav_settings: 'API設定',
    option_nav_summary_cache: '摘要快取',
    option_nav_subtitle: '字幕翻譯',
  },
  en: {
    option_nav_data_panel: 'Data Panel',
    option_nav_prompts: 'Prompts',
    option_nav_qa_prompts: 'Q-A',
    option_nav_backup_migrate: 'Backup',
    option_nav_settings: 'Settings',
    option_nav_summary_cache: 'Abstract',
    option_nav_subtitle: 'Subtitle',
  },
  en_US: {
    option_nav_data_panel: 'Data Panel',
    option_nav_prompts: 'Prompts',
    option_nav_qa_prompts: 'Q-A',
    option_nav_backup_migrate: 'Backup',
    option_nav_settings: 'Settings',
    option_nav_summary_cache: 'Abstract',
    option_nav_subtitle: 'Subtitle',
  },
  en_GB: {
    option_nav_data_panel: 'Data Panel',
    option_nav_prompts: 'Prompts',
    option_nav_qa_prompts: 'Q-A',
    option_nav_backup_migrate: 'Backup',
    option_nav_settings: 'Settings',
    option_nav_summary_cache: 'Abstract',
    option_nav_subtitle: 'Subtitle',
  },
}

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8')
}

function readMessages(locale) {
  return JSON.parse(readProjectFile(path.join('_locales', locale, 'messages.json')))
}

test('options navigation labels have dedicated zh-CN and English locale messages', () => {
  for (const [locale, expected] of Object.entries(expectedMessages)) {
    const messages = readMessages(locale)
    for (const [key, message] of Object.entries(expected)) {
      assert.equal(
        messages[key] && messages[key].message,
        message,
        `${locale} should define ${key}`,
      )
    }
  }
})

test('options navigation reads the dedicated nav locale keys without changing tab ids', () => {
  const optionsSource = readProjectFile('options.js')
  const diagnosticsOwnerSource = readProjectFile(
    path.join('src', 'options', 'subtitle-diagnostics-owner.js'),
  )

  for (const key of Object.keys(expectedMessages.en)) {
    assert.match(
      optionsSource + diagnosticsOwnerSource,
      new RegExp(key),
      `expected navigation code to reference ${key}`,
    )
  }

  for (const tabKey of [
    'subtitleDiagnostics',
    'youtube',
    'youtube-qa',
    'provider',
    'cacheManagement',
    'backupMigrate',
    'subtitleTranslation',
  ]) {
    assert.match(optionsSource + diagnosticsOwnerSource, new RegExp(tabKey))
  }

  assert.doesNotMatch(
    diagnosticsOwnerSource,
    /label:\s*language === ['"]zh-TW['"] \? ['"]數據面板['"] : ['"]数据面板['"]/,
    'subtitle diagnostics nav label should not be hardcoded by language branch',
  )
  assert.doesNotMatch(
    optionsSource,
    /children:\[\(0,c0\.jsx\)\(z81,\{size:16\}\)," ",_\(W?["']plan_pro_funcList2["']\)\]/,
    'youtube nav label should not use the old plan_pro_funcList2 key',
  )
  assert.doesNotMatch(
    optionsSource,
    /children:\[\(0,c0\.jsx\)\(Tr1,\{size:16\}\)," ",_\(W?["']option_general["']\)\]/,
    'settings nav label should not use the old option_general key',
  )
  assert.doesNotMatch(
    optionsSource,
    /children:\[\(0,c0\.jsx\)\("span",\{style:\{display:"inline-flex",width:"16px",justifyContent:"center"\},children:"🗂️"\}\)," ","缓存管理"\]/,
    'summary cache nav label should not be hardcoded',
  )
  assert.doesNotMatch(
    optionsSource,
    /class="glarity---tabs-tab-btn"><span style="display:inline-flex;width:16px;justify-content:center">🌐<\/span> 字幕翻译<\/div>/,
    'subtitle nav label should not be hardcoded in the injected tab markup',
  )
})

test('options navigation keeps clean locale text while visually aligning short zh-CN labels', () => {
  const messages = readMessages('zh_CN')
  const optionsSource = readProjectFile('options.js')

  assert.equal(messages.option_nav_prompts.message, '提示词')
  assert.notEqual(messages.option_nav_prompts.message, '提  示 词')
  assert.match(
    optionsSource,
    /_glarityRenderOptionsNavLabel\(_,\s*"option_nav_prompts",\s*\{justifyCjk:\s*!0\}\)/,
    'the short zh-CN prompts label should be visually justified in the UI layer',
  )
  assert.match(
    optionsSource,
    /_glarityRenderOptionsNavLabel\(_,\s*"option_nav_settings",\s*\{justifyCjk:\s*!0\}\)/,
    'the mixed API settings label should use the same visual text slot',
  )
  assert.match(
    optionsSource,
    /glarity--options-nav-label--justify-cjk/,
    'the actual options entry should define a dedicated class for visual CJK justification',
  )
  assert.match(
    optionsSource,
    /\(0,c0\.jsx\)\(z81,\{size:16,style:\{minWidth:"16px",width:"16px"\}\}\)/,
    'the YouTube nav icon should use the same 16px icon slot as emoji nav icons',
  )
  assert.match(
    optionsSource,
    /\(0,c0\.jsx\)\(Tr1,\{size:16,style:\{minWidth:"16px",width:"16px"\}\}\)/,
    'the API settings nav icon should use the same 16px icon slot as emoji nav icons',
  )
})

test('options page can deep-link to API trigger mode settings', () => {
  const optionsSource = readProjectFile('options.js')

  assert.match(
    optionsSource,
    /id:"glarity-options-trigger-mode"/,
    'expected trigger mode settings to expose a stable DOM target',
  )
  assert.match(
    optionsSource,
    /new URLSearchParams\(window\.location\.search\)\.get\("target"\)/,
    'expected options page to read the target query parameter',
  )
  assert.match(
    optionsSource,
    /target.*==="triggerMode"/,
    'expected options page to recognize the triggerMode deep-link target',
  )
  assert.match(
    optionsSource,
    /scrollIntoView\(\{block:"center"/,
    'expected options page to scroll the trigger mode target into view',
  )
})
