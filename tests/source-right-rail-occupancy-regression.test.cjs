const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const moduleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'cache', 'right-rail-occupancy.js'),
).href

async function load() {
  return import(moduleUrl)
}

function el(tag, attrs = {}, rect = { width: 300, height: 400, left: 900, top: 80 }) {
  const node = {
    tagName: String(tag || 'DIV').toUpperCase(),
    attrs: { ...attrs },
    children: [],
    style: {},
    ownerDocument: {
      defaultView: { innerWidth: 1400, innerHeight: 900 },
    },
    getAttribute(name) {
      return this.attrs[name] ?? null
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name)
    },
    getBoundingClientRect() {
      const left = rect.left ?? 900
      const top = rect.top ?? 80
      return {
        width: rect.width,
        height: rect.height,
        top,
        left,
        right: left + rect.width,
        bottom: top + rect.height,
      }
    },
  }
  return node
}

function createDoc(nodesBySelector) {
  return {
    defaultView: { innerWidth: 1400, innerHeight: 900 },
    querySelector(selector) {
      if (nodesBySelector[selector]) return nodesBySelector[selector]
      // allow tag-only queries used by broader engagement scan
      for (const key of Object.keys(nodesBySelector)) {
        if (key.startsWith(selector) || selector.includes('engagement-panel')) {
          const v = nodesBySelector[key]
          if (v) return Array.isArray(v) ? v[0] : v
        }
      }
      return null
    },
    querySelectorAll(selector) {
      if (nodesBySelector[selector]) {
        const value = nodesBySelector[selector]
        return Array.isArray(value) ? value : [value]
      }
      const out = []
      for (const key of Object.keys(nodesBySelector)) {
        if (
          selector.includes('engagement-panel') &&
          String(key).includes('engagement-panel')
        ) {
          const v = nodesBySelector[key]
          if (Array.isArray(v)) out.push(...v)
          else if (v) out.push(v)
        }
      }
      return out
    },
  }
}

test('detectRightRailOccupancy reports free when no playlist or engagement panel is present', async () => {
  const { detectRightRailOccupancy } = await load()
  const doc = createDoc({})
  assert.deepEqual(
    detectRightRailOccupancy(doc, 'https://www.youtube.com/watch?v=abc123'),
    { occupied: false, reasons: [] },
  )
})

test('detectRightRailOccupancy detects visible playlist with list param', async () => {
  const { detectRightRailOccupancy } = await load()
  const playlist = el('ytd-playlist-panel-renderer')
  const doc = createDoc({
    'ytd-playlist-panel-renderer': playlist,
  })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123&list=PLxxx',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('playlist'))
})

test('detectRightRailOccupancy detects expanded engagement panel', async () => {
  const { detectRightRailOccupancy } = await load()
  const panel = el('ytd-engagement-panel-section-list-renderer', {
    visibility: 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED',
  })
  const doc = createDoc({
    'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]': panel,
  })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('engagement_panel'))
})

test('transitionRightRailPanelMode auto-minimizes on occupancy and restores on free', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: true })
  assert.deepEqual(state, { occupied: true, mode: PANEL_MODE.MINIMIZED_AUTO })
  state = transitionRightRailPanelMode(state, { type: 'user_expand' })
  assert.deepEqual(state, { occupied: true, mode: PANEL_MODE.EXPANDED_LIMITED })
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: false })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.EXPANDED_FULL })
})

test('controller emits expanded/limited flags for UI consumers', async () => {
  const { createRightRailOccupancyController, PANEL_MODE } = await load()
  const events = []
  const controller = createRightRailOccupancyController({
    onChange: (detail) => events.push(detail),
  })

  const playlist = el('ytd-playlist-panel-renderer')
  const doc = createDoc({ 'ytd-playlist-panel-renderer': playlist })
  controller.evaluate(doc, 'https://www.youtube.com/watch?v=a&list=PL1')
  assert.equal(events.at(-1).expanded, false)
  assert.equal(events.at(-1).mode, PANEL_MODE.MINIMIZED_AUTO)

  controller.userExpand()
  assert.equal(events.at(-1).expanded, true)
  assert.equal(events.at(-1).limited, true)
  assert.equal(events.at(-1).mode, PANEL_MODE.EXPANDED_LIMITED)

  controller.evaluate(createDoc({}), 'https://www.youtube.com/watch?v=a')
  assert.equal(events.at(-1).expanded, true)
  assert.equal(events.at(-1).limited, false)
  assert.equal(events.at(-1).mode, PANEL_MODE.EXPANDED_FULL)
})


test('detectRightRailOccupancy does not treat list= URL alone as occupied after playlist panel is closed', async () => {
  const { detectRightRailOccupancy } = await load()
  const doc = createDoc({})
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123&list=PLxxx',
  )
  assert.equal(result.occupied, false)
  assert.deepEqual(result.reasons, [])
})

test('detectRightRailOccupancy still detects a large visible playlist panel', async () => {
  const { detectRightRailOccupancy } = await load()
  const playlist = el('ytd-playlist-panel-renderer', {}, { width: 400, height: 500 })
  const doc = createDoc({ 'ytd-playlist-panel-renderer': playlist })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123&list=PLxxx',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('playlist'))
})


test('detectRightRailOccupancy ignores tiny/offscreen playlist shells', async () => {
  const { detectRightRailOccupancy } = await load()
  const playlist = el('ytd-playlist-panel-renderer', {}, { width: 40, height: 40 })
  const doc = createDoc({ 'ytd-playlist-panel-renderer': playlist })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123&list=PLxxx',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, false)
})


test('detectRightRailOccupancy detects comments drawer on the right rail', async () => {
  const { detectRightRailOccupancy } = await load()
  const comments = el('ytd-comments', {}, { width: 400, height: 600, left: 980, top: 80 })
  const doc = createDoc({
    'ytd-comments': comments,
    '#comments': comments,
  })
  // Make querySelector for secondary paths work
  doc.querySelector = (selector) => {
    if (selector === 'ytd-comments' || selector === '#comments') return comments
    if (selector === '#secondary ytd-comments' || selector === '#secondary #comments') return comments
    if (selector === '#panels ytd-comments') return null
    return null
  }
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('comments_panel'))
})

test('detectRightRailOccupancy treats numeric visibility=1 engagement panel as open', async () => {
  const { detectRightRailOccupancy } = await load()
  const panel = el('ytd-engagement-panel-section-list-renderer', {
    visibility: '1',
    'target-id': 'engagement-panel-comments-section',
  })
  const doc = createDoc({
    'ytd-engagement-panel-section-list-renderer': panel,
  })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(
    result.reasons.includes('engagement_panel') ||
      result.reasons.includes('native_summary') ||
      result.reasons.includes('comments_panel'),
  )
})

test('detectRightRailOccupancy detects watch-flexy panel-id comments', async () => {
  const { detectRightRailOccupancy } = await load()
  const flexy = el('ytd-watch-flexy', { 'panel-id': 'engagement-panel-comments-section' }, { width: 1400, height: 900, left: 0, top: 0 })
  const doc = createDoc({
    'ytd-watch-flexy': flexy,
  })
  // createDoc querySelector needs exact match for ytd-watch-flexy
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('watch_flexy_panel'))
})

test('detectRightRailOccupancy detects panel-video overlap conflict', async () => {
  const { detectRightRailOccupancy } = await load()
  const card = el(
    'section',
    {},
    { width: 360, height: 400, left: 120, top: 80 },
  )
  card.classList = { contains: () => false }
  const player = el(
    'div',
    {},
    { width: 800, height: 450, left: 40, top: 40 },
  )
  const doc = {
    defaultView: { innerWidth: 1400, innerHeight: 900 },
    querySelector(selector) {
      const s = String(selector || '')
      if (s.includes('glarity--custom__summary')) return card
      if (s.includes('movie_player') || s.includes('ytd-player') || s === '#player') return player
      return null
    },
    querySelectorAll() {
      return []
    },
  }
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('panel_video_overlap'))
})

test('detectRightRailOccupancy ignores left-column below-video comments', async () => {
  const { detectRightRailOccupancy } = await load()
  const comments = el('ytd-comments', {}, { width: 700, height: 500, left: 40, top: 520 })
  const doc = {
    defaultView: { innerWidth: 1400, innerHeight: 900 },
    querySelector(selector) {
      if (
        selector === 'ytd-comments' ||
        selector === '#comments' ||
        selector === '#secondary ytd-comments' ||
        selector === '#secondary #comments' ||
        selector === '#panels ytd-comments'
      ) {
        // only below-video / left comments for generic selectors
        if (selector.startsWith('#secondary') || selector.startsWith('#panels')) return null
        return comments
      }
      return null
    },
    querySelectorAll() {
      return []
    },
  }
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, false)
})


test('transition keeps manual minimize while free and on free re-eval', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
  state = transitionRightRailPanelMode(state, { type: 'user_minimize' })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL })
  // free occupancy re-eval must not expand
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: false })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL })
})

test('transition restores expanded only from auto-minimize when rail frees', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: false, mode: PANEL_MODE.EXPANDED_FULL }
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: true })
  assert.equal(state.mode, PANEL_MODE.MINIMIZED_AUTO)
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: false })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.EXPANDED_FULL })
})

test('transition preserves manual minimize after occupied rail closes', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: true, mode: PANEL_MODE.MINIMIZED_AUTO }
  state = transitionRightRailPanelMode(state, { type: 'user_minimize' })
  assert.equal(state.mode, PANEL_MODE.MINIMIZED_MANUAL)
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: false })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL })
})

test('detectRightRailOccupancy detects pressed side-rail Description toggle', async () => {
  const { detectRightRailOccupancy } = await load()
  const btn = el('button', { 'aria-label': 'Description', 'aria-pressed': 'true' }, { width: 48, height: 64, left: 1200, top: 68 })
  const host = el('toggle-button-view-model', {}, { width: 48, height: 64, left: 1200, top: 68 })
  host.querySelector = (sel) => (String(sel).includes('button') ? btn : null)
  host.matches = () => false
  btn.matches = (sel) => String(sel).includes('button')
  const doc = createDoc({
    'toggle-button-view-model': host,
  })
  // Ensure querySelectorAll returns host for broad selector used by detector.
  const originalAll = doc.querySelectorAll.bind(doc)
  doc.querySelectorAll = (selector) => {
    if (String(selector).includes('toggle-button-view-model')) return [host]
    return originalAll(selector)
  }
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('side_rail_toggle'))
})

test('detectRightRailOccupancy tags native_summary only for structured-description panel', async () => {
  const { detectRightRailOccupancy } = await load()
  const panel = el(
    'ytd-engagement-panel-section-list-renderer',
    {
      visibility: 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED',
      'target-id': 'engagement-panel-structured-description',
    },
    { width: 400, height: 600, left: 980, top: 80 },
  )
  const doc = createDoc({
    'ytd-engagement-panel-section-list-renderer': panel,
  })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=abc123',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('native_summary') || result.reasons.includes('engagement_panel'))
  assert.ok(result.reasons.includes('native_summary'))
})

test('resolveClassicSidebarWidthPx uses multi-display tiers', async () => {
  const { resolveClassicSidebarWidthPx, resolveClassicSidebarFloorPx } = await load()
  assert.equal(resolveClassicSidebarWidthPx(800), null)
  // Plan B: mid laptop recede; >=1680 keeps Plan A
  assert.equal(resolveClassicSidebarFloorPx(1200), 365)
  assert.equal(resolveClassicSidebarFloorPx(1300), 380)
  assert.equal(resolveClassicSidebarFloorPx(1500), 380)
  // 1280–1439: 0.26*1400=364 -> min 380
  assert.equal(resolveClassicSidebarWidthPx(1400), 380)
  assert.equal(resolveClassicSidebarWidthPx(1280), 380)
  // <1280: 0.28*1200=336 -> min 365
  assert.equal(resolveClassicSidebarWidthPx(1200), 365)
  // 1440–1679 mid
  const mid = resolveClassicSidebarWidthPx(1600)
  assert.equal(mid, 400)
  assert.ok(mid >= 380 && mid <= 475, `1600 -> ${mid}`)
  // Plan A unchanged on external-display widths
  assert.equal(resolveClassicSidebarWidthPx(1920), Math.round(1920 * 0.24))
  // 2K 2560: 0.22*2560=563
  assert.equal(resolveClassicSidebarWidthPx(2560), Math.round(2560 * 0.22))
  assert.ok(resolveClassicSidebarWidthPx(2560) >= 480 && resolveClassicSidebarWidthPx(2560) <= 600)
  // 4K
  assert.equal(resolveClassicSidebarWidthPx(3840), 640)
  assert.equal(resolveClassicSidebarWidthPx(2560, { minPx: 400, maxPx: 450 }), 450)
})

test('shouldUseRightRailFloatPlacement only when occupied and enabled', async () => {
  const { shouldUseRightRailFloatPlacement } = await load()
  assert.equal(shouldUseRightRailFloatPlacement({ occupied: true }), true)
  assert.equal(shouldUseRightRailFloatPlacement({ occupied: false }), false)
  assert.equal(shouldUseRightRailFloatPlacement({ occupied: true, floatEnabled: false }), false)
})

test('free re-eval corrects stuck minimized_auto to expanded_full', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: false, mode: PANEL_MODE.MINIMIZED_AUTO }
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: false })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.EXPANDED_FULL })
})

test('free re-eval keeps minimized_manual', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL }
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: false })
  assert.deepEqual(state, { occupied: false, mode: PANEL_MODE.MINIMIZED_MANUAL })
})

test('still-occupied full expand collapses to minimized_auto', async () => {
  const { transitionRightRailPanelMode, PANEL_MODE } = await load()
  let state = { occupied: true, mode: PANEL_MODE.EXPANDED_FULL }
  state = transitionRightRailPanelMode(state, { type: 'occupancy', occupied: true })
  assert.deepEqual(state, { occupied: true, mode: PANEL_MODE.MINIMIZED_AUTO })
})

test('detectRightRailOccupancy detects visible live chat frame on the right rail', async () => {
  const { detectRightRailOccupancy } = await load()
  const chat = el(
    'ytd-live-chat-frame',
    { id: 'chat' },
    { width: 364, height: 553, left: 1000, top: 80 },
  )
  const doc = createDoc({
    'ytd-live-chat-frame#chat': chat,
    'ytd-live-chat-frame': chat,
  })
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=x1SAZqOJ96g',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('live_chat'))
})

test('detectRightRailOccupancy ignores hidden or tiny live chat shells', async () => {
  const { detectRightRailOccupancy } = await load()
  const hidden = el(
    'ytd-live-chat-frame',
    { id: 'chat', hidden: '' },
    { width: 364, height: 553, left: 1000, top: 80 },
  )
  const tiny = el(
    'ytd-live-chat-frame',
    { id: 'chat' },
    { width: 40, height: 40, left: 1000, top: 80 },
  )
  const hiddenDoc = createDoc({
    'ytd-live-chat-frame#chat': hidden,
    'ytd-live-chat-frame': hidden,
  })
  const tinyDoc = createDoc({
    'ytd-live-chat-frame#chat': tiny,
    'ytd-live-chat-frame': tiny,
  })
  const style = { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) }
  assert.equal(
    detectRightRailOccupancy(hiddenDoc, 'https://www.youtube.com/watch?v=live1', style).occupied,
    false,
  )
  assert.equal(
    detectRightRailOccupancy(tinyDoc, 'https://www.youtube.com/watch?v=live1', style).occupied,
    false,
  )
})

test('live_chat occupancy maps to minimized_auto and allows limited expand (plan A)', async () => {
  const { createRightRailOccupancyController, PANEL_MODE, detectRightRailOccupancy } = await load()
  const chat = el(
    'ytd-live-chat-frame',
    { id: 'chat' },
    { width: 364, height: 553, left: 1000, top: 80 },
  )
  const doc = createDoc({
    'ytd-live-chat-frame#chat': chat,
    'ytd-live-chat-frame': chat,
  })
  const events = []
  const controller = createRightRailOccupancyController({
    onChange: (next) => events.push(next),
    getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
  })
  const snap = detectRightRailOccupancy(doc, 'https://www.youtube.com/watch?v=live1', {
    getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
  })
  assert.ok(snap.reasons.includes('live_chat'))
  controller.evaluate(doc, 'https://www.youtube.com/watch?v=live1')
  const afterOcc = controller.getState()
  assert.equal(afterOcc.occupied, true)
  assert.equal(afterOcc.mode, PANEL_MODE.MINIMIZED_AUTO)
  controller.userExpand()
  const afterExpand = controller.getState()
  assert.equal(afterExpand.occupied, true)
  assert.equal(afterExpand.mode, PANEL_MODE.EXPANDED_LIMITED)
  // free path restores auto-min panels
  const freeDoc = createDoc({})
  controller.evaluate(freeDoc, 'https://www.youtube.com/watch?v=live1')
  const afterFree = controller.getState()
  assert.equal(afterFree.occupied, false)
  assert.equal(afterFree.mode, PANEL_MODE.EXPANDED_FULL)
})



test('detectRightRailOccupancy marks live_stream from player live control', async () => {
  const { detectRightRailOccupancy } = await load()
  const badge = {
    className: 'ytp-live',
    classList: { contains: (v) => v === 'ytp-live' },
    getBoundingClientRect: () => ({ width: 40, height: 20, top: 10, left: 10, right: 50, bottom: 30 }),
  }
  const doc = {
    defaultView: { innerWidth: 1400, innerHeight: 900 },
    querySelector(selector) {
      const s = String(selector || '')
      if (s.includes('ytp-live') || s.includes('live-badge')) return badge
      return null
    },
    querySelectorAll() { return [] },
  }
  const result = detectRightRailOccupancy(
    doc,
    'https://www.youtube.com/watch?v=live1',
    { getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }) },
  )
  assert.equal(result.occupied, true)
  assert.ok(result.reasons.includes('live_stream'))
})

test('live_stream occupancy auto-minimizes and allows limited expand', async () => {
  const { createRightRailOccupancyController, PANEL_MODE, detectRightRailOccupancy } = await load()
  const badge = {
    className: 'ytp-live',
    classList: { contains: (v) => v === 'ytp-live' },
    getBoundingClientRect: () => ({ width: 40, height: 20, top: 10, left: 10, right: 50, bottom: 30 }),
  }
  const doc = {
    defaultView: { innerWidth: 1400, innerHeight: 900 },
    querySelector(selector) {
      const s = String(selector || '')
      if (s.includes('ytp-live') || s.includes('live-badge')) return badge
      return null
    },
    querySelectorAll() { return [] },
  }
  const controller = createRightRailOccupancyController({
    getComputedStyleImpl: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
  })
  controller.evaluate(doc, 'https://www.youtube.com/watch?v=live1')
  assert.equal(controller.getState().mode, PANEL_MODE.MINIMIZED_AUTO)
  controller.userExpand()
  assert.equal(controller.getState().mode, PANEL_MODE.EXPANDED_LIMITED)
  controller.evaluate(createDoc({}), 'https://www.youtube.com/watch?v=live1')
  assert.equal(controller.getState().mode, PANEL_MODE.EXPANDED_FULL)
})
