export const MICROSOFT_TRANSLATE_AUTH_ENDPOINT = 'https://edge.microsoft.com/translate/auth'
export const MICROSOFT_TRANSLATE_ENDPOINT = 'https://api-edge.cognitive.microsofttranslator.com/translate'
export const MICROSOFT_TRANSLATE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 Edg/122.0.0.0'

const MICROSOFT_TARGET_LANG_MAP = {
  'zh-CN': 'zh-Hans',
  'zh-Hans': 'zh-Hans',
  'zh-TW': 'zh-Hant',
  'zh-HK': 'zh-Hant',
  'zh-Hant': 'zh-Hant',
}

function normalizeTextList(texts) {
  return Array.isArray(texts) ? texts.map(text => String(text || '')) : []
}

export function mapMicrosoftSubtitleLanguage(lang, fallback = 'zh-Hans') {
  const value = typeof lang === 'string' ? lang.trim() : ''
  if (!value) return fallback
  return MICROSOFT_TARGET_LANG_MAP[value] || value
}

export function buildMicrosoftSubtitleTranslateAuthRequest() {
  return {
    url: MICROSOFT_TRANSLATE_AUTH_ENDPOINT,
    method: 'GET',
    headers: {
      'User-Agent': MICROSOFT_TRANSLATE_USER_AGENT,
      Accept: '*/*',
    },
  }
}

export function buildMicrosoftSubtitleTranslateRequest(input = {}) {
  const token = typeof input.token === 'string' ? input.token.trim() : ''
  if (!token) {
    throw new Error('missing_microsoft_translate_token')
  }

  const targetLang = mapMicrosoftSubtitleLanguage(input.targetLang)
  const params = new URLSearchParams({ 'api-version': '3.0', to: targetLang })
  const sourceLang = typeof input.sourceLang === 'string' ? input.sourceLang.trim() : ''
  if (sourceLang && sourceLang !== 'auto') {
    params.set('from', mapMicrosoftSubtitleLanguage(sourceLang, sourceLang))
  }

  return {
    url: `${MICROSOFT_TRANSLATE_ENDPOINT}?${params.toString()}`,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': MICROSOFT_TRANSLATE_USER_AGENT,
    },
    body: JSON.stringify(normalizeTextList(input.texts).map(text => ({ Text: text }))),
  }
}
