import { getFactorySlotPrompt } from '../options/factory-prompt-defaults.js'

type PromptStorage = Record<string, any>

function readConfigValue(storage: PromptStorage, key: string): any {
  if (storage && storage[key] !== undefined) return storage[key]
  const userConfig = storage && storage.userConfig
  if (userConfig && userConfig[key] !== undefined) return userConfig[key]
  return undefined
}

function readPromptProfiles(storage: PromptStorage): Record<string, { prompt?: string }> {
  return readConfigValue(storage, 'youtubePromptProfiles') || {}
}

export function resolveYouTubePromptContext(storage: PromptStorage = {}) {
  const promptProfile = readConfigValue(storage, 'youtubePromptActiveSlot') || 'custom1'
  const profiles = readPromptProfiles(storage)
  const profilePrompt = profiles?.[promptProfile]?.prompt || ''
  const globalPrompt = readConfigValue(storage, 'prompt') || ''
  const factoryPrompt = (promptProfile === 'custom1' || promptProfile === 'custom2')
    ? getFactorySlotPrompt(promptProfile)
    : ''
  const promptText = profilePrompt || globalPrompt || factoryPrompt || ''
  const source = profilePrompt
    ? 'youtube-profile'
    : (globalPrompt ? 'global-fallback' : (factoryPrompt ? 'factory-default' : 'empty'))

  return {
    promptProfile,
    promptText,
    promptHashSource: promptText || promptProfile || '',
    source,
  }
}

export function getPromptProfile(storage: PromptStorage = {}): string {
  return resolveYouTubePromptContext(storage).promptProfile
}

export function getPromptText(storage: PromptStorage = {}, promptProfile: string): string {
  const profiles = readPromptProfiles(storage)
  const profilePrompt = profiles?.[promptProfile]?.prompt || ''
  if (profilePrompt) return profilePrompt

  const resolved = resolveYouTubePromptContext(storage)
  return resolved.promptProfile === promptProfile ? resolved.promptText : ''
}

export async function resolvePromptAwareCacheEntry({
  url,
  storage,
  cache,
}: {
  url: string
  storage: PromptStorage
  cache: {
    hashPrompt(systemPrompt?: string, customPrompt?: string): string
    getCacheByPriority(url: string, promptHash: string, summaryType: string): Promise<any>
  }
}) {
  const promptContext = resolveYouTubePromptContext(storage)
  const promptHash = cache.hashPrompt('', promptContext.promptHashSource)
  return cache.getCacheByPriority(url, promptHash, 'youtube_summary')
}
