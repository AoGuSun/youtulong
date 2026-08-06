'use strict'

;(function bootstrapBackgroundOwnerWrapper() {
  const LEGACY_BACKGROUND_PATH = 'background.js'

  if (typeof globalThis !== 'undefined') {
    globalThis.GlarityBackgroundOwnerWrapper = {
      owner: 'src/background/entry.js',
      legacyOwner: LEGACY_BACKGROUND_PATH,
      mode: 'wrapper',
    }
  }

  if (typeof importScripts !== 'function') {
    throw new TypeError('background owner wrapper requires importScripts')
  }

  const legacyUrl =
    typeof chrome !== 'undefined' &&
    chrome.runtime &&
    typeof chrome.runtime.getURL === 'function'
      ? chrome.runtime.getURL('background.js')
      : LEGACY_BACKGROUND_PATH

  importScripts(legacyUrl)
})()
