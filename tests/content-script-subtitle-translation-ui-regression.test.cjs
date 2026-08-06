const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.join(__dirname, '..')
const contentSource = fs.readFileSync(path.join(repoRoot, 'content-script.js'), 'utf8')
const styleSource = fs.readFileSync(path.join(repoRoot, 'content-script.css'), 'utf8')

test('transcript translation runtime binds the Sub button to bilingual rendering', () => {
  assert.match(contentSource, /__glarityTranscriptTranslationRuntimeBound/)
  assert.match(contentSource, /GLARITY_SUBTITLE_TRANSLATE/)
  assert.match(contentSource, /glaritySubtitleTranslationMode/)
  assert.match(contentSource, /glaritySubtitleTranslationFreeProvider/)
  assert.match(contentSource, /glaritySubtitleTranslationCustomProvider/)
  assert.match(contentSource, /glaritySubtitleTranslationLlmProvider/)
  assert.match(contentSource, /glaritySubtitleTranslationGoogleApiKey/)
  assert.match(contentSource, /glaritySubtitleTranslationTargetLang/)
  assert.match(contentSource, /glaritySubtitleTranslationCacheEnabled/)
  assert.match(contentSource, /glaritySubtitleTranslationCache/)
  assert.match(contentSource, /glarityTranscriptRenderBilingual/)
  assert.match(contentSource, /data-glarity-transcript-translation-id/)
  assert.match(contentSource, /glarity--transcript-translation-line/)
  assert.match(contentSource, /glarity--transcript-translation-status/)
})

test('transcript translation runtime keeps a quiet status strip when translation is off', () => {
  assert.match(contentSource, /ensureTranslationStatusPlaceholder/)
  assert.match(contentSource, /glarity--transcript-translation-status--placeholder/)
  assert.match(contentSource, /showStatus\(tab, ""/)
  assert.match(
    contentSource,
    /if \(!i\) \{[\s\S]*?clearTranslationNodes\(tab\);[\s\S]*?showStatus\(tab, ""\);[\s\S]*?return;/,
  )
})

test('transcript translation runtime sends three-mode provider settings instead of blocking free mode on Google key', () => {
  assert.match(contentSource, /subtitleTranslation:v2:/)
  assert.match(contentSource, /let options = \{ mode: "free", provider: "google", freeProvider: "google"/)
  assert.match(contentSource, /mode:\s*options\.mode/)
  assert.match(contentSource, /freeProvider:\s*options\.freeProvider/)
  assert.match(contentSource, /customProvider:\s*options\.customProvider/)
  assert.match(contentSource, /llmProvider:\s*options\.llmProvider/)
  assert.match(contentSource, /azureApiKey:\s*options\.azureApiKey/)
  assert.match(contentSource, /resolveActiveProvider/)
  assert.match(contentSource, /modeKey/)
  assert.match(contentSource, /freeProviderKey/)
  assert.doesNotMatch(contentSource, /请先在设置页“字幕翻译”填写 Google API Key。/)
})

test('transcript translation runtime surfaces runtime messaging errors before empty response fallback', () => {
  assert.match(contentSource, /chrome\.runtime\.lastError/)
  assert.match(contentSource, /runtime_last_error/)
  assert.match(contentSource, /chrome\.runtime\.lastError\.message/)
})

test('transcript translation runtime shows developer diagnostics for actual free provider route', () => {
  assert.match(contentSource, /formatSubtitleTranslationDiagnostics/)
  assert.match(contentSource, /actualRoute/)
  assert.match(contentSource, /fallbackFrom/)
  assert.match(contentSource, /attempts/)
  assert.match(contentSource, /翻译来源：/)
  assert.match(contentSource, /由 .* 失败后兜底/)
  assert.match(contentSource, /失败路线：/)
  assert.match(contentSource, /googleFreeBrowser/)
  assert.match(contentSource, /googleFreeGtx/)
  assert.match(contentSource, /microsoftFree/)
  assert.doesNotMatch(contentSource, /Google browser/)
})

test('transcript translation runtime skips request when source and target languages are the same', () => {
  assert.match(contentSource, /normalizeSubtitleTranslationLanguage/)
  assert.match(contentSource, /detectTranscriptLanguageFromRows/)
  assert.match(contentSource, /shouldSkipSubtitleTranslation/)
  assert.match(contentSource, /value\.startsWith\("zh-"\)/)
  assert.match(contentSource, /已是目标语言/)
  assert.doesNotMatch(contentSource, /无需翻译：字幕/)
  assert.match(contentSource, /lastRenderedCacheKey === "skip:" \+ key/)
  assert.match(contentSource, /lastRenderedCacheKey = "skip:" \+ key/)
  assert.match(
    contentSource,
    /if \(shouldSkipSubtitleTranslation\(rows\)\) \{[\s\S]*?showStatus\(tab, "已是目标语言"\);[\s\S]*?return;[\s\S]*?const response = await requestTranslation\(rows\)/,
  )
})

test('transcript translation runtime keeps copy text aligned with visible bilingual subtitles', () => {
  assert.match(contentSource, /glarityTranscriptTranslationCopyBridge/)
  assert.match(contentSource, /Transcript:/)
  assert.doesNotMatch(contentSource, /glarityTranscriptTranslationCopyBridge[\s\S]*Generate with Glarity\./)
  assert.match(contentSource, /navigator\.clipboard\.writeText/)
})

test('transcript translation styles are scoped to the transcript tab only', () => {
  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.glarity--transcript-translation-line/)
  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.glarity--transcript-translation-status/)
  assert.match(styleSource, /\.glarity--tabs-gpt--summary/)
  assert.match(styleSource, /\.glarity--tabs-gpt--qa/)
})

test('transcript translation source status uses reduced-attention text color', () => {
  const statusColorRule = /\.glarity--tabs-gpt--transcript \.glarity--transcript-translation-status\{[^}]*color:#808080/
  assert.match(styleSource, statusColorRule)
  assert.match(contentSource, statusColorRule)
})

test('transcript translation source status uses reduced-attention background color', () => {
  const statusBackgroundRule = /\.glarity--tabs-gpt--transcript \.glarity--transcript-translation-status\{[^}]*background:#F6F7F9/
  assert.match(styleSource, statusBackgroundRule)
  assert.match(contentSource, statusBackgroundRule)
})

test('dark transcript translation source status uses a dim translucent surface', () => {
  const darkStatusRule = /#GlarityStretchableBox\.glarity--theme__dark \.glarity--tabs-gpt--transcript \.glarity--transcript-translation-status\{(?=[^}]*background:rgba\(255,255,255,\.08\))(?=[^}]*color:rgba\(255,255,255,\.62\))/
  assert.match(styleSource, darkStatusRule)
  assert.match(contentSource, darkStatusRule)
})

test('transcript translation source status reserves room for the follow control', () => {
  const statusLayoutRule = /\.glarity--tabs-gpt--transcript \.glarity--transcript-translation-status\{(?=[^}]*box-sizing:border-box)(?=[^}]*margin:6px 0 14px 0)(?=[^}]*padding:8px 112px 8px 10px)/
  assert.match(styleSource, statusLayoutRule)
  assert.match(contentSource, statusLayoutRule)
})

test('transcript translation text uses the configured visible contrast color', () => {
  const highSpecificityRule = /#GlarityStretchableBox \.glarity--tabs-gpt--transcript \.glarity--transcript-translation-line\{[^}]*color:#3D5D8A!important/
  assert.match(styleSource, highSpecificityRule)
  assert.match(contentSource, highSpecificityRule)
})

test('dark transcript translation text uses the brighter blue contrast color', () => {
  const darkTranslationRule = /#GlarityStretchableBox\.glarity--theme__dark \.glarity--tabs-gpt--transcript \.glarity--transcript-translation-line\{[^}]*color:#9AC1FA!important/
  assert.match(styleSource, darkTranslationRule)
  assert.match(contentSource, darkTranslationRule)
})

test('transcript translation text inherits the same font size as the subtitle text', () => {
  const sameSizeRule = /#GlarityStretchableBox \.glarity--tabs-gpt--transcript \.glarity--transcript-translation-line\{[^}]*font-size:1em/
  assert.match(styleSource, sameSizeRule)
  assert.match(contentSource, sameSizeRule)
  assert.doesNotMatch(styleSource, /glarity--transcript-translation-line\{[^}]*font-size:\.92em/)
  assert.doesNotMatch(contentSource, /glarity--transcript-translation-line\{[^}]*font-size:\.92em/)
})

test('transcript page bilingual translation span uses the configured visible contrast color', () => {
  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.transcript--text \.glarity-read-bilingual-content\{[^}]*color:#3D5D8A/)
  assert.match(contentSource, /\.glarity--tabs-gpt--transcript \.transcript--text \.glarity-read-bilingual-content\{[^}]*color:#3D5D8A/)
})

test('transcript translation renders below the original cue instead of as a side column', () => {
  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.glarity--transcript\{[^}]*flex-wrap:wrap/)
  assert.match(styleSource, /--glarity-transcript-time-column/)
  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.glarity--transcript-translation-line\{[^}]*flex:0 0 calc\(100% - var\(--glarity-transcript-time-column,56px\)\)/)
  assert.match(contentSource, /--glarity-transcript-time-column/)
})
