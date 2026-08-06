import { initSubtitleDiagnosticsMount } from './diagnostics-cache-shell.js'

const DEFAULT_TAB_KEY = 'subtitleDiagnostics'
const DEFAULT_ICON = '📈'
const DEFAULT_MOUNT_ID = 'glarity-subtitle-diagnostics-mount'
const DATA_PANEL_NAV_KEY = 'option_nav_data_panel'

function fallbackDataPanelLabel(language = '') {
  if (language === 'zh-TW') return '數據面板'
  if (String(language).toLowerCase().startsWith('en')) return 'Data Panel'
  return '数据面板'
}

function getNavMessage(key, fallback, globalScope = globalThis) {
  try {
    const getMessage = globalScope?.chrome?.i18n?.getMessage
    if (typeof getMessage === 'function') {
      return getMessage(key) || fallback
    }
  } catch {}
  return fallback
}

export function buildSubtitleDiagnosticsOwnerState(
  { language = '', globalScope = globalThis } = {},
  {
    tabKey = DEFAULT_TAB_KEY,
    icon = DEFAULT_ICON,
    mountId = DEFAULT_MOUNT_ID,
  } = {},
) {
  return {
    tabKey,
    icon,
    label: getNavMessage(DATA_PANEL_NAV_KEY, fallbackDataPanelLabel(language), globalScope),
    mountId,
  }
}

export function createSubtitleDiagnosticsLegacyShell(
  { language = '' } = {},
  {
    globalScope = globalThis,
    tabKey = DEFAULT_TAB_KEY,
    icon = DEFAULT_ICON,
    mountId = DEFAULT_MOUNT_ID,
  } = {},
) {
  const state = buildSubtitleDiagnosticsOwnerState(
    { language, globalScope },
    {
      tabKey,
      icon,
      mountId,
    },
  )

  return {
    state,
    bind(el) {
      return initSubtitleDiagnosticsMount(el, {
        globalScope,
      })
    },
  }
}

export {
  DEFAULT_ICON,
  DEFAULT_MOUNT_ID,
  DEFAULT_TAB_KEY,
}
