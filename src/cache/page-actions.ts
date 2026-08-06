export {
  getPromptProfile,
  getPromptText,
  resolvePromptAwareCacheEntry,
  resolveYouTubePromptContext,
} from './youtube-prompt-state.ts'

export function shouldPersistDomSummary({
  url,
  cache,
}: {
  url: string
  cache: { extractYouTubeId?: (url: string) => string | null }
}): boolean {
  const videoId = cache.extractYouTubeId ? cache.extractYouTubeId(url) : ''
  return !videoId
}
