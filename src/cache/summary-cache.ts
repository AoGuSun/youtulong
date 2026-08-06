export const DEFAULT_MAX_SIZE = 200 * 1024 * 1024
export const DEFAULT_MAX_DAYS = 300

export type SummaryCacheConfig = {
  enabled: boolean
  maxSize?: number
  maxDays?: number
  modelPriority?: string[]
}

export type SummaryCacheEntry = {
  key: string
  title: string
  url: string
  platform: string
  summary: string
  provider: string
  video_id: string
  channel_name: string
  language: string
  summary_type: string
  model: string
  prompt_profile: string
  summary_length: number
  transcript_length: number
  prompt_hash: string
  created_at: number
  last_access: number
  size: number
  schema_version: number
  estimated_cost: number
  estimated_tokens: number
}

export type SetCacheInput = {
  url: string
  provider: string
  summary?: string
  title?: string
  promptHash?: string
  estimatedCost?: number
  estimatedTokens?: number
  videoId?: string
  channelName?: string
  language?: string
  summaryType?: string
  model?: string
  promptProfile?: string
  transcriptLength?: number
}

type SummaryCacheDeps = {
  now?: () => number
  getConfig?: () => Promise<SummaryCacheConfig> | SummaryCacheConfig
  removeExpired?: () => Promise<unknown> | unknown
  evict?: (neededBytes: number) => Promise<unknown> | unknown
  updateTotalSize?: (delta: number) => Promise<unknown> | unknown
  getEntry?: (key: string) => Promise<SummaryCacheEntry | null> | SummaryCacheEntry | null
  listEntries?: () => Promise<SummaryCacheEntry[]> | SummaryCacheEntry[]
  putEntry?: (entry: SummaryCacheEntry) => Promise<SummaryCacheEntry | null | void> | SummaryCacheEntry | null | void
  touchEntry?: (key: string, patch: Partial<SummaryCacheEntry>) => Promise<SummaryCacheEntry | null | void> | SummaryCacheEntry | null | void
}

function defaultConfig(): SummaryCacheConfig {
  return {
    enabled: false,
    maxSize: DEFAULT_MAX_SIZE,
    maxDays: DEFAULT_MAX_DAYS,
    modelPriority: [],
  }
}

export function extractYouTubeId(url: string): string | null {
  const patterns = [
    /[?&]v=([^&]+)/,
    /youtu\.be\/([^?&/]+)/,
    /youtube\.com\/shorts\/([^?&/]+)/,
    /youtube\.com\/live\/([^?&/]+)/,
    /youtube\.com\/embed\/([^?&/]+)/,
  ]
  for (const pattern of patterns) {
    const match = String(url || '').match(pattern)
    if (match?.[1]) return match[1]
  }
  return null
}

export function detectPlatform(url: string): string {
  if (/youtube\.com|youtu\.be/.test(url)) return 'youtube'
  if (/bilibili\.com/.test(url)) return 'bilibili'
  if (/twitter\.com|x\.com/.test(url)) return 'twitter'
  if (/tiktok\.com/.test(url)) return 'tiktok'
  if (/weibo\.com/.test(url)) return 'weibo'
  if (/xiaohongshu\.com/.test(url)) return 'xiaohongshu'
  if (/nicovideo\.jp/.test(url)) return 'nicovideo'
  return 'other'
}

export function normalizeSummaryType(summaryType?: string | null): string {
  return summaryType || 'youtube_summary'
}

function normalizeCacheLanguage(language?: string | null): string {
  const value = String(language || '').trim()
  if (value === 'zh-CN') return 'zh-Hans'
  if (value === 'zh-TW' || value === 'zh-HK') return 'zh-Hant'
  return value
}

function isLanguageCompatibleCacheEntry(
  entry: SummaryCacheEntry | null,
  summaryType?: string | null,
  targetLanguage?: string | null,
): boolean {
  const normalizedTargetLanguage = normalizeCacheLanguage(targetLanguage)
  if (normalizeSummaryType(summaryType) !== 'faq_summary') return true
  if (!normalizedTargetLanguage) return true
  if (!entry) return false
  return normalizeCacheLanguage(entry.language) === normalizedTargetLanguage
}

export function generateKey(url: string, provider: string, summaryType?: string | null): string {
  const normalizedSummaryType = normalizeSummaryType(summaryType)
  const videoId = extractYouTubeId(url)
  if (videoId) return `${videoId}_${provider}_${normalizedSummaryType}`
  const clean = String(url || '').split('#')[0]!.split('?')[0]!
  return `${clean}_${provider}_${normalizedSummaryType}`
}

export function hashPrompt(systemPrompt?: string | null, customPrompt?: string | null): string {
  const source = `${systemPrompt || ''}||${customPrompt || ''}`
  let hash = 0
  for (let index = 0; index < source.length; index += 1) {
    hash = Math.imul(31, hash) + source.charCodeAt(index) | 0
  }
  return (hash >>> 0).toString(16)
}

export function byteSize(text: string): number {
  try {
    return new Blob([text || '']).size
  } catch {
    return (text || '').length * 2
  }
}

export function estimateEntrySize(entry: Partial<SummaryCacheEntry>): number {
  return (
    byteSize(entry.summary || '') +
    byteSize(entry.title || '') +
    byteSize(entry.url || '') +
    byteSize(entry.video_id || '') +
    byteSize(entry.channel_name || '') +
    byteSize(entry.language || '') +
    byteSize(entry.summary_type || '') +
    byteSize(entry.model || '') +
    byteSize(entry.prompt_profile || '') +
    byteSize(entry.prompt_hash || '') +
    320
  )
}

function sortCandidatesByPriority(candidates: SummaryCacheEntry[], priority: string[]): SummaryCacheEntry[] {
  return [...candidates].sort((left, right) => {
    const leftIndex = priority.indexOf(left.provider)
    const rightIndex = priority.indexOf(right.provider)
    return (leftIndex === -1 ? 999 : leftIndex) - (rightIndex === -1 ? 999 : rightIndex)
  })
}

export function createSummaryCacheService(deps: SummaryCacheDeps = {}) {
  const now = deps.now || (() => Date.now())
  const getConfig = deps.getConfig || (async () => defaultConfig())
  const removeExpired = deps.removeExpired || (async () => null)
  const evict = deps.evict || (async () => null)
  const updateTotalSize = deps.updateTotalSize || (async () => null)
  const getEntry = deps.getEntry || (async () => null)
  const listEntries = deps.listEntries || (async () => [])
  const putEntry = deps.putEntry || (async (entry: SummaryCacheEntry) => entry)
  const touchEntry = deps.touchEntry || (async () => null)

  return {
    async getCache(url: string, provider: string, summaryType?: string | null): Promise<SummaryCacheEntry | null> {
      const key = generateKey(url, provider, summaryType)
      const entry = await getEntry(key)
      if (!entry) return null
      const last_access = now()
      const touched = await touchEntry(key, { last_access })
      return touched ? { ...entry, ...touched } : { ...entry, last_access }
    },

    async getCacheAnyModel(
      url: string,
      excludeProvider?: string | null,
      summaryType?: string | null,
      promptHash?: string | null,
      targetLanguage?: string | null,
    ): Promise<SummaryCacheEntry | null> {
      const config = await getConfig()
      const allEntries = await listEntries()
      const videoId = extractYouTubeId(url)
      const clean = String(url || '').split('#')[0]!.split('?')[0]!
      const normalizedSummaryType = normalizeSummaryType(summaryType)
      const candidates = allEntries.filter((entry) => {
        if (entry.provider === excludeProvider) return false
        if ((entry.summary_type || 'youtube_summary') !== normalizedSummaryType) return false
        if (!isLanguageCompatibleCacheEntry(entry, normalizedSummaryType, targetLanguage)) return false
        if (promptHash && entry.prompt_hash && entry.prompt_hash !== promptHash) return false
        return videoId ? entry.key.startsWith(`${videoId}_`) : entry.key.startsWith(`${clean}_`)
      })
      if (!candidates.length) return null
      return sortCandidatesByPriority(candidates, config.modelPriority || [])[0] || null
    },

    async setCache(input: SetCacheInput): Promise<SummaryCacheEntry | null> {
      const config = await getConfig()
      if (!config.enabled) return null

      await removeExpired()

      const key = generateKey(input.url, input.provider, input.summaryType)
      const existing = await getEntry(key)
      const currentTime = now()
      const entry: SummaryCacheEntry = {
        key,
        title: input.title || '',
        url: input.url,
        platform: detectPlatform(input.url),
        summary: input.summary || '',
        provider: input.provider,
        video_id: input.videoId || extractYouTubeId(input.url) || '',
        channel_name: input.channelName || '',
        language: input.language || '',
        summary_type: normalizeSummaryType(input.summaryType),
        model: input.model || '',
        prompt_profile: input.promptProfile || '',
        summary_length: (input.summary || '').length,
        transcript_length: Number(input.transcriptLength) || 0,
        prompt_hash: input.promptHash || '',
        created_at: existing ? existing.created_at : currentTime,
        last_access: currentTime,
        size: 0,
        schema_version: 2,
        estimated_cost: input.estimatedCost || 0,
        estimated_tokens: input.estimatedTokens || 0,
      }
      entry.size = estimateEntrySize(entry)
      const sizeDelta = entry.size - (existing ? existing.size || 0 : 0)
      await evict(sizeDelta > 0 ? sizeDelta : 0)
      await putEntry(entry)
      await updateTotalSize(sizeDelta)
      return entry
    },

    async getCacheByPriority(
      url: string,
      promptHash?: string | null,
      summaryType?: string | null,
      targetLanguage?: string | null,
    ): Promise<SummaryCacheEntry | null> {
      const config = await getConfig()
      const normalizedSummaryType = normalizeSummaryType(summaryType)
      for (const provider of config.modelPriority || []) {
        const hit = await this.getCache(url, provider, normalizedSummaryType)
        if (
          hit &&
          hit.summary &&
          isLanguageCompatibleCacheEntry(hit, normalizedSummaryType, targetLanguage) &&
          (!promptHash || !hit.prompt_hash || hit.prompt_hash === promptHash)
        ) {
          return hit
        }
      }
      return this.getCacheAnyModel(url, null, normalizedSummaryType, promptHash, targetLanguage)
    },
  }
}
