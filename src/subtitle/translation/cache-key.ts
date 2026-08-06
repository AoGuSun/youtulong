import { buildSubtitleSegmentHash } from './segment-hash.ts'

export const SUBTITLE_TRANSLATION_CACHE_VERSION = 'v2'

function safePart(value = '') {
  return String(value || 'auto').replace(/[:\s]+/g, '_')
}

export function buildSubtitleTranslationCacheKey(input = {}) {
  const version = input.version || SUBTITLE_TRANSLATION_CACHE_VERSION
  const segmentHash = input.segmentHash || buildSubtitleSegmentHash(input.segments || [])

  return [
    'subtitleTranslation',
    safePart(version),
    safePart(input.mode || 'customApi'),
    safePart(input.provider || 'google'),
    ...(input.model ? [safePart(input.model)] : []),
    safePart(input.videoId || 'unknown'),
    safePart(input.sourceLang || 'auto'),
    safePart(input.targetLang || 'zh-CN'),
    safePart(segmentHash || 'empty'),
  ].join(':')
}
