const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.join(__dirname, '..')
const optionsSource = fs.readFileSync(path.join(repoRoot, 'options.js'), 'utf8')
const styleSource = fs.readFileSync(path.join(repoRoot, 'options.css'), 'utf8')

test('options page exposes subtitle translation settings without touching API provider fallback UI', () => {
  assert.match(optionsSource, /__glaritySubtitleTranslationOptionsBound/)
  assert.match(optionsSource, /glaritySubtitleTranslationPanel/)
  assert.match(optionsSource, /字幕翻译/)
  assert.match(optionsSource, /glarityTranscriptTranslateEnabled/)
  assert.match(optionsSource, /glaritySubtitleTranslationMode/)
  assert.match(optionsSource, /glaritySubtitleTranslationFreeProvider/)
  assert.match(optionsSource, /glaritySubtitleTranslationCustomProvider/)
  assert.match(optionsSource, /glaritySubtitleTranslationLlmProvider/)
  assert.match(optionsSource, /glaritySubtitleTranslationLlmModel/)
  assert.match(optionsSource, /glaritySubtitleTranslationProvider/)
  assert.match(optionsSource, /glaritySubtitleTranslationTargetLang/)
  assert.match(optionsSource, /glaritySubtitleTranslationGoogleApiKey/)
  assert.match(optionsSource, /glaritySubtitleTranslationAzureApiKey/)
  assert.match(optionsSource, /glaritySubtitleTranslationCacheEnabled/)
  assert.match(optionsSource, /glaritySubtitleTranslationCache/)
  assert.match(optionsSource, /免费翻译/)
  assert.match(optionsSource, /自定义翻译 API/)
  assert.match(optionsSource, /复用已有大模型/)
  assert.match(optionsSource, /Microsoft/)
  assert.match(optionsSource, /Google Cloud/)
  assert.match(optionsSource, /Azure/)
  assert.match(optionsSource, /zh-CN/)
  assert.match(optionsSource, /subtitleTranslation/)
  assert.match(
    optionsSource,
    /支持免费翻译、自定义翻译 API 和复用已有大模型/,
    'R2 subtitle translation settings should render the three-mode description even if legacy fallback strings remain in the minified bundle',
  )
})

test('options subtitle translation page supports three modes without requiring Google key in free mode', () => {
  assert.match(
    optionsSource,
    /_gcSubtitleTranslationR2OptionsBound/,
    'expected R2 override to render the subtitle translation page as a three-mode settings surface',
  )
  assert.match(
    optionsSource,
    /freeProviderPanel/,
    'free mode should have its own provider panel',
  )
  assert.match(
    optionsSource,
    /customApiPanel/,
    'custom API mode should have its own credentials panel',
  )
  assert.match(
    optionsSource,
    /existingLlmPanel/,
    'existing LLM mode should have its own explanation panel',
  )
  assert.match(
    optionsSource,
    /mode==="free"/,
    'free mode should be represented as a first-class setting',
  )
  assert.match(
    optionsSource,
    /mode==="customApi"/,
    'custom API mode should be represented as a first-class setting',
  )
  assert.match(
    optionsSource,
    /mode==="existingLlm"/,
    'existing LLM mode should be represented as a first-class setting',
  )
  assert.doesNotMatch(
    optionsSource,
    /请先在设置页“字幕翻译”填写 Google API Key/,
    'options UI should not present Google API Key as the default free-mode requirement',
  )
})

test('options subtitle translation legacy Google-only runtime cannot overwrite the R2 three-mode panel', () => {
  assert.match(
    optionsSource,
    /__glaritySubtitleTranslationLegacyOptionsDisabled/,
    'legacy Google-only subtitle translation runtime should be explicitly disabled so it cannot race and overwrite the R2 panel',
  )
})

test('options subtitle translation existing LLM patch does not replace the translation mode select', () => {
  assert.doesNotMatch(
    optionsSource,
    /\/大模型来源\|复用已有大模型\//,
    'P6 existing LLM patch must target the 大模型来源 label only; matching the 复用已有大模型 option text replaces the 翻译模式 select',
  )
  assert.match(
    optionsSource,
    /querySelector\("\.glarity--subtitle-translation-label"\)/,
    'existing LLM select lookup should inspect the field label instead of the select option text',
  )
})

test('options subtitle translation existing LLM source keeps the in-progress provider choice', () => {
  assert.match(
    optionsSource,
    /dataset\.pendingProvider/,
    'existing LLM source select should remember the user-selected provider before the save button is clicked',
  )
  assert.match(
    optionsSource,
    /select\.dataset\.pendingProvider\s*\|\|\s*savedProvider/,
    'observer-driven repatches should prefer the in-progress provider over the old saved provider',
  )
  assert.match(
    optionsSource,
    /event\.target\.dataset\.pendingProvider\s*=\s*event\.target\.value/,
    'the change handler should record the selected provider immediately',
  )
})

test('options subtitle translation existing LLM source does not rebuild unchanged options repeatedly', () => {
  assert.match(
    optionsSource,
    /dataset\.optionSignature/,
    'existing LLM source select should track an option signature to avoid self-triggered MutationObserver rebuild loops',
  )
  assert.match(
    optionsSource,
    /select\.dataset\.optionSignature\s*!==\s*signature/,
    'existing LLM source options should only be rebuilt when the available provider list changes',
  )
})

test('options subtitle translation free mode exposes Google free as an experimental Immersive-style provider', () => {
  assert.match(
    optionsSource,
    /\["google","Google 免费翻译"\]/,
    'free mode should expose Google free after the Immersive-style adapter is wired',
  )
  assert.match(
    optionsSource,
    /Google 免费翻译会优先走浏览器 translateHtml 路线/,
    'free mode should explain the Google free route and fallback behavior',
  )
})

test('options subtitle translation panel stays inside the right-side tabs content holder', () => {
  assert.match(
    optionsSource,
    /contentHolder\.appendChild\(panel\)/,
    'expected custom subtitle translation panel to mount inside the existing right-side tabs content holder',
  )
  assert.doesNotMatch(
    optionsSource,
    /card\.appendChild\(panel\)/,
    'custom subtitle translation panel must not mount to the outer card wrapper because that breaks the left-nav/right-content layout',
  )
  assert.doesNotMatch(
    optionsSource,
    /contentHolder\.style\.display=active\?"none":""/,
    'activating the custom panel must not hide the entire right-side content holder',
  )
  assert.match(
    optionsSource,
    /_gcSetSubtitleTranslationContentChildren/,
    'expected helper to hide only original content children while keeping the right-side content holder visible',
  )
})

test('options subtitle translation tab keeps the left navigation active state exclusive', () => {
  assert.match(
    optionsSource,
    /_gcSetSubtitleTranslationTabSiblings/,
    'expected helper to clear active state from existing Ant tabs when the custom subtitle translation tab is active',
  )
  assert.match(
    optionsSource,
    /_gcActivateSubtitleTranslationTab\(tab,panel,contentHolder,navList,!0\)/,
    'custom subtitle translation tab activation must receive navList so it can clear sibling active tabs',
  )
  assert.match(
    optionsSource,
    /querySelectorAll\("\.glarity---tabs-tab"\)/,
    'expected activation code to inspect all left navigation tab nodes',
  )
})

test('options subtitle translation tab restores built-in tab content through delegated nav clicks', () => {
  assert.match(
    optionsSource,
    /navList\.addEventListener\("click",function\(event\)/,
    'custom subtitle translation tab should use delegated nav click handling so rebuilt Ant tab nodes still restore the built-in content pane',
  )
  assert.match(
    optionsSource,
    /event\.target\.closest\("\[data-glarity-subtitle-translation-tab\]"\)/,
    'delegated nav handling should ignore clicks inside the custom subtitle translation tab itself',
  )
  assert.match(
    optionsSource,
    /_gcR2ActivateSubtitleTranslationTab\(tab,panel,contentHolder,navList,!1\)/,
    'clicking any built-in tab should deactivate the custom panel and restore the Ant tabs content children',
  )
})

test('options subtitle translation styles are isolated from existing tabs', () => {
  assert.match(styleSource, /\.glarity--subtitle-translation-panel/)
  assert.match(
    styleSource,
    /\.glarity--subtitle-translation-panel\{display:none;padding:4px 24px 18px;box-sizing:border-box\}/,
    'subtitle translation panel should keep right-content spacing instead of sticking to the left divider',
  )
  assert.match(styleSource, /\.glarity--subtitle-translation-grid/)
  assert.match(styleSource, /\.glarity--subtitle-translation-field/)
})

test('options subtitle translation existing LLM mode lists configured compatible providers', () => {
  assert.match(
    optionsSource,
    /_gcR2BuildAvailableExistingLlmProviders/,
    'expected P6 helper to build available existing LLM providers from saved provider configs',
  )
  assert.match(
    optionsSource,
    /providerConfigs[\s\S]*configs/,
    'existing LLM provider options should read Options-side providerConfigs and background-side configs shape',
  )
  assert.match(
    optionsSource,
    /选择已填写 API Key 的大模型/,
    'existing LLM UI should explain that only configured providers are selectable',
  )
  assert.match(
    optionsSource,
    /暂无可复用的大模型/,
    'existing LLM UI should have an empty state when no compatible provider has an API key',
  )
})
