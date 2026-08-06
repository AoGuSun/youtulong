export const FIRST_OPEN_IMPORT_PROMPT_KEY = 'glarityImportPromptShown_v1_1_9'

export function buildFirstOpenImportPromptState(
  storage = {},
  { storageKey = FIRST_OPEN_IMPORT_PROMPT_KEY } = {},
) {
  const shouldShow = !(storage && storage[storageKey])

  return {
    storageKey,
    shouldShow,
    markShownPatch: {
      [storageKey]: true,
    },
  }
}

export function createFirstOpenImportPromptController({
  overlay,
  globalScope = globalThis,
} = {}) {
  const close = () => {
    if (overlay && typeof overlay.remove === 'function') {
      overlay.remove()
      return { closed: true }
    }
    return { closed: false, reason: 'missing_overlay' }
  }

  const openImport = () => {
    const handler = globalScope && globalScope.GlarityOpenImportConfig
    if (typeof handler === 'function') {
      handler()
      return { opened: true }
    }
    return { opened: false, reason: 'missing_import_entry' }
  }

  return {
    close,
    handleSkip() {
      const result = close()
      return Object.assign({ action: 'skip' }, result)
    },
    handleImport() {
      const closeResult = close()
      const openResult = openImport()
      return Object.assign({ action: 'import' }, closeResult, openResult)
    },
    handleMaskClick(event) {
      if (event && event.target === overlay) {
        const result = close()
        return Object.assign({ action: 'mask_close' }, result)
      }
      return { action: 'ignored' }
    },
  }
}
