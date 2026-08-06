import {
  CUSTOM_MODEL_PROVIDER_NAMES,
  DEFAULT_PROVIDER_CONFIG_STATE,
  buildProviderConfigPatch,
  buildProviderRequestUrlPatch,
  mergeProviderConfigDefaults,
  normalizeProviderConfigState,
  resolveProviderRequestUrl,
} from './provider-config.js'
import {
  buildPromptBridgeExportPayload,
  buildPromptBridgeImportPatch,
} from './import-export-bridge.js'
import {
  initCacheManagementMount,
  initSubtitleDiagnosticsMount,
} from './diagnostics-cache-shell.js'
import {
  buildFirstOpenImportPromptState,
  createFirstOpenImportPromptController,
} from './first-open-import-prompt.js'
import {
  attachImportExperienceOwnerBehavior,
  buildImportExperienceOwnerState,
  createImportExperienceLegacyShell,
} from './import-experience-owner.js'
import {
  buildSubtitleDiagnosticsOwnerState,
  createSubtitleDiagnosticsLegacyShell,
} from './subtitle-diagnostics-owner.js'
import {
  FACTORY_ACTIVE_SLOT,
  createFactoryProfile,
  getFactoryPromptAsk,
  getFactorySlotPrompt,
  isEmptyPrompt,
} from './factory-prompt-defaults.js'

export { FACTORY_ACTIVE_SLOT }

const YOUTUBE_PROMPT_SLOTS = ['default', 'custom1', 'custom2', 'custom3', 'custom4', 'custom5']

const YOUTUBE_SLOT_LABELS = {
  custom1: '1.毒舌',
  custom2: '2.分析',
  custom3: '自定义3',
  custom4: '自定义4',
  custom5: '自定义5',
  default: '默认',
}

function readConfigValue(storage = {}, key) {
  if (storage && storage[key] !== undefined) return storage[key]
  const userConfig = storage && storage.userConfig
  if (userConfig && userConfig[key] !== undefined) return userConfig[key]
  return undefined
}

function isPromptSlot(value) {
  return typeof value === 'string' && YOUTUBE_PROMPT_SLOTS.includes(value)
}

function asPromptText(value) {
  return typeof value === 'string' ? value : ''
}

function getDefaultPrompt(defaults = {}) {
  return asPromptText(defaults.defaultPrompt)
}

function getCustom1DefaultPrompt(defaults = {}) {
  // Non-empty string override wins; non-string stays empty (safety); otherwise factory.
  if (defaults && Object.prototype.hasOwnProperty.call(defaults, 'custom1Prompt')) {
    const raw = defaults.custom1Prompt
    if (typeof raw !== 'string') return ''
    if (raw.trim()) return raw
  }
  return getFactorySlotPrompt('custom1', defaults)
}

function getCustom2DefaultPrompt(defaults = {}) {
  if (defaults && Object.prototype.hasOwnProperty.call(defaults, 'custom2Prompt')) {
    const raw = defaults.custom2Prompt
    if (typeof raw !== 'string') return ''
    if (raw.trim()) return raw
  }
  return getFactorySlotPrompt('custom2', defaults)
}

function shouldMigrateLegacyPromptToCustom1(legacyPrompt, defaults = {}) {
  const promptText = asPromptText(legacyPrompt)
  if (!promptText.trim()) return false
  return promptText !== getDefaultPrompt(defaults)
}

function createDefaultProfile(slot, defaults = {}) {
  if (slot === 'custom1' || slot === 'custom2') {
    const factory = createFactoryProfile(slot, defaults)
    if (slot === 'custom1') factory.prompt = getCustom1DefaultPrompt(defaults)
    if (slot === 'custom2') factory.prompt = getCustom2DefaultPrompt(defaults)
    return factory
  }
  if (slot === 'default') {
    return createFactoryProfile('default', defaults)
  }
  return createFactoryProfile(slot, defaults)
}

function createDefaultProfiles(defaults = {}) {
  return {
    default: createDefaultProfile('default', defaults),
    custom1: createDefaultProfile('custom1', defaults),
    custom2: createDefaultProfile('custom2', defaults),
    custom3: createDefaultProfile('custom3', defaults),
    custom4: createDefaultProfile('custom4', defaults),
    custom5: createDefaultProfile('custom5', defaults),
  }
}

function backfillEmptyFactoryPrompt(slot, promptText, legacyPrompt, defaults = {}) {
  if (!isEmptyPrompt(promptText)) return asPromptText(promptText)
  if (slot === 'custom1') {
    if (shouldMigrateLegacyPromptToCustom1(legacyPrompt, defaults)) {
      return asPromptText(legacyPrompt)
    }
    return getCustom1DefaultPrompt(defaults)
  }
  if (slot === 'custom2') {
    return getCustom2DefaultPrompt(defaults)
  }
  return asPromptText(promptText)
}

export function normalizeYouTubePromptProfiles(rawProfiles, legacyPrompt = '', defaults = {}) {
  const normalized = createDefaultProfiles(defaults)
  const input = rawProfiles && typeof rawProfiles === 'object' ? rawProfiles : {}

  for (const slot of Object.keys(normalized)) {
    const nextProfile = input[slot] && typeof input[slot] === 'object' ? input[slot] : {}
    const hasExplicitPrompt = Object.prototype.hasOwnProperty.call(nextProfile, 'prompt')
    const detailPatch = nextProfile.detailNote == null && nextProfile.description != null
      ? { detailNote: nextProfile.description }
      : {}
    normalized[slot] = Object.assign({}, normalized[slot], nextProfile, detailPatch)
    if (slot === 'default') {
      normalized[slot].prompt = getDefaultPrompt(defaults)
      continue
    }
    if (slot === 'custom1' && !hasExplicitPrompt && shouldMigrateLegacyPromptToCustom1(legacyPrompt, defaults)) {
      // Compatibility: bare global `prompt` without slot profiles migrates into custom1.
      normalized[slot].prompt = asPromptText(legacyPrompt)
      continue
    }
    // Empty-only backfill for factory slots; non-empty user prompts never overwritten.
    normalized[slot].prompt = backfillEmptyFactoryPrompt(
      slot,
      normalized[slot].prompt,
      legacyPrompt,
      defaults,
    )
  }

  return normalized
}

export function normalizeYouTubePromptState(storage = {}, defaults = {}) {
  const legacyPrompt = readConfigValue(storage, 'prompt') || ''
  const profiles = normalizeYouTubePromptProfiles(
    readConfigValue(storage, 'youtubePromptProfiles'),
    legacyPrompt,
    defaults,
  )
  const activeSlot = isPromptSlot(readConfigValue(storage, 'youtubePromptActiveSlot'))
    ? readConfigValue(storage, 'youtubePromptActiveSlot')
    : FACTORY_ACTIVE_SLOT
  const editingSlot = isPromptSlot(readConfigValue(storage, 'youtubePromptEditingSlot'))
    ? readConfigValue(storage, 'youtubePromptEditingSlot')
    : activeSlot
  const currentProfile = profiles[activeSlot] || profiles.custom1
  const currentPrompt = currentProfile && typeof currentProfile.prompt === 'string'
    ? currentProfile.prompt
    : asPromptText(legacyPrompt) || (activeSlot === 'default'
      ? getDefaultPrompt(defaults)
      : activeSlot === 'custom1'
        ? getCustom1DefaultPrompt(defaults)
        : activeSlot === 'custom2'
          ? getCustom2DefaultPrompt(defaults)
          : '')

  const rawAsk = readConfigValue(storage, 'promptAsk')
  const promptAsk = isEmptyPrompt(rawAsk)
    ? getFactoryPromptAsk(defaults)
    : String(rawAsk)

  return {
    profiles,
    activeSlot,
    editingSlot,
    currentPrompt,
    promptAsk,
  }
}

export function buildYouTubePromptPatch(
  {
    profiles,
    activeSlot,
    editingSlot,
    promptAsk = '',
    prompt = '',
  } = {},
  defaults = {},
) {
  const normalizedProfiles = normalizeYouTubePromptProfiles(profiles, prompt, defaults)
  const normalizedActiveSlot = isPromptSlot(activeSlot) ? activeSlot : FACTORY_ACTIVE_SLOT
  const normalizedEditingSlot = isPromptSlot(editingSlot) ? editingSlot : normalizedActiveSlot
  const currentProfile = normalizedProfiles[normalizedActiveSlot] || normalizedProfiles.custom1
  const currentPrompt = currentProfile && typeof currentProfile.prompt === 'string'
    ? currentProfile.prompt
    : String(prompt || '') || (normalizedActiveSlot === 'default'
      ? getDefaultPrompt(defaults)
      : normalizedActiveSlot === 'custom1'
        ? getCustom1DefaultPrompt(defaults)
        : normalizedActiveSlot === 'custom2'
          ? getCustom2DefaultPrompt(defaults)
          : '')

  const resolvedAsk = isEmptyPrompt(promptAsk)
    ? getFactoryPromptAsk(defaults)
    : String(promptAsk)

  return {
    youtubePromptProfiles: normalizedProfiles,
    youtubePromptActiveSlot: normalizedActiveSlot,
    youtubePromptEditingSlot: normalizedEditingSlot,
    prompt: currentPrompt,
    promptAsk: resolvedAsk,
  }
}

export function createFactoryYouTubeProfile(slot, defaults = {}) {
  return createDefaultProfile(slot, defaults)
}

export function getFactoryYouTubePromptAsk(defaults = {}) {
  return getFactoryPromptAsk(defaults)
}

const optionsRuntime = {
  buildProviderConfigPatch,
  buildProviderRequestUrlPatch,
  buildPromptBridgeExportPayload,
  buildPromptBridgeImportPatch,
  buildFirstOpenImportPromptState,
  buildImportExperienceOwnerState,
  buildSubtitleDiagnosticsOwnerState,
  buildYouTubePromptPatch,
  attachImportExperienceOwnerBehavior,
  createFirstOpenImportPromptController,
  createImportExperienceLegacyShell,
  createSubtitleDiagnosticsLegacyShell,
  CUSTOM_MODEL_PROVIDER_NAMES,
  DEFAULT_PROVIDER_CONFIG_STATE,
  initCacheManagementMount,
  initSubtitleDiagnosticsMount,
  mergeProviderConfigDefaults,
  normalizeProviderConfigState,
  resolveProviderRequestUrl,
  normalizeYouTubePromptProfiles,
  normalizeYouTubePromptState,
  createFactoryYouTubeProfile,
  getFactoryYouTubePromptAsk,
  FACTORY_ACTIVE_SLOT,
}

if (typeof globalThis !== 'undefined') {
  globalThis.GlarityOptionsRuntime = optionsRuntime
}

export default optionsRuntime
