const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const repoRoot = path.join(__dirname, '..')

function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8')
}

test('P5-S soft close forces the web translation context menu off', () => {
  const optionsSource = readProjectFile('options.js')
  const backgroundSource = readProjectFile('background.js')

  assert.match(
    optionsSource,
    /function youtulongPatchWebTranslationLegacyEntryGates\(patch\)/,
    'saving disabled web translation must not leave the legacy context menu enabled',
  )
  assert.match(backgroundSource, /__youtulongWebTranslationSoftDisabled/)
  assert.match(backgroundSource, /function youtulongShouldEnableWebTranslationContextMenu\(settings,legacyValue\)/)
  assert.match(backgroundSource, /if\(globalThis\.__youtulongWebTranslationSoftDisabled\)return!1/)
  assert.match(backgroundSource, /function youtulongSyncWebTranslationContextMenu\(\)/)
  assert.match(backgroundSource, /chrome\.storage\.onChanged\.addListener/)
  assert.match(backgroundSource, /youtulongWebTranslationSettings/)
  assert.match(backgroundSource, /translateContextMenu/)
  assert.match(backgroundSource, /chrome\.contextMenus\.remove\("TRANSLATE-TOGGLE"/)
  assert.match(backgroundSource, /chrome\.contextMenus\.create\(\{id:"TRANSLATE-TOGGLE",title:youtulongGetWebTranslationContextMenuTitle\(\)\}/)
})

test('P5-S keeps the old right-click trigger code dormant for future restart', () => {
  const backgroundSource = readProjectFile('background.js')

  assert.match(
    backgroundSource,
    /menuItemId==="TRANSLATE-TOGGLE"&&\(I!=null&&I\.id\)\)T\.default\.tabs\.sendMessage\(I\.id,"TRANSLATE-TOGGLE"\)/,
    'right-click menu should still send the legacy TRANSLATE-TOGGLE message to the active tab',
  )
})

test('P5-S startup keeps image recognition menu but does not recreate web translation unconditionally', () => {
  const backgroundSource = readProjectFile('background.js')

  assert.doesNotMatch(
    backgroundSource,
    /contextMenus\.removeAll\(\)\.then\(\(\)=>\{T\.default\.contextMenus\.create\(\{id:"TRANSLATE-TOGGLE"/,
    'startup should not recreate TRANSLATE-TOGGLE unconditionally after the gated syncer removes it',
  )
  assert.match(
    backgroundSource,
    /contextMenus\.removeAll\(\)\.then\(\(\)=>\{T\.default\.contextMenus\.create\(\{id:"RecognizeImage"/,
    'startup should keep the unrelated image context menu',
  )
  assert.match(
    backgroundSource,
    /globalThis\.youtulongSyncWebTranslationContextMenu/,
    'startup should delegate web translation menu state back to the gated syncer',
  )
})

test('P5-S leaves legacy provider code in place while disabling user entry points', () => {
  const backgroundSource = readProjectFile('background.js')
  const contentSource = readProjectFile('content-script.js')

  assert.match(backgroundSource, /menuItemId==="TRANSLATE-TOGGLE"&&\(I!=null&&I\.id\)\)T\.default\.tabs\.sendMessage\(I\.id,"TRANSLATE-TOGGLE"\)/)
  assert.match(contentSource, /n1==="TRANSLATE-TOGGLE"[\s\S]{0,220}k\(t1\)/)
  assert.match(contentSource, /type:`\$\{q\.toUpperCase\(\)\}_TRANSLATION`/)
  assert.match(backgroundSource, /l\.type==="GOOGLE_TRANSLATION"/)
  assert.match(backgroundSource, /l\.type==="BING_TRANSLATION"/)
})

test('P5-S content-script fallback is soft-disabled and must not trigger translation', () => {
  const contentSource = readProjectFile('content-script.js')

  assert.match(contentSource, /globalThis\.youtulongRunWebTranslation=rrt/)
  assert.match(contentSource, /__youtulongWebTranslationSoftDisabled/)
  assert.match(contentSource, /__youtulongWebTranslationRuntimeFallback/)
  assert.match(contentSource, /message!=="TRANSLATE-TOGGLE"/)
  assert.match(contentSource, /__youtulongWebTranslationComponentListenerReady/)
  assert.match(contentSource, /if\(globalThis\.__youtulongWebTranslationSoftDisabled\)return/)
})

test('P5-S page icon is hidden globally while soft-disabled', () => {
  const optionsSource = readProjectFile('options.js')
  const contentSource = readProjectFile('content-script.js')

  assert.match(
    optionsSource,
    /function youtulongPatchWebTranslationLegacyEntryGates\(patch\)/,
    'saving disabled web translation must not leave the legacy page icon enabled',
  )
  assert.match(contentSource, /function youtulongSuppressWebTranslationIconSoftDisabled\(\)/)
  assert.match(contentSource, /translateIconDisplay:"never"/)
  assert.match(contentSource, /\(Z==null\?void 0:Z\.translateIconDisplay\)==="never"&&R\(!1\)/)
  assert.match(contentSource, /function youtulongSuppressWebTranslationIconOnYoutube\(\)/)
  assert.match(contentSource, /youtube\\\.com/)
  assert.match(contentSource, /getElementById\("GlarityStretchableBox"\)/)
  assert.match(contentSource, /querySelectorAll\("\.glarity--translate"\)/)
  assert.match(contentSource, /data-youtulong-web-translation-soft-disabled/)
})
