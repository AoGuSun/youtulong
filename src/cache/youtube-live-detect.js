/**
 * YouTube "live now" detection helpers.
 * S1: player Live chrome in DOM
 * S2: player response live flags
 * Used by right-rail occupancy (default minimize) and stats/pipeline skip.
 */

function toArray(nodeList) {
  return nodeList ? Array.from(nodeList) : []
}

export function isElementVisibleLoose(el, getComputedStyleImpl) {
  if (!el) return false
  try {
    const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null
    if (rect && rect.width <= 0 && rect.height <= 0) return false
  } catch {
    // ignore
  }
  try {
    const view = el.ownerDocument && el.ownerDocument.defaultView
    const getStyle =
      getComputedStyleImpl || (view && view.getComputedStyle ? view.getComputedStyle.bind(view) : null)
    if (getStyle) {
      const style = getStyle(el)
      if (!style) return true
      if (style.display === 'none' || style.visibility === 'hidden') return false
      if (style.opacity === '0') return false
    }
  } catch {
    // ignore
  }
  return true
}

/** S1: visible Live control on the player */
function looksLikeLiveChrome(el) {
  if (!el) return false
  try {
    if (el.matches && el.matches('.ytp-live, .ytp-live *, .ytp-live-badge, .ytp-live-badge *, button.ytp-live-badge')) {
      return true
    }
  } catch {
    // ignore
  }
  try {
    const cls = String(el.className || (el.getAttribute && el.getAttribute('class')) || '')
    if (/ytp-live/i.test(cls)) return true
    const id = String(el.id || '')
    if (/live/i.test(id) && /ytp/i.test(cls + id)) return true
  } catch {
    // ignore
  }
  // Test doubles may only set classList.contains
  try {
    if (el.classList && typeof el.classList.contains === 'function' && el.classList.contains('ytp-live')) {
      return true
    }
  } catch {
    // ignore
  }
  return false
}

export function detectPlayerLiveControl(doc, getComputedStyleImpl) {
  if (!doc || typeof doc.querySelector !== 'function') return false
  const selectors = [
    '#movie_player .ytp-time-display.notranslate.ytp-live button',
    '#movie_player .ytp-time-display.ytp-live button',
    '#movie_player .ytp-time-display.ytp-live',
    '#movie_player .ytp-live-badge',
    'button.ytp-live-badge',
  ]
  let styleImpl = getComputedStyleImpl
  if (!styleImpl) {
    try {
      const view = doc.defaultView
      if (view && typeof view.getComputedStyle === 'function') {
        styleImpl = (node) => view.getComputedStyle(node)
      }
    } catch {
      styleImpl = getComputedStyleImpl
    }
  }
  for (const sel of selectors) {
    try {
      const el = doc.querySelector(sel)
      // Reject loose querySelector doubles that return the whole player for any
      // "#movie_player …" selector — require live chrome identity.
      if (el && looksLikeLiveChrome(el) && isElementVisibleLoose(el, styleImpl)) return true
    } catch {
      // ignore invalid selectors in test doubles
    }
  }
  return false
}

function parsePlayerResponseCandidate(raw) {
  if (!raw) return null
  if (typeof raw === 'object') return raw
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  }
  return null
}

/**
 * S2: player response indicates an in-progress live broadcast.
 * Prefer isLive / isLiveNow / liveStreamability; avoid bare isLiveContent
 * (often true for ended live VODs).
 */
export function detectPlayerResponseLive(playerResponse, options = {}) {
  const obj = parsePlayerResponseCandidate(playerResponse)
  if (!obj || typeof obj !== 'object') return false

  try {
    const vd = obj.videoDetails || {}
    const expectedVideoId = options.expectedVideoId || options.videoId || ''
    if (expectedVideoId) {
      if (!vd.videoId || String(vd.videoId) !== String(expectedVideoId)) return false
    }

    const micro =
      (obj.microformat && obj.microformat.playerMicroformatRenderer) ||
      obj.playerMicroformatRenderer ||
      null
    const lbd = (micro && micro.liveBroadcastDetails) || obj.liveBroadcastDetails || null
    if (lbd && (lbd.isLiveNow === true || lbd.isLiveNow === 'true')) return true
    if (vd.isLive === true || vd.isLive === 'true') return true

    const playability = obj.playabilityStatus || {}
    if (playability.liveStreamability) return true
  } catch {
    return false
  }
  return false
}

export function readDefaultPlayerResponse(doc) {
  try {
    const win = (doc && doc.defaultView) || (typeof globalThis !== 'undefined' ? globalThis : null)
    if (!win) return null
    if (win.ytInitialPlayerResponse) return win.ytInitialPlayerResponse
    const cfg = win.ytplayer && win.ytplayer.config && win.ytplayer.config.args
    if (cfg && cfg.player_response) return cfg.player_response
    if (cfg && cfg.raw_player_response) return cfg.raw_player_response
  } catch {
    // ignore
  }
  return null
}

/** Weak URL signal only (youtube.com/live/…, bilibili live, etc.) */
export function isLiveStreamUrl(url) {
  if (!url) return false
  const s = String(url)
  if (/bilibili\.com\/live\//.test(s)) return true
  if (/youtube\.com\/live\//.test(s)) return true
  if (/twitch\.tv\//.test(s)) return true
  if (/nicovideo\.jp\/live\//.test(s)) return true
  if (/live\.bilibili\.com/.test(s)) return true
  return false
}

/**
 * @returns {{ live: boolean, signals: string[] }}
 */
export function detectYouTubeLiveNow(doc, options = {}) {
  const signals = []
  const getComputedStyleImpl = options.getComputedStyleImpl
  const playerResponse =
    options.playerResponse !== undefined
      ? options.playerResponse
      : readDefaultPlayerResponse(doc)

  if (detectPlayerLiveControl(doc, getComputedStyleImpl)) {
    signals.push('player_live_control')
  }
  let expectedVideoId = options.videoId || options.expectedVideoId || ''
  if (!expectedVideoId && options.href) {
    try {
      expectedVideoId = new URL(options.href, 'https://www.youtube.com').searchParams.get('v') || ''
    } catch {
      expectedVideoId = ''
    }
  }
  if (detectPlayerResponseLive(playerResponse, { expectedVideoId })) {
    signals.push('player_response')
  }
  if (options.href && isLiveStreamUrl(options.href)) {
    signals.push('live_url')
  }

  // Primary: S1 ∨ S2. URL alone is insufficient for watch?v= lives but still
  // a positive signal when present with /live/ path.
  const live =
    signals.includes('player_live_control') ||
    signals.includes('player_response') ||
    (signals.includes('live_url') && !options.requireStrongSignal)

  return { live: !!live, signals }
}

export function isYouTubeLiveNow(doc, options = {}) {
  return detectYouTubeLiveNow(doc, options).live
}
