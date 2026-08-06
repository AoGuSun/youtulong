const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const repoRoot = path.join(__dirname, '..')
const optionsSource = fs.readFileSync(path.join(repoRoot, 'options.js'), 'utf8')
const contentSource = fs.readFileSync(path.join(repoRoot, 'content-script.js'), 'utf8')

test('options subtitle translation R2 defaults new installs to enabled Google free translation', () => {
  assert.match(
    optionsSource,
    /_gcSubtitleTranslationR2Defaults=\{enabled:!0,mode:"free",freeProvider:"google"/,
    'Options subtitle translation panel should show enabled Google free translation on a fresh install',
  )
  assert.match(
    optionsSource,
    /enabled:typeof raw\[_gcSubtitleTranslationR2Keys\.enabled\]=="boolean"\?raw\[_gcSubtitleTranslationR2Keys\.enabled\]:grouped\.enabled===!1\?!1:_gcSubtitleTranslationR2Defaults\.enabled/,
    'Options subtitle translation normalization should respect an explicit saved off switch',
  )
})

test('content script subtitle translation runtime defaults new installs to enabled Google free translation', () => {
  assert.match(
    contentSource,
    /let options = \{ mode: "free", provider: "google", freeProvider: "google"[^}]*enabled: true/,
    'Sub tab runtime should request translation by default on a fresh install',
  )
  assert.match(
    contentSource,
    /typeof value\[e\] === "boolean" \? value\[e\] : grouped\.enabled === false \? false : true/,
    'Sub tab runtime should preserve a saved disabled value',
  )
})

test('options youtube prompt tab guards provider config access on a fresh install', () => {
  assert.doesNotMatch(
    optionsSource,
    /H\.provider==="chatgpt"/,
    'The prompt tab should not crash when providerConfigs is still missing during first initialization',
  )
  assert.match(
    optionsSource,
    /\(H==null\?void 0:H\.provider\)==="chatgpt"/,
    'The prompt tab should render with default prompt content even before providerConfigs hydrates',
  )
})

test('options youtube prompt keeps custom1 editable instead of hardcoding it to the built-in default prompt', () => {
  assert.doesNotMatch(
    optionsSource,
    /custom1Prompt:Cn1,defaultPrompt:Dn/,
    'Options should not pass the collision-prone custom1 fallback into fresh prompt initialization',
  )
  assert.match(
    optionsSource,
    /custom1Prompt:"",defaultPrompt:Dn/,
    'Options should keep custom1 empty on fresh initialization while the readonly default slot owns the built-in prompt',
  )
  assert.doesNotMatch(
    optionsSource,
    /==="custom1"\?Dn/,
    'The first custom slot should not be forced back to the built-in default prompt while editing, copying, or saving',
  )
  assert.doesNotMatch(
    optionsSource,
    /typeof t==="string"&&t\.trim\(\)\?t:Dn/,
    'Options prompt normalization should not backfill custom1 from the built-in default prompt',
  )
})

test('options youtube prompt shows readonly default slot before five custom slots', () => {
  assert.match(
    optionsSource,
    /\$=\["default","custom1","custom2","custom3","custom4","custom5"\]/,
    'The prompt manager should render the readonly default slot before the five custom slots',
  )
  assert.match(
    optionsSource,
    /\[ee,te\]=\(0,\$t\.useState\)\("default"\),\[le,ae\]=\(0,\$t\.useState\)\("default"\)/,
    'Fresh Options state should select the readonly default prompt slot first',
  )
  assert.match(
    optionsSource,
    /youtubePromptActiveSlot:"default",youtubePromptEditingSlot:"default"/,
    'The Options default config should also start from the readonly default prompt slot',
  )
  assert.match(
    optionsSource,
    /QA1\(d1\.youtubePromptActiveSlot\)\?d1\.youtubePromptActiveSlot:"default"/,
    'Invalid or missing stored prompt slot should fall back to default instead of custom1',
  )
})
