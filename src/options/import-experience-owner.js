import {
  FIRST_OPEN_IMPORT_PROMPT_KEY,
  buildFirstOpenImportPromptState,
  createFirstOpenImportPromptController,
} from './first-open-import-prompt.js'

const DEFAULT_OVERLAY_CLASS_NAME = 'glarity--import-modal-mask'
const DEFAULT_MODAL_CLASS_NAME = 'glarity--import-modal'
const DEFAULT_MODAL_MARKUP =
  '<div class="glarity--import-modal-title">导入配置</div>' +
  '<div class="glarity--import-modal-desc">检测到首次打开设置，是否导入已有配置？</div>' +
  '<div class="glarity--import-modal-recommendation">' +
  '<div class="glarity--import-modal-recommendation-title">推荐：DeepSeek API</div>' +
  '<div class="glarity--import-modal-recommendation-desc">DeepSeek 能够处理更复杂的提示词，成本友好。强烈推荐使用 DeepSeek API！</div>' +
  '</div>' +
  '<div class="glarity--import-modal-actions">' +
  '<button class="glarity--import-modal-btn glarity--import-modal-btn-light" data-role="skip">暂不导入</button>' +
  '<button class="glarity--import-modal-btn glarity--import-modal-btn-primary" data-role="import">导入配置</button>' +
  '</div>'

export function buildImportExperienceOwnerState(
  storage = {},
  {
    storageKey = FIRST_OPEN_IMPORT_PROMPT_KEY,
    overlayClassName = DEFAULT_OVERLAY_CLASS_NAME,
    modalClassName = DEFAULT_MODAL_CLASS_NAME,
    modalMarkup = DEFAULT_MODAL_MARKUP,
  } = {},
) {
  const promptState = buildFirstOpenImportPromptState(storage, { storageKey })

  return Object.assign({}, promptState, {
    overlayClassName,
    modalClassName,
    modalMarkup,
  })
}

export function attachImportExperienceOwnerBehavior({
  overlay,
  modal,
  globalScope = globalThis,
} = {}) {
  const controller = createFirstOpenImportPromptController({
    overlay,
    globalScope,
  })

  if (
    !overlay ||
    typeof overlay.addEventListener !== 'function' ||
    !modal ||
    typeof modal.querySelector !== 'function'
  ) {
    return {
      bound: false,
      reason: 'missing_overlay_or_modal',
      controller,
    }
  }

  const skipButton = modal.querySelector('[data-role="skip"]')
  const importButton = modal.querySelector('[data-role="import"]')

  if (!skipButton || !importButton) {
    return {
      bound: false,
      reason: 'missing_controls',
      controller,
    }
  }

  skipButton.onclick = () => controller.handleSkip()
  importButton.onclick = () => controller.handleImport()

  const handleMaskClick = (event) => controller.handleMaskClick(event)
  overlay.addEventListener('click', handleMaskClick)

  return {
    bound: true,
    controller,
    handleMaskClick,
  }
}

export function createImportExperienceLegacyShell(
  storage = {},
  {
    storageKey = FIRST_OPEN_IMPORT_PROMPT_KEY,
    overlayClassName = DEFAULT_OVERLAY_CLASS_NAME,
    modalClassName = DEFAULT_MODAL_CLASS_NAME,
    modalMarkup = DEFAULT_MODAL_MARKUP,
    globalScope = globalThis,
  } = {},
) {
  const state = buildImportExperienceOwnerState(storage, {
    storageKey,
    overlayClassName,
    modalClassName,
    modalMarkup,
  })

  return {
    state,
    bind({ overlay, modal } = {}) {
      return attachImportExperienceOwnerBehavior({
        overlay,
        modal,
        globalScope,
      })
    },
  }
}

export {
  DEFAULT_MODAL_CLASS_NAME,
  DEFAULT_MODAL_MARKUP,
  DEFAULT_OVERLAY_CLASS_NAME,
}
