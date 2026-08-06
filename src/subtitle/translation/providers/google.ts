const GOOGLE_TRANSLATE_ENDPOINT = 'https://translation.googleapis.com/language/translate/v2'
export const GOOGLE_FREE_BROWSER_ENDPOINT = 'https://translate-pa.googleapis.com/v1/translateHtml'
export const GOOGLE_FREE_GTX_ENDPOINT = 'https://translate.googleapis.com/translate_a/t'
export const GOOGLE_FREE_BROWSER_API_KEY = 'AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520'

function normalizeTexts(texts) {
  return Array.isArray(texts) ? texts.map(text => String(text || '')) : []
}

function readLang(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

export function buildGoogleSubtitleTranslateRequest(input = {}) {
  const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : ''
  if (!apiKey) {
    throw new Error('missing_google_api_key')
  }

  const body = {
    q: Array.isArray(input.texts) ? input.texts : [],
    target: input.targetLang || 'zh-CN',
    format: 'text',
  }

  if (input.sourceLang && input.sourceLang !== 'auto') {
    body.source = input.sourceLang
  }

  return {
    url: `${GOOGLE_TRANSLATE_ENDPOINT}?key=${encodeURIComponent(apiKey)}`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }
}

export function buildGoogleFreeBrowserTranslateRequest(input = {}) {
  const texts = normalizeTexts(input.texts)
  const sourceLang = readLang(input.sourceLang, 'auto')
  const targetLang = readLang(input.targetLang, 'zh-CN')
  const apiKey = readLang(input.apiKey, GOOGLE_FREE_BROWSER_API_KEY)

  return {
    url: GOOGLE_FREE_BROWSER_ENDPOINT,
    method: 'POST',
    headers: {
      'content-type': 'application/json+protobuf',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify([[texts, sourceLang, targetLang], 'te_lib']),
  }
}

export function buildGoogleFreeGtxTranslateRequest(input = {}) {
  const texts = normalizeTexts(input.texts)
  const sourceLang = readLang(input.sourceLang, 'auto')
  const targetLang = readLang(input.targetLang, 'zh-CN')
  const query = new URLSearchParams({
    client: 'gtx',
    dt: 't',
    sl: sourceLang,
    tl: targetLang,
  })
  const body = new URLSearchParams()
  texts.forEach(text => body.append('q', text))

  return {
    url: `${GOOGLE_FREE_GTX_ENDPOINT}?${query.toString()}`,
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  }
}

function decodeBasicHtmlEntities(value) {
  return String(value || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#34;/g, '"')
    .replace(/&#38;/g, '&')
    .replace(/&#60;/g, '<')
    .replace(/&#62;/g, '>')
    .replace(/&#160;/g, ' ')
}

export function parseGoogleFreeTranslateResponse(response, expectedCount = 0) {
  let payload = response
  if (Array.isArray(response) && Array.isArray(response[0]) && response.length !== expectedCount) {
    payload = response[0]
  }
  if (!Array.isArray(payload) || payload.length <= 0) {
    throw new Error('google_free_empty_response')
  }

  const translations = payload.map(item => decodeBasicHtmlEntities(Array.isArray(item) ? item[0] : item))
  if (expectedCount > 0 && translations.length < expectedCount) {
    throw new Error('google_free_empty_response')
  }
  return translations
}
