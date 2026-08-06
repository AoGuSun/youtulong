import { getFactorySlotPrompt } from '../options/factory-prompt-defaults.js'

function readConfigValue(storage, key) {
  if (storage && storage[key] !== undefined) return storage[key]
  const userConfig = storage && storage.userConfig
  if (userConfig && userConfig[key] !== undefined) return userConfig[key]
  return undefined
}

function readPromptProfiles(storage) {
  return readConfigValue(storage, 'youtubePromptProfiles') || {}
}

export function resolveYouTubePromptContext(storage = {}) {
  const promptProfile = readConfigValue(storage, 'youtubePromptActiveSlot') || 'custom1'
  const profiles = readPromptProfiles(storage)
  const profilePrompt = (profiles[promptProfile] && profiles[promptProfile].prompt) || ''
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

export function getPromptProfile(storage = {}) {
  return resolveYouTubePromptContext(storage).promptProfile
}

export function getPromptText(storage = {}, promptProfile) {
  const profiles = readPromptProfiles(storage)
  const profilePrompt = (profiles[promptProfile] && profiles[promptProfile].prompt) || ''
  if (profilePrompt) return profilePrompt

  const resolved = resolveYouTubePromptContext(storage)
  return resolved.promptProfile === promptProfile ? resolved.promptText : ''
}

export async function resolvePromptAwareCacheEntry({ url, storage, cache }) {
  const promptContext = resolveYouTubePromptContext(storage)
  const promptHash = cache.hashPrompt('', promptContext.promptHashSource)
  return cache.getCacheByPriority(url, promptHash, 'youtube_summary')
}

export function clearPanelHeight(card) {
  if (!card) return

  if (card.style) {
    card.style.height = ''
    card.style.maxHeight = ''
  }

  const stretchBox = card.querySelector('#GlarityStretchableBox')
  const innerCard = card.querySelector('.glarity---card')
  const container = card.querySelector('.glarity--container')

  if (stretchBox && stretchBox.style) stretchBox.style.height = ''
  if (innerCard && innerCard.style) innerCard.style.height = ''
  if (container && container.style) {
    container.style.height = ''
    container.style.maxHeight = ''
    container.style.overflowY = ''
  }
}

export function applyPanelHeight(player, card, options = {}) {
  if (!player || !card) return

  if (card.classList && card.classList.contains('glarity--minimized')) {
    clearPanelHeight(card)
    return
  }

  const stretchBox = card.querySelector('#GlarityStretchableBox')
  const innerCard = card.querySelector('.glarity---card')
  const container = card.querySelector('.glarity--container')
  if (!stretchBox || !innerCard || !container) return

  const playerHeight = Number(player.offsetHeight) || 0
  if (!playerHeight) return

  const limited = card.classList && card.classList.contains('glarity--height-limited')
  const limitedHeightPx = Number(options.limitedHeightPx) || 320
  const targetHeight = limited ? Math.min(limitedHeightPx, playerHeight) : playerHeight

  if (card.style) {
    card.style.height = `${targetHeight}px`
    card.style.maxHeight = `${targetHeight}px`
  }
  if (stretchBox.style) stretchBox.style.height = `${targetHeight}px`
  if (innerCard.style) innerCard.style.height = `${targetHeight}px`

  const getComputedStyleImpl = options.getComputedStyleImpl || ((node) => getComputedStyle(node))
  const paddingBottom = parseInt(getComputedStyleImpl(innerCard).paddingBottom || '0', 10) || 0
  const innerCardRect = innerCard.getBoundingClientRect ? innerCard.getBoundingClientRect() : null
  const containerRect = container.getBoundingClientRect ? container.getBoundingClientRect() : null
  const topOffset = innerCardRect && containerRect ? (containerRect.top - innerCardRect.top) : 55
  const contentHeight = (Number(innerCard.offsetHeight) || targetHeight) - topOffset - paddingBottom

  if (container.style) {
    container.style.height = `${contentHeight}px`
    container.style.maxHeight = `${contentHeight}px`
    container.style.overflowY = 'auto'
  }
}

export {
  RIGHT_RAIL_OCCUPANCY_EVENT,
  RIGHT_RAIL_OCCUPIED_CLASS,
  HEIGHT_LIMITED_CLASS,
  DEFAULT_LIMITED_HEIGHT_PX,
  OCCUPANCY_DEBOUNCE_MS,
  CLASSIC_RIGHT_RAIL_HTML_CLASS,
  CLASSIC_RIGHT_RAIL_STYLE_ID,
  CLASSIC_SIDEBAR_MIN_PX,
  CLASSIC_SIDEBAR_MAX_PX,
  RIGHT_RAIL_FLOAT_CLASS,
  PANEL_MODE,
  detectRightRailOccupancy,
  resolveClassicSidebarWidthPx,
  resolveClassicSidebarFloorPx,
  resolveClassicSidebarTiers,
  shouldUseRightRailFloatPlacement,
  transitionRightRailPanelMode,
  shouldExpandPanel,
  shouldLimitPanelHeight,
  resolveLimitedHeightPx,
  syncRightRailCardClasses,
  createRightRailOccupancyController,
} from './right-rail-occupancy.js'


export function shouldPersistDomSummary({ url, cache }) {
  const videoId = cache && cache.extractYouTubeId ? cache.extractYouTubeId(url) : ''
  return !videoId
}

export {
  detectYouTubeLiveNow,
  isYouTubeLiveNow,
  detectPlayerLiveControl,
  detectPlayerResponseLive,
  isLiveStreamUrl as isLiveStreamUrlPattern,
} from './youtube-live-detect.js'

