function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function readBridgeValue(storage = {}, key) {
  if (storage && storage[key] !== undefined) return storage[key]
  const userConfig = storage && storage.userConfig
  if (userConfig && userConfig[key] !== undefined) return userConfig[key]
  return undefined
}

export function buildPromptBridgeExportPayload(storage = {}) {
  const prompts = {}
  const youtubePrompt = readBridgeValue(storage, 'prompt')
  const askPrompt = readBridgeValue(storage, 'promptAsk')
  const faqListPrompt = readBridgeValue(storage, 'promptFaqList')
  const youtubePromptProfiles = readBridgeValue(storage, 'youtubePromptProfiles')
  const youtubePromptActiveSlot = readBridgeValue(storage, 'youtubePromptActiveSlot')
  const youtubePromptEditingSlot = readBridgeValue(storage, 'youtubePromptEditingSlot')

  if (youtubePrompt) prompts.youtube = youtubePrompt
  if (askPrompt) prompts.promptAsk = askPrompt
  if (faqListPrompt) prompts.promptFaqList = faqListPrompt
  if (youtubePromptProfiles) prompts.youtubePromptProfiles = youtubePromptProfiles
  if (youtubePromptActiveSlot) prompts.youtubePromptActiveSlot = youtubePromptActiveSlot
  if (youtubePromptEditingSlot) prompts.youtubePromptEditingSlot = youtubePromptEditingSlot

  return prompts
}

export function buildPromptBridgeImportPatch(prompts) {
  if (!isPlainObject(prompts)) {
    return {
      promptsRestored: 0,
      rootPatch: {},
      userConfigPatch: {},
    }
  }

  const rootPatch = {}
  const userConfigPatch = {}
  let promptsRestored = 0

  if (prompts.youtube) {
    rootPatch.prompt = prompts.youtube
    userConfigPatch.prompt = prompts.youtube
    promptsRestored++
  }
  if (prompts.promptAsk) {
    rootPatch.promptAsk = prompts.promptAsk
    userConfigPatch.promptAsk = prompts.promptAsk
    promptsRestored++
  }
  if (prompts.promptFaqList) {
    rootPatch.promptFaqList = prompts.promptFaqList
    userConfigPatch.promptFaqList = prompts.promptFaqList
    promptsRestored++
  }
  if (prompts.youtubePromptProfiles) {
    rootPatch.youtubePromptProfiles = prompts.youtubePromptProfiles
    userConfigPatch.youtubePromptProfiles = prompts.youtubePromptProfiles
    promptsRestored++
  }
  if (prompts.youtubePromptActiveSlot) {
    rootPatch.youtubePromptActiveSlot = prompts.youtubePromptActiveSlot
    userConfigPatch.youtubePromptActiveSlot = prompts.youtubePromptActiveSlot
  }
  if (prompts.youtubePromptEditingSlot) {
    rootPatch.youtubePromptEditingSlot = prompts.youtubePromptEditingSlot
    userConfigPatch.youtubePromptEditingSlot = prompts.youtubePromptEditingSlot
  }

  return {
    promptsRestored,
    rootPatch,
    userConfigPatch,
  }
}
