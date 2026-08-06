function normalizeSegmentText(value = '') {
  return String(value).replace(/\s+/g, ' ').trim()
}

export function buildSubtitleSegmentHash(segments = []) {
  const source = segments
    .map((segment, index) => [
      segment.id || index,
      segment.time || segment.start || '',
      normalizeSegmentText(segment.text || ''),
    ].join('|'))
    .join('\n')

  let hash = 2166136261
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return (hash >>> 0).toString(36)
}
