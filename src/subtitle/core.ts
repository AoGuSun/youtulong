export type SubtitleTrack = {
  baseUrl?: string
  isTranslated?: boolean
  kind?: string
  languageCode?: string
  vssId?: string
}

export type TimedtextVariant = {
  format: 'json3' | 'srv3' | 'xml'
  url: string
}

export function normalizeLanguageCode(languageCode?: string | null): string {
  return String(languageCode || '').trim().toLowerCase()
}

export function getPrimaryLanguage(languageCode?: string | null): string {
  const normalized = normalizeLanguageCode(languageCode)
  return normalized.split('-')[0] || ''
}

export function isAsrTrack(track?: SubtitleTrack | null): boolean {
  return !!(track && track.kind === 'asr')
}

export function isTranslatedTrack(track?: SubtitleTrack | null): boolean {
  if (!track) return false
  if (track.isTranslated) return true
  const baseUrl = String(track.baseUrl || '')
  const vssId = String(track.vssId || '')
  return /[?&]tlang=/.test(baseUrl) || /\.tlang-/.test(vssId)
}

export function getTrackPriority(track: SubtitleTrack | null | undefined, preferredLanguage?: string | null): number {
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

export function pickTrack(tracks: SubtitleTrack[] | null | undefined, preferredLanguage?: string | null): SubtitleTrack | null {
  if (!Array.isArray(tracks) || !tracks.length) return null

  const candidates = tracks
    .map((track, index) => ({
      track,
      index,
      priority: getTrackPriority(track, preferredLanguage),
    }))
    .filter(({ track }) => track && track.baseUrl)
    .sort((a, b) => a.priority - b.priority || a.index - b.index)

  return candidates.length ? candidates[0].track : null
}

export function updateSearchParam(baseUrl: string, key: string, value: string | null): string {
  try {
    const url = new URL(baseUrl)
    if (value == null) url.searchParams.delete(key)
    else url.searchParams.set(key, value)
    return url.toString()
  } catch {
    const [path, query = ''] = String(baseUrl || '').split('?')
    const params = new URLSearchParams(query)
    if (value == null) params.delete(key)
    else params.set(key, value)
    const next = params.toString()
    return next ? `${path}?${next}` : path
  }
}

export function buildTimedtextRequestVariants(baseUrl: string): TimedtextVariant[] {
  const seen = new Set<string>()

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

export function findJsonStart(source: string, startIndex: number): number {
  for (let index = startIndex; index < source.length; index += 1) {
    if (source[index] === '{') return index
  }
  return -1
}

export function extractJsonObjectFrom(source: string | null | undefined, startIndex: number): string | null {
  if (!source) return null
  const openIndex = findJsonStart(source, startIndex)
  if (openIndex < 0) return null

  let depth = 0
  let inString = false
  let escaping = false

  for (let index = openIndex; index < source.length; index += 1) {
    const character = source[index]
    if (inString) {
      if (escaping) escaping = false
      else if (character === '\\') escaping = true
      else if (character === '"') inString = false
      continue
    }
    if (character === '"') {
      inString = true
      continue
    }
    if (character === '{') {
      depth += 1
      continue
    }
    if (character === '}') {
      depth -= 1
      if (depth === 0) return source.slice(openIndex, index + 1)
    }
  }

  return null
}

export function extractYtInitialPlayerResponse(source: string | null | undefined): Record<string, unknown> | null {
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
    } catch {}
  }

  return null
}

export function extractInnertubeApiKey(source: string | null | undefined): string {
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

export function getCaptionTracksFromPlayerResponse(playerResponse: any): SubtitleTrack[] {
  const tracks = playerResponse
    && playerResponse.captions
    && playerResponse.captions.playerCaptionsTracklistRenderer
    && playerResponse.captions.playerCaptionsTracklistRenderer.captionTracks

  return Array.isArray(tracks) ? tracks : []
}

export function describeTrack(track?: SubtitleTrack | null) {
  return {
    languageCode: normalizeLanguageCode(track && track.languageCode),
    kind: isTranslatedTrack(track) ? 'translated' : (isAsrTrack(track) ? 'asr' : 'manual'),
    isAsr: isAsrTrack(track),
    isTranslated: isTranslatedTrack(track),
  }
}
