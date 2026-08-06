/**
 * YouTube right-rail occupancy helpers.
 * When playlist / engagement / native summary / live chat / live stream takes the right column,
 * youtulong should auto-minimize (and only allow limited expand).
 */

import { isYouTubeLiveNow } from './youtube-live-detect.js'

export const RIGHT_RAIL_OCCUPANCY_EVENT = 'glarity:right-rail-occupancy'
export const RIGHT_RAIL_OCCUPIED_CLASS = 'glarity--right-rail-occupied'
export const HEIGHT_LIMITED_CLASS = 'glarity--height-limited'
export const DEFAULT_LIMITED_HEIGHT_PX = 320
export const OCCUPANCY_DEBOUNCE_MS = 50
export const CLASSIC_RIGHT_RAIL_HTML_CLASS = 'glarity--classic-right-rail'
export const CLASSIC_RIGHT_RAIL_STYLE_ID = 'glarity-classic-right-rail-style'
export const CLASSIC_SIDEBAR_MIN_PX = 365
export const CLASSIC_SIDEBAR_MAX_PX = 640
export const RIGHT_RAIL_FLOAT_CLASS = 'glarity--right-rail-float'

export const PANEL_MODE = {
  EXPANDED_FULL: 'expanded_full',
  MINIMIZED_AUTO: 'minimized_auto',
  EXPANDED_LIMITED: 'expanded_limited',
  MINIMIZED_MANUAL: 'minimized_manual',
}

function toArray(nodeList) {
  return nodeList ? Array.from(nodeList) : []
}

export function isElementVisible(el, getComputedStyleImpl) {
  if (!el) return false

  try {
    const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null
    if (rect && (rect.width <= 1 || rect.height <= 1)) return false
  } catch {
    // ignore geometry errors in non-DOM test doubles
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

function hasListParam(href) {
  try {
    const url = new URL(href, 'https://www.youtube.com')
    return !!url.searchParams.get('list')
  } catch {
    return /[?&]list=/.test(String(href || ''))
  }
}

function detectPlaylistOccupancy(doc, href, getComputedStyleImpl) {
  const candidates = [
    doc.querySelector('ytd-playlist-panel-renderer#playlist'),
    doc.querySelector('#secondary ytd-playlist-panel-renderer'),
    doc.querySelector('ytd-playlist-panel-renderer'),
  ].filter(Boolean)

  for (const playlist of candidates) {
    if (!playlist) continue
    if (playlist.hasAttribute && (playlist.hasAttribute('hidden') || playlist.getAttribute('collapsed') === 'true')) {
      continue
    }
    // YouTube often keeps the renderer mounted after close; require on-screen geometry.
    try {
      const rect = playlist.getBoundingClientRect()
      if (!rect || rect.width < 180 || rect.height < 180) continue
      // Off-screen / collapsed drawers should not count as occupying.
      if (rect.bottom < 80 || rect.top > (doc.defaultView ? doc.defaultView.innerHeight : 4000)) continue
      if (rect.right < 80 || rect.left > (doc.defaultView ? doc.defaultView.innerWidth : 4000)) continue
    } catch {
      continue
    }
    if (!isElementVisible(playlist, getComputedStyleImpl)) continue
    return true
  }
  return false
}

function isLargeRightRailRect(rect, doc) {
  if (!rect || rect.width < 160 || rect.height < 160) return false
  const vw = doc.defaultView ? doc.defaultView.innerWidth : 1200
  const vh = doc.defaultView ? doc.defaultView.innerHeight : 900
  if (rect.left < vw * 0.3) return false
  if (rect.bottom < 60 || rect.top > vh) return false
  return true
}

/**
 * YouTube engagement visibility can be enum string or numeric:
 * EXPANDED / 1 = open, COLLAPSED / HIDDEN / 2 / 3 = closed.
 * null = unknown / missing attribute.
 */
function engagementVisibilityOpenState(visibility) {
  const vis = String(visibility || '').trim().toUpperCase()
  if (!vis) return null
  if (vis.includes('HIDDEN') || vis.includes('COLLAPSED') || vis === '2' || vis === '3') {
    return false
  }
  if (vis.includes('EXPANDED') || vis === '1' || vis === 'TRUE' || vis === 'OPEN') {
    return true
  }
  // Unknown non-empty value: let geometry decide.
  return null
}

function detectEngagementOccupancy(doc, getComputedStyleImpl) {
  // ANY large on-screen right-rail engagement panel occupies secondary:
  // comments / description / AI summary / chapters / transcript / etc.
  const panels = toArray(doc.querySelectorAll('ytd-engagement-panel-section-list-renderer'))

  for (const panel of panels) {
    const visAttr =
      (panel.getAttribute &&
        (panel.getAttribute('visibility') ||
          panel.getAttribute('engagement-panel-visibility') ||
          panel.getAttribute('panel-visibility'))) ||
      ''
    const openState = engagementVisibilityOpenState(visAttr)
    if (openState === false) continue
    if (panel.hasAttribute && panel.hasAttribute('hidden')) continue

    if (!isElementVisible(panel, getComputedStyleImpl)) continue
    try {
      const rect = panel.getBoundingClientRect()
      if (!isLargeRightRailRect(rect, doc)) continue
    } catch {
      continue
    }
    // Explicit open wins; unknown/missing visibility still counts when geometry is a large right drawer.
    return true
  }

  return false
}

function detectCommentsDrawerOccupancy(doc, getComputedStyleImpl) {
  // When YouTube moves comments into the right rail, ytd-comments / #comments
  // itself becomes a large right-side box. Below-video comments stay left/center.
  const candidates = [
    doc.querySelector('#secondary ytd-comments'),
    doc.querySelector('#secondary #comments'),
    doc.querySelector('#panels ytd-comments'),
    doc.querySelector('ytd-comments'),
    doc.querySelector('#comments'),
  ].filter(Boolean)

  for (const node of candidates) {
    if (!node) continue
    if (node.hasAttribute && node.hasAttribute('hidden')) continue
    if (!isElementVisible(node, getComputedStyleImpl)) continue
    try {
      const rect = node.getBoundingClientRect()
      if (!isLargeRightRailRect(rect, doc)) continue
    } catch {
      continue
    }
    return true
  }

  // "Comments are open in a panel" / "Restore comments" under the player.
  try {
    const restore =
      doc.querySelector(
        'button[aria-label*="Restore comments" i], button[aria-label*="恢复评论"], button[aria-label*="コメントを戻す"]',
      ) || null
    if (restore && isElementVisible(restore, getComputedStyleImpl)) return true
  } catch {
    // ignore selector engine quirks (some engines reject the "i" flag)
    try {
      const buttons = toArray(doc.querySelectorAll('button, yt-button-shape button'))
      for (const button of buttons) {
        const label = String(
          (button.getAttribute && (button.getAttribute('aria-label') || button.getAttribute('title'))) ||
            button.textContent ||
            '',
        ).toLowerCase()
        if (!/(restore comments|恢复评论|コメントを戻す)/i.test(label)) continue
        if (isElementVisible(button, getComputedStyleImpl)) return true
      }
    } catch {
      // ignore
    }
  }

  try {
    const below = doc.querySelector('#below, #primary-inner, ytd-watch-metadata, #comments')
    if (below) {
      const sample = String(below.innerText || below.textContent || '').slice(0, 800).toLowerCase()
      if (
        sample.includes('comments are open in a panel') ||
        sample.includes('restore comments') ||
        sample.includes('评论已在面板中打开') ||
        sample.includes('恢复评论')
      ) {
        return true
      }
    }
  } catch {
    // ignore
  }

  return false
}

function detectWatchFlexyPanelOccupancy(doc) {
  try {
    const flexy = doc.querySelector('ytd-watch-flexy')
    if (!flexy || !flexy.getAttribute) return false

    const panelId = String(
      flexy.getAttribute('panel-id') ||
        flexy.getAttribute('engagement-panel') ||
        flexy.getAttribute('data-panel-id') ||
        '',
    ).toLowerCase()
    if (
      panelId &&
      /(comment|description|summary|structured-description|transcript|chapter|macro-markers|playlist)/i.test(
        panelId,
      )
    ) {
      return true
    }

    if (
      flexy.hasAttribute('panel-open') ||
      flexy.hasAttribute('panels-open') ||
      flexy.hasAttribute('has-panel') ||
      flexy.getAttribute('panel') === 'true'
    ) {
      return true
    }
  } catch {
    return false
  }
  return false
}

function isSideRailToggleLabel(label) {
  const text = String(label || '').trim().toLowerCase()
  if (!text) return false
  // Exact-ish side-rail entries observed on modern YouTube watch pages.
  if (text === 'description' || text === 'comments' || text === 'ask') return true
  if (text === '描述' || text === '评论' || text === '提问') return true
  // Avoid matching "like this video" / generic labels.
  if (/(^|\b)(description|comments|ask)(\b|$)/i.test(text) && !/like|dislike|summary/i.test(text)) {
    return true
  }
  return false
}

function detectSideRailToggleOccupancy(doc, getComputedStyleImpl) {
  const hosts = toArray(
    doc.querySelectorAll(
      'toggle-button-view-model, yt-icon-button, button, [role="button"]',
    ),
  )

  for (const host of hosts) {
    if (!host) continue
    const btn =
      host.matches && host.matches('button, [role="button"]')
        ? host
        : (host.querySelector && (host.querySelector('button, [role="button"]') || host)) || host
    const aria = String(
      (btn.getAttribute && (btn.getAttribute('aria-label') || btn.getAttribute('title'))) ||
        btn.textContent ||
        '',
    )
    if (!isSideRailToggleLabel(aria)) continue

    const pressed = String((btn.getAttribute && btn.getAttribute('aria-pressed')) || '').toLowerCase()
    const expanded = String((btn.getAttribute && btn.getAttribute('aria-expanded')) || '').toLowerCase()
    if (pressed !== 'true' && expanded !== 'true') continue

    // Prefer visible right-rail hosts, but accept pressed state even if layout is mid-transition.
    try {
      const target = host.getBoundingClientRect ? host : btn
      if (target.getBoundingClientRect) {
        const rect = target.getBoundingClientRect()
        if (rect && rect.width > 0 && rect.height > 0) {
          if (!isElementVisible(host, getComputedStyleImpl) && !isElementVisible(btn, getComputedStyleImpl)) {
            // pressed but currently not painted; still treat as open signal
          }
          return true
        }
      }
    } catch {
      // fall through
    }
    return true
  }

  return false
}

function detectNativeSummaryOccupancy(doc, getComputedStyleImpl) {
  // Only tag native summary when structured-description / summary panel is actually open,
  // or when summary feedback controls are visible. Do not mirror all engagement panels.
  const panels = toArray(doc.querySelectorAll('ytd-engagement-panel-section-list-renderer'))
  for (const panel of panels) {
    const tid = String(
      (panel.getAttribute &&
        (panel.getAttribute('target-id') ||
          panel.getAttribute('panel-id') ||
          panel.getAttribute('data-target-id'))) ||
        '',
    ).toLowerCase()
    if (!/(summary|structured-description)/i.test(tid)) continue

    const visAttr =
      (panel.getAttribute &&
        (panel.getAttribute('visibility') ||
          panel.getAttribute('engagement-panel-visibility') ||
          panel.getAttribute('panel-visibility'))) ||
      ''
    const openState = engagementVisibilityOpenState(visAttr)
    if (openState === false) continue
    if (panel.hasAttribute && panel.hasAttribute('hidden')) continue
    if (!isElementVisible(panel, getComputedStyleImpl)) continue
    try {
      const rect = panel.getBoundingClientRect()
      if (!isLargeRightRailRect(rect, doc)) continue
    } catch {
      continue
    }
    return true
  }

  try {
    const buttons = toArray(doc.querySelectorAll('button, [role="button"]'))
    for (const button of buttons) {
      const label = String(
        (button.getAttribute && (button.getAttribute('aria-label') || button.getAttribute('title'))) ||
          button.textContent ||
          '',
      )
      if (!/like this summary|dislike this summary|喜欢此摘要|不喜欢此摘要/i.test(label)) continue
      try {
        const rect = button.getBoundingClientRect()
        if (!rect || rect.width <= 0 || rect.height <= 0) continue
      } catch {
        continue
      }
      if (isElementVisible(button, getComputedStyleImpl)) return true
    }
  } catch {
    // ignore
  }

  return false
}

/**
 * Multi-display classic #secondary width.
 * Plan B: recede mid laptop tiers only; >=1680 keeps Plan A.
 * Small/mid: floors 365–380 / max 420–475.
 * 2K/4K: same as Plan A (max 640).
 */
export function resolveClassicSidebarTiers(viewportWidth) {
  const vw = Number(viewportWidth) || 0
  if (vw > 0 && vw < 1280) return { ratio: 0.28, minPx: 365, maxPx: 420 }
  if (vw < 1440) return { ratio: 0.26, minPx: 380, maxPx: 435 }
  if (vw < 1680) return { ratio: 0.25, minPx: 380, maxPx: 475 }
  if (vw < 1920) return { ratio: 0.25, minPx: 420, maxPx: 530 }
  if (vw < 2220) return { ratio: 0.24, minPx: 440, maxPx: 560 }
  if (vw < 2560) return { ratio: 0.23, minPx: 460, maxPx: 580 }
  if (vw < 3200) return { ratio: 0.22, minPx: 480, maxPx: 600 }
  return { ratio: 0.21, minPx: 500, maxPx: 640 }
}

export function resolveClassicSidebarFloorPx(viewportWidth) {
  return resolveClassicSidebarTiers(viewportWidth).minPx
}

export function resolveClassicSidebarWidthPx(viewportWidth, options = {}) {
  const vw = Number(viewportWidth) || 0
  // Narrow viewports: do not force classic desktop rail widths.
  if (vw > 0 && vw < 900) return null

  const tier = resolveClassicSidebarTiers(vw > 0 ? vw : 1440)
  const optMin = Number(options.minPx)
  const optMax = Number(options.maxPx)
  const minPx =
    Number.isFinite(optMin) && optMin > 0 ? optMin : tier.minPx || CLASSIC_SIDEBAR_MIN_PX
  const maxPx =
    Number.isFinite(optMax) && optMax > 0 ? optMax : tier.maxPx || CLASSIC_SIDEBAR_MAX_PX
  const lo = Math.min(minPx, maxPx)
  const hi = Math.max(minPx, maxPx)

  if (vw <= 0) return Math.min(hi, Math.max(lo, 410))

  const preferred = Math.round(vw * (tier.ratio || 0.24))
  return Math.min(hi, Math.max(lo, preferred))
}

export function shouldUseRightRailFloatPlacement({ occupied, floatEnabled = true } = {}) {
  return !!occupied && floatEnabled !== false
}

function detectLiveChatOccupancy(doc, getComputedStyleImpl) {
  // Live chat sits in #secondary (#chat-container > ytd-live-chat-frame#chat).
  // Treat a large visible host as right-rail occupancy (same class as playlist).
  if (!doc || typeof doc.querySelector !== 'function') return false

  const candidates = [
    doc.querySelector('ytd-live-chat-frame#chat'),
    doc.querySelector('#chat-container ytd-live-chat-frame'),
    doc.querySelector('#secondary ytd-live-chat-frame'),
    doc.querySelector('#secondary-inner ytd-live-chat-frame'),
    doc.querySelector('ytd-live-chat-frame'),
    doc.querySelector('#chat-container'),
  ].filter(Boolean)

  const seen = []
  for (const el of candidates) {
    if (!el || seen.includes(el)) continue
    seen.push(el)

    if (el.hasAttribute && el.hasAttribute('hidden')) continue
    try {
      const collapsed = el.getAttribute && el.getAttribute('collapsed')
      if (collapsed === 'true') continue
    } catch {
      // ignore
    }
    if (!isElementVisible(el, getComputedStyleImpl)) continue
    try {
      const rect = el.getBoundingClientRect()
      if (!isLargeRightRailRect(rect, doc)) continue
    } catch {
      continue
    }
    return true
  }
  return false
}

function detectLiveStreamOccupancy(doc, href, getComputedStyleImpl) {
  // Strategy occupancy: in-progress live should default-minimize even without chat.
  try {
    return isYouTubeLiveNow(doc, {
      href: href || '',
      getComputedStyleImpl,
      requireStrongSignal: true,
    })
  } catch {
    return false
  }
}

function detectPanelVideoOverlap(doc) {
  try {
    const card = doc.querySelector(
      'section.glarity--custom__summary.glarity--chatgpt--youtube, section.glarity--custom__summary',
    )
    const player = doc.querySelector('#movie_player, ytd-player, #player')
    if (!card || !player) return false
    if (card.classList && card.classList.contains('glarity--minimized')) return false
    const cr = card.getBoundingClientRect()
    const pr = player.getBoundingClientRect()
    if (!cr || !pr || cr.width < 80 || cr.height < 80) return false
    const overlapX = Math.max(0, Math.min(cr.right, pr.right) - Math.max(cr.left, pr.left))
    const overlapY = Math.max(0, Math.min(cr.bottom, pr.bottom) - Math.max(cr.top, pr.top))
    const overlapArea = overlapX * overlapY
    const cardArea = cr.width * cr.height
    // If a large part of our panel sits over the video, treat as conflict.
    if (overlapArea > cardArea * 0.25 && overlapArea > 12000) return true
    // Or panel center is inside the video rect.
    const cx = cr.left + cr.width / 2
    const cy = cr.top + cr.height / 2
    if (cx >= pr.left && cx <= pr.right && cy >= pr.top && cy <= pr.bottom && cr.width > 120) return true
  } catch {
    return false
  }
  return false
}

export function detectRightRailOccupancy(doc, href = '', options = {}) {
  const getComputedStyleImpl = options.getComputedStyleImpl
  const reasons = []

  if (!doc || typeof doc.querySelector !== 'function') {
    return { occupied: false, reasons }
  }

  // Only treat playlist as occupying when the playlist panel is actually visible.
  // YouTube keeps list= in the URL even after the user closes the playlist side panel.
  if (detectPlaylistOccupancy(doc, href, getComputedStyleImpl)) {
    reasons.push('playlist')
  }

  if (detectLiveChatOccupancy(doc, getComputedStyleImpl)) {
    reasons.push('live_chat')
  }

  if (detectLiveStreamOccupancy(doc, href, getComputedStyleImpl)) {
    reasons.push('live_stream')
  }

  if (detectEngagementOccupancy(doc, getComputedStyleImpl)) {
    reasons.push('engagement_panel')
  }

  if (detectNativeSummaryOccupancy(doc, getComputedStyleImpl)) {
    reasons.push('native_summary')
  }

  if (detectSideRailToggleOccupancy(doc, getComputedStyleImpl)) {
    reasons.push('side_rail_toggle')
  }

  if (detectCommentsDrawerOccupancy(doc, getComputedStyleImpl)) {
    reasons.push('comments_panel')
  }

  if (detectWatchFlexyPanelOccupancy(doc)) {
    reasons.push('watch_flexy_panel')
  }

  // Last-resort geometry: large non-youtulong right-rail panel (comments drawer variants).
  if (reasons.length === 0) {
    try {
      const secondary = doc.querySelector('#secondary, #panels, ytd-watch-flexy #columns')
      if (secondary) {
        const kids = toArray(
          secondary.querySelectorAll(
            'ytd-engagement-panel-section-list-renderer, ytd-playlist-panel-renderer, ytd-live-chat-frame, #chat-container, ytd-comments, #comments, ytd-expander, ytd-structured-description-content-renderer',
          ),
        )
        for (const kid of kids) {
          if (kid.closest && kid.closest('section.glarity--custom__summary')) continue
          if (!isElementVisible(kid, getComputedStyleImpl)) continue
          const rect = kid.getBoundingClientRect()
          if (isLargeRightRailRect(rect, doc)) {
            reasons.push('right_rail_drawer')
            break
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // If our expanded panel already overlaps the player, treat as occupancy conflict.
  if (reasons.length === 0 && detectPanelVideoOverlap(doc)) {
    reasons.push('panel_video_overlap')
  }

  const unique = []
  for (const reason of reasons) {
    if (!unique.includes(reason)) unique.push(reason)
  }

  return {
    occupied: unique.length > 0,
    reasons: unique,
  }
}

export function transitionRightRailPanelMode(prev, event) {
  const state = {
    occupied: !!(prev && prev.occupied),
    mode: (prev && prev.mode) || PANEL_MODE.EXPANDED_FULL,
  }
  const type = event && event.type

  if (type === 'reset') {
    return { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
  }

  if (type === 'occupancy') {
    const occupied = !!event.occupied
    if (occupied && !state.occupied) {
      return { occupied: true, mode: PANEL_MODE.MINIMIZED_AUTO }
    }
    if (!occupied && state.occupied) {
      // Leaving occupied rail: restore only auto-minimized panels.
      // Keep explicit manual minimize preference.
      if (state.mode === PANEL_MODE.MINIMIZED_MANUAL) {
        return { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL }
      }
      return { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
    }
    // Still free: never stick on minimized_auto / limited (odd/even free+min bug).
    if (!occupied) {
      if (state.mode === PANEL_MODE.MINIMIZED_MANUAL) {
        return { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL }
      }
      if (
        state.mode === PANEL_MODE.MINIMIZED_AUTO ||
        state.mode === PANEL_MODE.EXPANDED_LIMITED
      ) {
        return { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
      }
      return { occupied: false, mode: state.mode || PANEL_MODE.EXPANDED_FULL }
    }
    // Still occupied: collapse full expand into auto-min; keep limited/manual/auto.
    if (state.mode === PANEL_MODE.EXPANDED_FULL) {
      return { occupied: true, mode: PANEL_MODE.MINIMIZED_AUTO }
    }
    return { occupied: true, mode: state.mode }
  }

  if (type === 'user_expand') {
    if (state.occupied) {
      return { occupied: true, mode: PANEL_MODE.EXPANDED_LIMITED }
    }
    return { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
  }

  if (type === 'user_minimize') {
    if (state.occupied) {
      return { occupied: true, mode: PANEL_MODE.MINIMIZED_MANUAL }
    }
    return { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL }
  }

  return state
}

export function shouldExpandPanel(mode) {
  return mode === PANEL_MODE.EXPANDED_FULL || mode === PANEL_MODE.EXPANDED_LIMITED
}

export function shouldLimitPanelHeight(mode) {
  return mode === PANEL_MODE.EXPANDED_LIMITED
}

export function resolveLimitedHeightPx(playerHeight, limitedHeight = DEFAULT_LIMITED_HEIGHT_PX) {
  const playerH = Number(playerHeight) || 0
  const limit = Number(limitedHeight) || DEFAULT_LIMITED_HEIGHT_PX
  if (playerH > 0) return Math.min(limit, playerH)
  return limit
}

export function syncRightRailCardClasses(card, { occupied, mode } = {}) {
  if (!card || !card.classList) return { expanded: true, limited: false, occupied: false }

  if (occupied) card.classList.add(RIGHT_RAIL_OCCUPIED_CLASS)
  else card.classList.remove(RIGHT_RAIL_OCCUPIED_CLASS)

  if (shouldLimitPanelHeight(mode)) card.classList.add(HEIGHT_LIMITED_CLASS)
  else card.classList.remove(HEIGHT_LIMITED_CLASS)

  return {
    expanded: shouldExpandPanel(mode),
    limited: shouldLimitPanelHeight(mode),
    occupied: !!occupied,
  }
}

export function createRightRailOccupancyController(options = {}) {
  const debounceMs = options.debounceMs ?? OCCUPANCY_DEBOUNCE_MS
  const enabled = options.enabled !== false
  let state = { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
  let timer = null
  let lastEmittedKey = ''

  function emit(next, meta = {}) {
    state = next
    const force = !!(meta && meta.force)
    const key = `${next.occupied}|${next.mode}|${(meta.reasons || []).join(',')}`
    if (!force && key === lastEmittedKey) return state
    lastEmittedKey = key
    if (typeof options.onChange === 'function') {
      options.onChange({
        occupied: next.occupied,
        mode: next.mode,
        reasons: meta.reasons || [],
        expanded: shouldExpandPanel(next.mode),
        limited: shouldLimitPanelHeight(next.mode),
        force,
      })
    }
    return state
  }

  return {
    getState: () => ({ ...state }),
    isEnabled: () => enabled,
    reset() {
      lastEmittedKey = ''
      return emit(transitionRightRailPanelMode(state, { type: 'reset' }))
    },
    userExpand() {
      return emit(transitionRightRailPanelMode(state, { type: 'user_expand' }))
    },
    userMinimize() {
      return emit(transitionRightRailPanelMode(state, { type: 'user_minimize' }))
    },
    evaluate(doc, href, evaluateOptions = {}) {
      if (!enabled) return state
      const snapshot = detectRightRailOccupancy(doc, href, {
        getComputedStyleImpl: options.getComputedStyleImpl,
      })
      const next = transitionRightRailPanelMode(state, {
        type: 'occupancy',
        occupied: !!snapshot.occupied,
      })
      const force = !!(evaluateOptions && evaluateOptions.force)
      return emit(next, { reasons: snapshot.reasons || [], force })
    },
    reapply() {
      if (!enabled) return state
      return emit(
        { ...state },
        {
          reasons: (options.getLastReasons && options.getLastReasons()) || [],
          force: true,
        },
      )
    },
    evaluateDebounced(doc, href) {
      if (!enabled) return state
      if (timer) clearTimeout(timer)
      const self = this
      timer = setTimeout(() => {
        timer = null
        self.evaluate(doc, href)
      }, debounceMs)
      return state
    },
    dispose() {
      if (timer) clearTimeout(timer)
      timer = null
    },
  }
}
