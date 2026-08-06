function initLegacyMount(targetKey, el, globalScope = globalThis) {
  if (!el) {
    return { mounted: false, reason: 'missing_element' }
  }

  const owner = globalScope && globalScope[targetKey]
  if (!owner || typeof owner.init !== 'function') {
    return { mounted: false, reason: 'missing_bridge' }
  }

  try {
    owner.init(el)
    return { mounted: true, owner: targetKey }
  } catch (error) {
    return { mounted: false, reason: 'bridge_error', error }
  }
}

export function initSubtitleDiagnosticsMount(el, { globalScope = globalThis } = {}) {
  return initLegacyMount('GlaritySubtitleDiagnosticsUI', el, globalScope)
}

export function initCacheManagementMount(el, { globalScope = globalThis } = {}) {
  return initLegacyMount('GlarityCacheUI', el, globalScope)
}
