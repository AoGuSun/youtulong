const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const contentScript = fs.readFileSync(path.join(__dirname, '..', 'content-script.js'), 'utf8')
const cachePage = fs.readFileSync(path.join(__dirname, '..', 'youtulong-cache-page.js'), 'utf8')
const runtime = fs.readFileSync(path.join(__dirname, '..', 'src', 'cache', 'runtime.js'), 'utf8')
const css = fs.readFileSync(path.join(__dirname, '..', 'content-script.css'), 'utf8')

test('cache page installs a right-rail occupancy watcher for youtube watch pages', () => {
  assert.match(cachePage, /function initRightRailOccupancyWatcher\(/)
  assert.match(cachePage, /function evaluateRightRailOccupancyNow\(/)
  assert.match(cachePage, /glarity:right-rail-occupancy/)
  assert.match(cachePage, /initRightRailOccupancyWatcher\(\)/)
  assert.match(cachePage, /preemptMinimizeForOpeningRail/)
  assert.match(cachePage, /onPotentialNativeSummaryClick/)
})

test('content-script qza listens for right-rail occupancy and drives expand state', () => {
  assert.match(contentScript, /glarity:right-rail-occupancy/)
  assert.match(contentScript, /glarityQzaRightRailOccupiedRef/)
  assert.match(
    contentScript,
    /typeof _1\.expanded=="boolean"/,
  )
  assert.match(contentScript, /glarityQzaExpandSkipUserToggleRef/)
  assert.match(contentScript, /d1\(glarityNextExpanded\)/)
  assert.match(contentScript, /glarity--height-limited/)
  assert.match(contentScript, /glarity:right-rail-user-toggle/)
  assert.match(cachePage, /glarity:right-rail-user-toggle/)
})

test('runtime bridge re-exports right-rail occupancy helpers', () => {
  assert.match(runtime, /from '\.\/right-rail-occupancy\.js'/)
  assert.match(runtime, /glarity--height-limited/)
})

test('styles constrain youtube panel width/height while right rail is occupied or limited', () => {
  assert.match(css, /\.glarity--right-rail-occupied/)
  assert.match(css, /\.glarity--height-limited/)
  assert.match(contentScript, /glarity--right-rail-occupied/)
  assert.match(
    contentScript,
    /section\.glarity--custom__summary\.glarity--minimized[\s\S]*glarity--height-limited/,
  )
})


test('manifest exposes right-rail occupancy module for runtime import', () => {
  const manifest = fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8')
  assert.match(manifest, /src\/cache\/right-rail-occupancy\.js/)
})


test('cache page detects comments drawer and prefers source occupancy detector', () => {
  assert.match(cachePage, /function detectRightRailOccupancyNow\(/)
  assert.match(cachePage, /comments_panel/)
  assert.match(cachePage, /watch_flexy_panel/)
  assert.match(cachePage, /panel_video_overlap/)
  assert.match(cachePage, /restore comments/)
  assert.match(cachePage, /runtime\.detectRightRailOccupancy/)
  assert.match(cachePage, /detectRightRailOccupancyNow\(document, location\.href\)/)
})


test('manual minimize is not clobbered by free-path occupancy re-eval', () => {
  // free path must go through controller.evaluate, not controller.reset + force expand
  assert.doesNotMatch(
    cachePage,
    /if \(!snap\.occupied\) \{[\s\S]*controller\.reset\(\)[\s\S]*expanded: true[\s\S]*remove\('glarity--minimized'\)/,
  )
  assert.match(cachePage, /controller\.evaluate\(document, location\.href, \{ force: true \}\)/)
  // publish must honor expanded=false even when free
  assert.match(cachePage, /Do NOT force-expand merely because the rail is free/)
  // content-script always notifies user toggle (free + occupied)
  assert.match(contentScript, /dispatchEvent\(new CustomEvent\("glarity:right-rail-user-toggle"/)
  assert.doesNotMatch(
    contentScript,
    /if\(glarityQzaRightRailOccupiedRef\.current\)window\.dispatchEvent\(new CustomEvent\("glarity:right-rail-user-toggle"/,
  )
})

test('cache page restores classic right-rail width and watches side-rail toggle pressed state', () => {
  assert.match(cachePage, /function applyClassicRightRailLayout\(/)
  assert.match(cachePage, /function clearClassicRightRailLayout\(/)
  assert.match(cachePage, /glarity--classic-right-rail/)
  assert.match(cachePage, /__glarityClassicRightRailWidthEnabled/)
  assert.match(cachePage, /side_rail_toggle/)
  assert.match(cachePage, /aria-pressed/)
  assert.match(cachePage, /let forceRecheck = false/)
  assert.match(cachePage, /never force re-eval just because youtulong class/)
})

test('runtime re-exports classic sidebar width helper', () => {
  assert.match(runtime, /resolveClassicSidebarWidthPx/)
  assert.match(runtime, /CLASSIC_RIGHT_RAIL_HTML_CLASS/)
})

test('cache page floats occupied right-rail panel and exposes float flag', () => {
  assert.match(cachePage, /function applyRightRailFloatPlacement\(/)
  assert.match(cachePage, /function clearRightRailFloatPlacement\(/)
  assert.match(cachePage, /glarity--right-rail-float/)
  assert.match(cachePage, /__glarityRightRailFloatEnabled/)
  assert.match(cachePage, /payload\.float/)
  assert.match(css, /glarity--right-rail-float/)
  assert.match(css, /position:fixed!important/)
})

test('runtime re-exports right-rail float helper', () => {
  assert.match(runtime, /RIGHT_RAIL_FLOAT_CLASS/)
  assert.match(runtime, /shouldUseRightRailFloatPlacement/)
})

test('cache page can hide native youtube summary chrome in classic free-rail mode', () => {
  assert.match(cachePage, /function isHideNativeSummaryEnabled\(/)
  assert.match(cachePage, /__glarityHideNativeSummaryEnabled/)
  assert.match(cachePage, /glarity--hide-native-summary/)
  assert.match(cachePage, /yt-side-rail-view-model/)
  assert.match(cachePage, /engagement-panel-structured-description/)
  // Default coexistence: hide is opt-in (explicit true), not default on.
  assert.match(
    cachePage,
    /if \(window\.__glarityHideNativeSummaryEnabled === true\) return true/,
  )
  assert.match(cachePage, /return false;\s*\}\s*\n\s*const CLASSIC_RIGHT_RAIL_HTML_CLASS/)
})

test('description/comments close path avoids preempt bypass and filters post-close video overlap', () => {
  // F1: close click (currentlyOpen) rechecks without calling preempt first
  assert.match(cachePage, /const currentlyOpen = pressed === 'true' \|\| expandedAttr === 'true'/)
  assert.match(cachePage, /Closing Description\/Comments\/Ask: never preempt-minimize/)
  assert.match(cachePage, /markIgnorePanelVideoOverlap\(PANEL_VIDEO_OVERLAP_IGNORE_MS\)/)

  // F2: preempt goes through controller.evaluate (no bare publish-first path)
  assert.match(
    cachePage,
    /function preemptMinimizeForOpeningRail\([\s\S]*?Always drive through the controller[\s\S]*?controller\.evaluate\(document, location\.href, \{ force: true \}\)/,
  )

  // F3: lone panel_video_overlap ignored during cooldown
  assert.match(cachePage, /function filterRightRailOccupancySnapshot\(/)
  assert.match(cachePage, /_ignorePanelVideoOverlapUntil/)
  assert.match(
    cachePage,
    /reasons\.length === 1 &&\s*reasons\[0\] === 'panel_video_overlap'/,
  )
})

test('publish and close path fix free+min race invariants', () => {
  // Fix-4: free + minimized_auto coerced to expanded_full
  assert.match(cachePage, /free \+ minimized_auto \(or free limited\) is illegal/)
  assert.match(cachePage, /if \(payload\.mode === 'minimized_auto' \|\| payload\.mode === 'expanded_limited'\)/)
  // Fix-3: no cardTouched self-trigger
  assert.match(cachePage, /never force re-eval just because youtulong class/)
  assert.doesNotMatch(cachePage, /let cardTouched = false/)
  // Fix-5: longer post-close overlap ignore
  assert.match(cachePage, /PANEL_VIDEO_OVERLAP_IGNORE_MS = 600/)
  // Fix-2: user toggle ignores occupancy/native reasons
  assert.match(cachePage, /detail\.reason === 'occupancy' \|\| detail\.reason === 'native-side-rail'/)
  // Ask included in side-rail click labels for close cooldown
  assert.match(cachePage, /ask|提问/)
})

test('occupancy-driven expand sync does not sticky-manual via user-toggle', () => {
  // content-script: skip user-toggle when expand change came from occupancy
  assert.match(contentScript, /glarityQzaExpandSkipUserToggleRef/)
  assert.match(contentScript, /source:"youtulong-ui"/)
  // page: only youtulong-ui source may userMinimize/Expand
  assert.match(cachePage, /detail\.source !== 'youtulong-ui'/)
})

test('cache page uses multi-display classic sidebar tiers', () => {
  assert.match(cachePage, /Tiered classic secondary/)
  assert.doesNotMatch(
    cachePage,
    /resolveClassicSidebarWidthPx\(vw, \{ minPx: 380, maxPx: 420 \}\)/,
  )
  assert.match(cachePage, /vw < 3200/)
})

test('cache page detects live chat occupancy and skips chat-interior mutation spam', () => {
  assert.match(cachePage, /live_chat/)
  assert.match(cachePage, /ytd-live-chat-frame#chat/)
  assert.match(cachePage, /function isLiveChatHostNode\(/)
  assert.match(cachePage, /function isLiveChatInteriorOnlyMutations\(/)
  assert.match(cachePage, /isLiveChatInteriorOnlyMutations\(mutations\)\) return/)
  assert.match(cachePage, /#chat-container/)
})



test('cache page and occupancy source include live_stream strategy reason', () => {
  assert.match(cachePage, /live_stream/)
  assert.match(cachePage, /isYouTubeLivePage|isYouTubeLiveNow|ytp-live/)
  const occupancy = require('node:fs').readFileSync(
    require('node:path').join(__dirname, '..', 'src', 'cache', 'right-rail-occupancy.js'),
    'utf8',
  )
  assert.match(occupancy, /live_stream/)
  assert.match(occupancy, /detectLiveStreamOccupancy|isYouTubeLiveNow/)
})
