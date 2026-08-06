(function (root, factory) {
  const api = factory()
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api
  }
  if (root) {
    root.GlaritySubtitleCore = api
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict'

  function normalizeLanguageCode(languageCode) {
    return String(languageCode || '').trim().toLowerCase()
  }

  function getPrimaryLanguage(languageCode) {
    const normalized = normalizeLanguageCode(languageCode)
    return normalized.split('-')[0] || ''
  }

  function isAsrTrack(track) {
    return !!(track && track.kind === 'asr')
  }

  function isTranslatedTrack(track) {
    if (!track) return false
    if (track.isTranslated) return true
    const baseUrl = String(track.baseUrl || '')
    const vssId = String(track.vssId || '')
    return /[?&]tlang=/.test(baseUrl) || /\.tlang-/.test(vssId)
  }

  function getTrackPriority(track, preferredLanguage) {
    const lang = normalizeLanguageCode(track && track.languageCode)
    const preferred = normalizeLanguageCode(preferredLanguage)
    const langPrimary = getPrimaryLanguage(lang)
    const preferredPrimary = getPrimaryLanguage(preferred)
    const translated = isTranslatedTrack(track)
    const asr = isAsrTrack(track)
    const exact = !!preferred && lang === preferred
    const primary = !!preferredPrimary && langPrimary === preferredPrimary

    if (!translated && !asr && exact) return 10
    if (!translated && !asr && primary) return 20
    if (!translated && !asr) return 30
    if (!translated && asr && exact) return 40
    if (!translated && asr && primary) return 50
    if (!translated && asr) return 60
    if (translated && exact) return 70
    if (translated && primary) return 80
    return 90
  }

  function pickTrack(tracks, preferredLanguage) {
    if (!Array.isArray(tracks) || !tracks.length) return null
    const candidates = tracks
      .map((track, index) => ({ track, index, priority: getTrackPriority(track, preferredLanguage) }))
      .filter(({ track }) => track && track.baseUrl)
      .sort((a, b) => a.priority - b.priority || a.index - b.index)
    return candidates.length ? candidates[0].track : null
  }

  function updateSearchParam(baseUrl, key, value) {
    try {
      const url = new URL(baseUrl)
      if (value == null) url.searchParams.delete(key)
      else url.searchParams.set(key, value)
      return url.toString()
    } catch (_) {
      const [path, query = ''] = String(baseUrl || '').split('?')
      const params = new URLSearchParams(query)
      if (value == null) params.delete(key)
      else params.set(key, value)
      const next = params.toString()
      return next ? `${path}?${next}` : path
    }
  }

  function buildTimedtextRequestVariants(baseUrl) {
    const seen = new Set()
    return [
      { format: 'json3', url: updateSearchParam(baseUrl, 'fmt', 'json3') },
      { format: 'srv3', url: updateSearchParam(baseUrl, 'fmt', 'srv3') },
      { format: 'xml', url: updateSearchParam(baseUrl, 'fmt', null) },
    ].filter((item) => {
      if (!item.url || seen.has(item.url)) return false
      seen.add(item.url)
      return true
    })
  }

  function findJsonStart(source, startIndex) {
    for (let i = startIndex; i < source.length; i += 1) {
      if (source[i] === '{') return i
    }
    return -1
  }

  function extractJsonObjectFrom(source, startIndex) {
    if (!source) return null
    const openIndex = findJsonStart(source, startIndex)
    if (openIndex < 0) return null

    let depth = 0
    let inString = false
    let escaping = false

    for (let i = openIndex; i < source.length; i += 1) {
      const char = source[i]
      if (inString) {
        if (escaping) escaping = false
        else if (char === '\\') escaping = true
        else if (char === '"') inString = false
        continue
      }
      if (char === '"') {
        inString = true
        continue
      }
      if (char === '{') {
        depth += 1
        continue
      }
      if (char === '}') {
        depth -= 1
        if (depth === 0) return source.slice(openIndex, i + 1)
      }
    }
    return null
  }

  function extractYtInitialPlayerResponse(source) {
    if (!source || typeof source !== 'string') return null
    const patterns = [
      /var\s+ytInitialPlayerResponse\s*=\s*/g,
      /ytInitialPlayerResponse\s*=\s*/g,
      /window\[['"]ytInitialPlayerResponse['"]\]\s*=\s*/g,
    ]
    for (const pattern of patterns) {
      pattern.lastIndex = 0
      const match = pattern.exec(source)
      if (!match) continue
      const json = extractJsonObjectFrom(source, match.index + match[0].length)
      if (!json) continue
      try {
        return JSON.parse(json)
      } catch (_) {}
    }
    return null
  }

  function extractInnertubeApiKey(source) {
    if (!source || typeof source !== 'string') return ''
    const patterns = [
      /"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/,
      /INNERTUBE_API_KEY['"]?\s*[:=]\s*['"]([^'"]+)['"]/,
      /"innertubeApiKey"\s*:\s*"([^"]+)"/i,
      /innertubeApiKey['"]?\s*[:=]\s*['"]([^'"]+)['"]/i,
    ]
    for (const pattern of patterns) {
      const match = source.match(pattern)
      if (match && match[1]) return match[1]
    }
    return ''
  }

  function getCaptionTracksFromPlayerResponse(playerResponse) {
    const tracks = playerResponse
      && playerResponse.captions
      && playerResponse.captions.playerCaptionsTracklistRenderer
      && playerResponse.captions.playerCaptionsTracklistRenderer.captionTracks
    return Array.isArray(tracks) ? tracks : []
  }

  function describeTrack(track) {
    return {
      languageCode: normalizeLanguageCode(track && track.languageCode),
      kind: isTranslatedTrack(track) ? 'translated' : (isAsrTrack(track) ? 'asr' : 'manual'),
      isAsr: isAsrTrack(track),
      isTranslated: isTranslatedTrack(track),
    }
  }

  return {
    normalizeLanguageCode,
    getPrimaryLanguage,
    isAsrTrack,
    isTranslatedTrack,
    getTrackPriority,
    pickTrack,
    buildTimedtextRequestVariants,
    extractJsonObjectFrom,
    extractYtInitialPlayerResponse,
    extractInnertubeApiKey,
    getCaptionTracksFromPlayerResponse,
    describeTrack,
  }
})
