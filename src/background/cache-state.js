export function resolveSummaryCacheProbeProvider(storageResult = {}) {
  return (
    (storageResult &&
      storageResult.configs &&
      storageResult.configs.provider) ||
    'glarity'
  )
}

export async function resolveSummaryCacheProbeState({
  url = '',
  storageResult = {},
  cache,
  summaryType = 'youtube_summary',
} = {}) {
  if (!url || !cache) return null

  const provider = resolveSummaryCacheProbeProvider(storageResult)

  try {
    const entry = await cache.getCache(url, provider, summaryType)
    if (entry && entry.summary) {
      return { status: 'green', entry }
    }
  } catch {}

  try {
    const other = await cache.getCacheAnyModel(url, provider, summaryType)
    return other ? { status: 'circle', entry: other } : null
  } catch {
    return null
  }
}

export default {
  resolveSummaryCacheProbeProvider,
  resolveSummaryCacheProbeState,
}
