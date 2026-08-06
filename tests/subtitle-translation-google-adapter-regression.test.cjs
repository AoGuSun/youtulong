const assert = require('node:assert/strict')
const { test } = require('node:test')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const repoRoot = path.join(__dirname, '..')

async function importModule(relativePath) {
  return import(pathToFileURL(path.join(repoRoot, relativePath)).href)
}

test('official Google adapter builds the documented v2 translate request', async () => {
  const google = await importModule('src/subtitle/translation/providers/google.ts')

  const request = google.buildGoogleSubtitleTranslateRequest({
    apiKey: 'abc key',
    sourceLang: 'en',
    targetLang: 'zh-CN',
    texts: ['Hello', 'World'],
  })

  assert.equal(request.url, 'https://translation.googleapis.com/language/translate/v2?key=abc%20key')
  assert.equal(request.method, 'POST')
  assert.equal(request.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(request.body), {
    q: ['Hello', 'World'],
    source: 'en',
    target: 'zh-CN',
    format: 'text',
  })
})

test('official Google adapter rejects missing API keys before network use', async () => {
  const google = await importModule('src/subtitle/translation/providers/google.ts')

  assert.throws(
    () => google.buildGoogleSubtitleTranslateRequest({
      apiKey: '',
      sourceLang: 'auto',
      targetLang: 'zh-CN',
      texts: ['Hello'],
    }),
    /missing_google_api_key/,
  )
})

test('Google free adapter builds the browser translateHtml request used by Immersive Translate', async () => {
  const google = await importModule('src/subtitle/translation/providers/google.ts')

  const request = google.buildGoogleFreeBrowserTranslateRequest({
    sourceLang: 'en',
    targetLang: 'zh-CN',
    texts: ['Hello', 'World'],
  })

  assert.equal(request.url, 'https://translate-pa.googleapis.com/v1/translateHtml')
  assert.equal(request.method, 'POST')
  assert.equal(request.headers['content-type'], 'application/json+protobuf')
  assert.equal(request.headers['x-goog-api-key'], google.GOOGLE_FREE_BROWSER_API_KEY)
  assert.deepEqual(JSON.parse(request.body), [[['Hello', 'World'], 'en', 'zh-CN'], 'te_lib'])
})

test('Google free adapter builds the no-key translate_a/t fallback request', async () => {
  const google = await importModule('src/subtitle/translation/providers/google.ts')

  const request = google.buildGoogleFreeGtxTranslateRequest({
    sourceLang: 'auto',
    targetLang: 'zh-CN',
    texts: ['Hello', 'World'],
  })

  assert.equal(
    request.url,
    'https://translate.googleapis.com/translate_a/t?client=gtx&dt=t&sl=auto&tl=zh-CN',
  )
  assert.equal(request.method, 'POST')
  assert.equal(request.headers['content-type'], 'application/x-www-form-urlencoded')
  assert.equal(request.body, 'q=Hello&q=World')
})

test('Google free adapter parses browser and gtx list responses without changing item order', async () => {
  const google = await importModule('src/subtitle/translation/providers/google.ts')

  assert.deepEqual(
    google.parseGoogleFreeTranslateResponse([['你好'], ['世界']], 2),
    ['你好', '世界'],
  )
  assert.deepEqual(
    google.parseGoogleFreeTranslateResponse(['你好', '世界'], 2),
    ['你好', '世界'],
  )
  assert.throws(
    () => google.parseGoogleFreeTranslateResponse([], 2),
    /google_free_empty_response/,
  )
})
