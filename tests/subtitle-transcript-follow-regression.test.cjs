const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const { pathToFileURL } = require('node:url')

const repoRoot = path.join(__dirname, '..')
const runtimeModuleUrl = pathToFileURL(
  path.join(repoRoot, 'src', 'subtitle', 'runtime.js'),
).href
const contentSource = fs.readFileSync(path.join(repoRoot, 'content-script.js'), 'utf8')
const styleSource = fs.readFileSync(path.join(repoRoot, 'content-script.css'), 'utf8')

async function loadRuntime() {
  return import(runtimeModuleUrl)
}

function sliceFrom(marker, endMarker, fallbackLength = 9000) {
  const start = contentSource.indexOf(marker)
  if (start < 0) return ''
  if (!endMarker) return contentSource.slice(start, start + fallbackLength)
  const end = contentSource.indexOf(endMarker, start + marker.length)
  return end > start ? contentSource.slice(start, end) : contentSource.slice(start, start + fallbackLength)
}

function sliceWithin(source, marker, endMarker, fallbackLength = 6000) {
  const start = source.indexOf(marker)
  if (start < 0) return ''
  if (!endMarker) return source.slice(start, start + fallbackLength)
  const end = source.indexOf(endMarker, start + marker.length)
  return end > start ? source.slice(start, end) : source.slice(start, start + fallbackLength)
}

test('subtitle runtime parses transcript timestamps for follow-current matching', async () => {
  const runtime = await loadRuntime()

  assert.equal(typeof runtime.parseTranscriptTimeToSeconds, 'function')
  assert.equal(runtime.parseTranscriptTimeToSeconds('00:07'), 7)
  assert.equal(runtime.parseTranscriptTimeToSeconds('1:02'), 62)
  assert.equal(runtime.parseTranscriptTimeToSeconds('01:02:03'), 3723)
  assert.equal(runtime.parseTranscriptTimeToSeconds(' 2:03 '), 123)
  assert.equal(runtime.parseTranscriptTimeToSeconds('1:70'), null)
  assert.equal(runtime.parseTranscriptTimeToSeconds('not-time'), null)
})

test('subtitle runtime resolves the active transcript row from current video time', async () => {
  const runtime = await loadRuntime()

  assert.equal(typeof runtime.resolveActiveTranscriptIndex, 'function')
  const rows = [
    { timeSeconds: 0 },
    { timeSeconds: 10 },
    { timeSeconds: 20 },
    { timeSeconds: 35 },
  ]

  assert.equal(runtime.resolveActiveTranscriptIndex(rows, -1), -1)
  assert.equal(runtime.resolveActiveTranscriptIndex(rows, 0.2), 0)
  assert.equal(runtime.resolveActiveTranscriptIndex(rows, 19.7), 2)
  assert.equal(runtime.resolveActiveTranscriptIndex(rows, 35.2), 3)
  assert.equal(runtime.resolveActiveTranscriptIndex(rows, 120), 3)
})

test('subtitle runtime blocks auto-follow while the user is reading manually', async () => {
  const runtime = await loadRuntime()

  assert.equal(typeof runtime.shouldAutoFollowTranscript, 'function')
  assert.equal(runtime.shouldAutoFollowTranscript({ following: true, nowMs: 1000, pausedUntilMs: 900 }), true)
  assert.equal(runtime.shouldAutoFollowTranscript({ following: true, nowMs: 1000, pausedUntilMs: 1500 }), false)
  assert.equal(runtime.shouldAutoFollowTranscript({ following: true, temporaryPaused: true, nowMs: 1000, pausedUntilMs: 0 }), false)
  assert.equal(runtime.shouldAutoFollowTranscript({ following: false, nowMs: 1000, pausedUntilMs: 0 }), false)
})

test('content script installs event-driven transcript follow without fixed polling', () => {
  const followSource = sliceFrom('__glarityTranscriptFollowRuntimeBound', '__glaritySummaryTimestampJumpBound')

  assert.match(followSource, /window\.__glarityTranscriptFollowRuntimeBound = true/)
  assert.match(followSource, /\.glarity--tabs-gpt--transcript/)
  assert.match(followSource, /\.glarity--transcript-scroll/)
  assert.match(followSource, /\.glarity--transcript/)
  assert.match(followSource, /\.transcript--time/)
  assert.match(followSource, /video\.currentTime/)
  assert.match(followSource, /addEventListener\("timeupdate"/)
  assert.match(followSource, /addEventListener\("seeked"/)
  assert.match(followSource, /addEventListener\("play"/)
  assert.match(followSource, /addEventListener\("scroll"/)
  assert.match(followSource, /glarity--transcript--active/)
  assert.match(followSource, /aria-current/)
  assert.match(followSource, /glarity--transcript-follow-resume/)
  assert.match(followSource, /data-glarity-transcript-follow-resume/)
  assert.match(followSource, /glarity--transcript-translation-status/)
  assert.match(followSource, /status\.nextSibling !== button/)
  assert.match(followSource, /status\.after\(button\)/)
  assert.doesNotMatch(followSource, /setInterval/)
})

test('content script coalesces subtitle translation render scheduling under follow DOM changes', () => {
  const schedulerSource = sliceWithin(
    contentSource,
    'window.glarityTranscriptRenderBilingual = () =>',
    'async function glarityTranscriptRenderBilingual()',
    1000,
  )

  assert.match(schedulerSource, /if \(renderTimer\) return/)
  assert.match(schedulerSource, /renderTimer = 0/)
  assert.doesNotMatch(schedulerSource, /clearTimeout\(renderTimer\)/)
})

test('content script treats manual transcript scroll as a temporary follow pause', () => {
  const followSource = sliceFrom('__glarityTranscriptFollowRuntimeBound', '__glaritySummaryTimestampJumpBound')
  const scrollHandler = sliceFrom('function handleTranscriptScroll()', 'function handleTranscriptVideoEvent()')

  assert.match(followSource, /temporaryPaused/)
  assert.match(followSource, /temporaryRestoreDelayMs\s*=\s*2000/)
  assert.match(followSource, /function pauseTranscriptFollowTemporarily/)
  assert.match(followSource, /addEventListener\("wheel"/)
  assert.match(followSource, /addEventListener\("touchstart"/)
  assert.match(followSource, /addEventListener\("mouseenter"/)
  assert.match(followSource, /addEventListener\("mouseleave"/)
  assert.match(followSource, /addEventListener\("pointerdown"/)
  assert.match(followSource, /resumeTemporaryTranscriptFollow\(true\)/)
  assert.match(scrollHandler, /pauseTranscriptFollowTemporarily\(\)/)
  assert.doesNotMatch(scrollHandler, /following\s*=\s*false/)
})

test('content script does not keep pulling oversized active transcript rows back into place', () => {
  const followSource = sliceFrom('__glarityTranscriptFollowRuntimeBound', '__glaritySummaryTimestampJumpBound')
  const visibilityHelper = sliceWithin(followSource, 'function isRowVisible', 'function scrollToActiveRow')

  assert.match(visibilityHelper, /rowRect\.height > scrollRect\.height - 48/)
  assert.match(visibilityHelper, /rowRect\.bottom > scrollRect\.top \+ 24/)
  assert.match(visibilityHelper, /rowRect\.top < scrollRect\.bottom - 24/)
  assert.ok(
    visibilityHelper.indexOf('rowRect.height > scrollRect.height - 48')
      < visibilityHelper.indexOf('rowRect.bottom <= scrollRect.bottom - 24'),
  )
})

test('content script keeps explicit transcript follow pause from auto-resuming', () => {
  const followSource = sliceFrom('__glarityTranscriptFollowRuntimeBound', '__glaritySummaryTimestampJumpBound')
  const resumeHandler = sliceWithin(followSource, 'function resumeTemporaryTranscriptFollow', 'function scheduleTranscriptFollowSync')
  const clickHandler = sliceWithin(followSource, 'document.addEventListener("click"', 'document.addEventListener("pointerdown"')

  assert.match(resumeHandler, /if \(!following \|\| !temporaryPaused\) return/)
  assert.match(resumeHandler, /temporaryPaused\s*=\s*false/)
  assert.match(clickHandler, /temporaryPaused\s*=\s*false/)
  assert.match(clickHandler, /pausedUntilMs = following \? 0 : Date\.now\(\) \+ userPauseMs/)
})

test('content script reads the real Q12 transcript time button when time class is absent', () => {
  const followSource = sliceFrom('__glarityTranscriptFollowRuntimeBound', '__glaritySummaryTimestampJumpBound')

  assert.match(
    contentSource,
    /className:"glarity--transcript"[\s\S]{0,240}I0,\{type:"primary",size:"small"[\s\S]{0,120}children:u/,
  )
  assert.match(
    followSource,
    /row\.querySelector\("\.transcript--time"\) \|\| row\.querySelector\("button"\) \|\| row\.firstElementChild/,
  )
})

test('transcript follow styles are scoped to the Sub tab', () => {
  const followSource = sliceFrom('__glarityTranscriptFollowRuntimeBound', '__glaritySummaryTimestampJumpBound')

  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.glarity--transcript--active/)
  assert.match(styleSource, /\.glarity--tabs-gpt--transcript \.glarity--transcript-follow-resume/)
  assert.doesNotMatch(styleSource, /\.glarity--tabs-gpt--summary \.glarity--transcript--active/)
  assert.doesNotMatch(styleSource, /box-shadow:inset 3px 0 0/)
  assert.doesNotMatch(followSource, /box-shadow:inset 3px 0 0/)
  assert.doesNotMatch(styleSource, /\.glarity--transcript-follow-resume\{[^}]*float:right/)
  assert.doesNotMatch(followSource, /\.glarity--transcript-follow-resume\{[^}]*float:right/)
  assert.match(styleSource, /\.glarity--transcript-follow-resume\{[^}]*width:max-content/)
  assert.match(followSource, /\.glarity--transcript-follow-resume\{[^}]*width:max-content/)
  assert.match(styleSource, /\.glarity--transcript-scroll:has\(\.glarity--transcript-translation-status\) \.glarity--transcript-follow-resume\{[^}]*top:6px;[^}]*margin:-43px 10px 18px auto/)
  assert.match(followSource, /\.glarity--transcript-scroll:has\(\.glarity--transcript-translation-status\) \.glarity--transcript-follow-resume\{[^}]*top:6px;[^}]*margin:-43px 10px 18px auto/)
})
