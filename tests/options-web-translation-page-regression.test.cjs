const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const repoRoot = path.join(__dirname, '..')

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8')
}

function readMessages(locale) {
  return JSON.parse(readProjectFile(path.join('_locales', locale, 'messages.json')))
}

test('options navigation exposes web translation locale labels', () => {
  const expected = {
    zh_CN: '网页翻译',
    zh_TW: '網頁翻譯',
    en: 'Web Translation',
    en_US: 'Web Translation',
    en_GB: 'Web Translation',
  }

  for (const [locale, message] of Object.entries(expected)) {
    const messages = readMessages(locale)
    assert.equal(
      messages.option_nav_web_translation && messages.option_nav_web_translation.message,
      message,
      `${locale} should define option_nav_web_translation`,
    )
  }
})

test('options keeps the legacy web translation panel code but soft-disables its mount', () => {
  const optionsSource = readProjectFile('options.js')

  assert.match(optionsSource, /_gcWebTranslationSoftDisabled=!0/)
  assert.match(optionsSource, /_gcWebTranslationOptionsBound/)
  assert.match(optionsSource, /glarityWebTranslationPanel/)
  assert.match(optionsSource, /data-glarity-web-translation-tab/)
  assert.match(optionsSource, /option_nav_web_translation/)
  assert.match(optionsSource, /youtulongWebTranslationSettings/)
  assert.match(optionsSource, /_gcWebTranslationDefaults=\{enabled:!1,service:"google",targetLanguageMode:"follow_ui"/)
  assert.match(optionsSource, /entry:\{contextMenu:!0,pageIcon:!1,gesture:!1\}/)
  assert.match(optionsSource, /displayMode:"bilingual"/)
  assert.match(optionsSource, /_gcSaveWebTranslationSettings/)
  assert.match(
    optionsSource,
    /if\(!_gcWebTranslationSoftDisabled\)\{document\.readyState==="loading"\?document\.addEventListener\("DOMContentLoaded",_gcScheduleWebTranslationOptionsMount,\{once:!0\}\):_gcScheduleWebTranslationOptionsMount\(\)\}/,
    'soft-disabled builds must keep the code but not mount the Options navigation/page',
  )
})

test('web translation P2 hydrates legacy fields and syncs runtime fields on save', () => {
  const optionsSource = readProjectFile('options.js')

  assert.match(optionsSource, /translateService:"translateService"/)
  assert.match(optionsSource, /translateContextMenu:"translateContextMenu"/)
  assert.match(optionsSource, /translateIconDisplay:"translateIconDisplay"/)
  assert.match(optionsSource, /translateDisabledSideBySide:"translateDisabledSideBySide"/)
  assert.match(optionsSource, /translateTargetLanguageSameAsGlarity:"translateTargetLanguageSameAsGlarity"/)
  assert.match(optionsSource, /translateTargetLanguage:"translateTargetLanguage"/)
  assert.match(optionsSource, /translateWhiteList:"translateWhiteList"/)
  assert.match(optionsSource, /translateBlackList:"translateBlackList"/)
  assert.match(optionsSource, /translationStyle:"translationStyle"/)
  assert.match(optionsSource, /translateConcurrencyCount:"translateConcurrencyCount"/)
  assert.match(optionsSource, /translationConfig:"translationConfig"/)

  assert.match(optionsSource, /function _gcLegacyWebSettingsToGrouped\(raw\)/)
  assert.match(optionsSource, /raw\[_gcWebTranslationKeys\.translateService\]==="bing"\?"microsoft"/)
  assert.match(optionsSource, /raw\[_gcWebTranslationKeys\.translateService\]==="llm"\?"currentLlm"/)
  assert.match(optionsSource, /raw\[_gcWebTranslationKeys\.translateContextMenu\]!=="disabled"/)
  assert.match(optionsSource, /raw\[_gcWebTranslationKeys\.translateIconDisplay\]!=="never"/)
  assert.match(optionsSource, /raw\[_gcWebTranslationKeys\.translateDisabledSideBySide\]\?"replace":"bilingual"/)
  assert.match(optionsSource, /raw\[_gcWebTranslationKeys\.translateTargetLanguageSameAsGlarity\]===!1\?"specific":"follow_ui"/)

  assert.match(optionsSource, /function _gcWebToLegacyPatch\(settings,existingTranslationConfig\)/)
  assert.match(optionsSource, /\[_gcWebTranslationKeys\.translateService\]:_gcWebToLegacyService\(normalized\.service\)/)
  assert.match(optionsSource, /\[_gcWebTranslationKeys\.translateContextMenu\]:normalized\.entry\.contextMenu\?"enabled":"disabled"/)
  assert.match(optionsSource, /\[_gcWebTranslationKeys\.translateIconDisplay\]:normalized\.entry\.pageIcon\?"always":"never"/)
  assert.match(optionsSource, /\[_gcWebTranslationKeys\.translateDisabledSideBySide\]:normalized\.displayMode==="replace"/)
  assert.match(optionsSource, /\[_gcWebTranslationKeys\.translationStyle\]:normalized\.style/)
  assert.match(optionsSource, /\[_gcWebTranslationKeys\.settings\]:normalized/)
})

test('web translation P2 UI keeps the new YoutuLong wording and hides old service clutter', () => {
  const optionsSource = readProjectFile('options.js')

  assert.doesNotMatch(optionsSource, /option_web_translation_service_glarity/)
  assert.doesNotMatch(optionsSource, /option_web_translation_service_deepl/i)
  assert.doesNotMatch(optionsSource, /option_web_translation_service_chatgpt/i)
})

test('web translation copy reflects the enabled manual-entry phase, not the old P1 placeholder', () => {
  for (const locale of ['zh_CN', 'zh_TW', 'en', 'en_US', 'en_GB']) {
    const messages = readMessages(locale)
    const webTranslationCopy = [
      messages.option_web_translation_desc && messages.option_web_translation_desc.message,
      messages.option_web_translation_service_desc && messages.option_web_translation_service_desc.message,
      messages.option_web_translation_entry_desc && messages.option_web_translation_entry_desc.message,
      messages.option_web_translation_saved && messages.option_web_translation_saved.message,
    ].join('\n')

    assert.doesNotMatch(webTranslationCopy, /P1|暂不启用|暫不啟用|does not enable/)
    assert.match(webTranslationCopy, /右键菜单|右鍵選單|context menu/i)
    assert.match(webTranslationCopy, /页面图标|頁面圖示|page icon/i)
  }
})

test('web translation options panel has isolated light and dark styles', () => {
  const styleSource = readProjectFile('options.css')

  assert.match(styleSource, /\.glarity--web-translation-panel/)
  assert.match(styleSource, /\.glarity--web-translation-grid/)
  assert.match(styleSource, /\.glarity--web-translation-field/)
  assert.match(styleSource, /\.glarity--dark \.glarity--web-translation-field\{background:#141414;border-color:#2a2a2a\}/)
  assert.match(styleSource, /\.glarity--dark \.glarity--web-translation-control\{background:#1b1b1b;border-color:#3a3a3a;color:#f5f7fa\}/)
})
