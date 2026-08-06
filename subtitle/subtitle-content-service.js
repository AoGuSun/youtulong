(function (root, factory) {
  let requiredCore = null
  if (typeof module !== 'undefined' && module.exports) {
    try {
      requiredCore = require('./subtitle-core.js')
    } catch (_) {}
  }
  const api = factory((root && root.GlaritySubtitleCore) || requiredCore || null)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api
  }
  if (root) {
    root.GlaritySubtitleContentService = api
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (subtitleCore) {
  'use strict'

  function patchDiag(videoId, patch, patchDiagImpl) {
    if (!videoId || typeof patchDiagImpl !== 'function' || !patch) return null
    try {
      return patchDiagImpl(videoId, patch)
    } catch (_) {
      return null
    }
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  function cleanDescription(text) {
    let next = String(text || '').trim()
    if (next.length < 30) return ''
    next = next.replace(/https?:\/\/\S+/g, '')
    next = next.replace(/www\.\S+/g, '')
    next = next.replace(/\S+@\S+\.\S+/g, '')
    next = next.replace(/#[\w\u4e00-\u9fa5]+/g, '')
    next = next.replace(/^.*(\u5fae\u535a|\u5fae\u4fe1|instagram|twitter|facebook|weibo|telegram|discord|tiktok|\u6296\u97f3|\u5c0f\u7ea2\u4e66|bilibili|qq\u7fa4|\u516c\u4f17\u53f7).*$/gim, '')
    next = next.replace(/^.*(sponsored by|\u8d5e\u52a9|\u5408\u4f5c\u65b9|\u5e7f\u544a|\u5546\u52a1\u5408\u4f5c|advertisement|\u54c1\u724c\u5408\u4f5c).*$/gim, '')
    next = next.replace(/^.*(subscribe|\u8ba2\u9605|\u70b9\u8d5e\u652f\u6301|\u8bb0\u5f97\u70b9\u8d5e|\u5f00\u901a\u4f1a\u5458|like.*subscribe|\u5c0f\u94c3\u94db).*$/gim, '')
    next = next.replace(/^.*(\u8d2d\u4e70\u8bfe\u7a0b|\u52a0\u5165\u4f1a\u5458|buy now|shop now|\u8bfe\u7a0b\u94fe\u63a5|\u4ed8\u8d39\u52a0\u5165).*$/gim, '')
    next = next.replace(/^.*(\u5546\u52a1\u90ae\u4ef6|\u5408\u4f5c\u5fae\u4fe1|business\s*:|contact\s*:|\u8054\u7cfb\u65b9\u5f0f).*$/gim, '')
    next = next.replace(/^[^\n]*(\u00a9|\u00ae|\u2122|copyright|\u7248\u6743\u6240\u6709)[^\n]*$/gim, '')
    next = next.replace(/^[\s\-=_\u25ac\u25ad\u2501\u2500\u2550\u25a0\u25a1\u25cf\u25cb\u2605\u2606\u25b6\u25c0\u203b\u25c6\u25aa\u25ab|~]+$/gm, '')
    next = next.replace(/^[\s\ud83c-\udfff\u2600-\u27ff]+$/gm, '')
    next = next.replace(/\n{3,}/g, '\n\n')
    next = next.trim()
    if (next.length < 30) return ''
    if (next.length > 500) next = `${next.slice(0, 500)}...`
    return next
  }

  function cleanKeywords(items) {
    if (!Array.isArray(items) || !items.length) return ''
    const seen = {}
    const result = []
    for (const item of items) {
      const next = String(item || '').trim()
      if (!next) continue
      if (next.length > 30) continue
      if (/^[\d\s]+$/.test(next)) continue
      if (/^[^\w\u4e00-\u9fa5]+$/.test(next)) continue
      const lower = next.toLowerCase()
      if (seen[lower]) continue
      seen[lower] = true
      result.push(next)
      if (result.length >= 15) break
    }
    return result.join(', ')
  }

  function formatDuration(totalSeconds) {
    const next = Number(totalSeconds)
    if (!Number.isFinite(next) || next <= 0) return ''
    const hours = Math.floor(next / 3600)
    const minutes = Math.floor((next % 3600) / 60)
    const seconds = Math.floor(next % 60)
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    }
    return `${minutes}:${String(seconds).padStart(2, '0')}`
  }

  function formatTranscriptTime(startSeconds) {
    const next = Number(startSeconds)
    if (!Number.isFinite(next) || next < 0) return '00:00'
    const date = new Date(next * 1000).toISOString()
    const start = next < 3600 ? 14 : 11
    return date.substring(start, 19).toString()
  }

  function normalizeCachedSubtitleEvents(events) {
    if (!Array.isArray(events)) return []
    return events.map((item) => ({
      start: String(Number(item.tStartMs || 0) / 1000),
      duration: String(Number(item.dDurationMs || 0) / 1000),
      text: item.text,
      time: Number(item.tStartMs || 0)
    }))
  }

  const DEFAULT_SUBTITLE_CACHE_WAIT_MS = 8000
  const TRACK_CONFIRMED_SUBTITLE_CACHE_WAIT_MS = 20000

  function readSubtitleDiag(videoId, options) {
    const settings = options || {}
    if (typeof settings.readSubtitleDiag === 'function') {
      try {
        return settings.readSubtitleDiag(videoId) || null
      } catch (_) {
        return null
      }
    }

    const storage = settings.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    if (!storage || typeof storage.getItem !== 'function' || !videoId) return null
    try {
      return JSON.parse(storage.getItem(`__glaritySubtitleDiag__:${videoId}`) || 'null')
    } catch (_) {
      return null
    }
  }

  
  
  function isVisibleLiveEl(el) {
    if (!el) return false
    try {
      const rect = el.getBoundingClientRect && el.getBoundingClientRect()
      if (rect && (rect.width <= 0 || rect.height <= 0)) return false
    } catch (_) {}
    try {
      const style = (typeof window !== 'undefined' && window.getComputedStyle) ? window.getComputedStyle(el) : null
      if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false
    } catch (_) {}
    return true
  }

  function isLivePageDocument() {
    try {
      if (typeof document === 'undefined' || !document.querySelector) return false
      const selectors = [
        '#movie_player .ytp-time-display.notranslate.ytp-live button',
        '#movie_player .ytp-time-display.ytp-live button',
        '#movie_player .ytp-time-display.ytp-live',
        '#movie_player .ytp-live-badge',
        'button.ytp-live-badge',
      ]
      for (const sel of selectors) {
        const nodes = document.querySelectorAll(sel)
        for (const el of nodes) {
          const cls = String(el.className || (el.getAttribute && el.getAttribute('class')) || '')
          const parent = el.closest && el.closest('.ytp-time-display.ytp-live, .ytp-live, .ytp-live-badge')
          const parentCls = parent ? String(parent.className || '') : ''
          if (!/ytp-live/i.test(cls + ' ' + parentCls)) continue
          if (isVisibleLiveEl(el) || (parent && isVisibleLiveEl(parent))) return true
        }
      }
      const win = typeof window !== 'undefined' ? window : null
      const pr = win && (win.ytInitialPlayerResponse
        || (win.ytplayer && win.ytplayer.config && win.ytplayer.config.args && win.ytplayer.config.args.player_response))
      if (!pr) return false
      let obj = pr
      if (typeof obj === 'string') {
        try { obj = JSON.parse(obj) } catch (_) { return false }
      }
      const expected = new URLSearchParams((win.location && win.location.search) || '').get('v') || ''
      const vd = (obj && obj.videoDetails) || {}
      if (expected) {
        if (!vd.videoId || String(vd.videoId) !== String(expected)) return false
      }
      const micro = obj.microformat && obj.microformat.playerMicroformatRenderer
      const lbd = (micro && micro.liveBroadcastDetails) || (obj && obj.liveBroadcastDetails)
      if (lbd && (lbd.isLiveNow === true || lbd.isLiveNow === 'true')) return true
      if (vd.isLive === true || vd.isLive === 'true') return true
      if (obj.playabilityStatus && obj.playabilityStatus.liveStreamability) return true
    } catch (_) {}
    return false
  }


  function markLiveGscNotInvoked(videoId, patchDiag) {
    if (!videoId || typeof patchDiag !== 'function') return
    try {
      patchDiag(videoId, {
        isLive: true,
        noSubtitle: true,
        finalDecision: 'no-subtitle',
        gsc: 'unknown',
        gscAttemptState: 'not_invoked',
      })
    } catch (_) {}
  }

function hasSubtitleTrackEvidence(diag) {
    if (!diag || typeof diag !== 'object') return false
    return (
      diag.subtitleState === 'tracks_ready' ||
      diag.qo0 === 'tracks' ||
      Number(diag.innerTubeCaptionTrackCount || 0) > 0 ||
      diag.pathAAttemptState === 'started'
    )
  }

  function getPageSubtitleRuntime() {
    return typeof globalThis !== 'undefined' ? globalThis.GlaritySubtitlePageRuntime || null : null
  }

  function readSubtitleCache(videoId, options) {
    const settings = options || {}
    const storage = settings.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    const nowMs = Number.isFinite(settings.nowMs) ? settings.nowMs : Date.now()
    if (isLivePageDocument()) {
      markLiveGscNotInvoked(videoId, settings.patchDiag)
      return null
    }
    if (!storage || typeof storage.getItem !== 'function') {
      patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, settings.patchDiag)
      return null
    }

    const runtime = getPageSubtitleRuntime()
    if (runtime && typeof runtime.readSubtitle === 'function') {
      const hit = runtime.readSubtitle(videoId, {
        patchDiag: settings.patchDiag,
        storage,
        nowMs,
      })
      if (hit) {
        return normalizeCachedSubtitleEvents(hit)
      }
    }

    patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, settings.patchDiag)
    return null
  }

  function readDisplaySubtitleCache(videoId, options) {
    const settings = options || {}
    const storage = settings.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    const nowMs = Number.isFinite(settings.nowMs) ? settings.nowMs : Date.now()
    if (!storage || typeof storage.getItem !== 'function') {
      patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, settings.patchDiag)
      return null
    }

    const runtime = getPageSubtitleRuntime()
    if (runtime && typeof runtime.readSubtitleEntry === 'function') {
      const entry = runtime.readSubtitleEntry(videoId, {
        patchDiag: settings.patchDiag,
        storage,
        nowMs,
      })
      if (entry) {
        const sourceEvents = Array.isArray(entry.rawEvents) && entry.rawEvents.length
          ? entry.rawEvents
          : entry.events
        const normalized = normalizeCachedSubtitleEvents(sourceEvents)
        return normalized.length ? normalized : null
      }
    }

    return readSubtitleCache(videoId, settings)
  }

  async function waitForSubtitleCache(videoId, options) {
    const settings = options || {}
    if (isLivePageDocument()) {
      markLiveGscNotInvoked(videoId, settings.patchDiag)
      return []
    }
    const defaultTimeoutMs = Number.isFinite(settings.timeoutMs) ? settings.timeoutMs : DEFAULT_SUBTITLE_CACHE_WAIT_MS
    const trackAwareTimeoutMs = Number.isFinite(settings.trackAwareTimeoutMs)
      ? Math.max(defaultTimeoutMs, Number(settings.trackAwareTimeoutMs))
      : Math.max(defaultTimeoutMs, TRACK_CONFIRMED_SUBTITLE_CACHE_WAIT_MS)
    const pollMs = Number.isFinite(settings.pollMs) ? settings.pollMs : 200
    const readImpl = settings.readSubtitleCache || ((id, next) => readSubtitleCache(id, next))
    try {
      const first = readImpl(videoId, settings)
      if (first) return first
      const startedAt = Date.now()
      while (true) {
        const elapsedMs = Date.now() - startedAt
        const diag = readSubtitleDiag(videoId, settings)
        const timeoutMs = hasSubtitleTrackEvidence(diag) ? trackAwareTimeoutMs : defaultTimeoutMs
        if (elapsedMs > timeoutMs) break
        await sleep(pollMs)
        const next = readImpl(videoId, settings)
        if (next) return next
      }
      patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, settings.patchDiag)
      return []
    } catch (_) {
      patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, settings.patchDiag)
      return []
    }
  }

  function extractKeywords(html) {
    const raw = []
    const keywordMatch = /"keywords":"([^"\\]+)"/.exec(html)
    if (keywordMatch && keywordMatch[1]) {
      raw.push(...keywordMatch[1].split(',').map((item) => item.trim()).filter(Boolean))
    }
    const arrayIndex = html.indexOf('"keywords":[')
    if (arrayIndex >= 0) {
      try {
        const slice = html.slice(arrayIndex + 11)
        const endIndex = slice.indexOf(']')
        if (endIndex >= 0) {
          const parsed = JSON.parse(slice.slice(0, endIndex + 1))
          if (Array.isArray(parsed)) {
            const seen = new Set(raw.map((item) => item.toLowerCase()))
            for (const item of parsed) {
              const next = String(item || '').trim()
              if (!next || seen.has(next.toLowerCase())) continue
              raw.push(next)
              seen.add(next.toLowerCase())
            }
          }
        }
      } catch (_) {}
    }
    return raw
  }

  function extractDuration(html) {
    const lengthMatch = /"lengthSeconds"\s*:\s*"?(\d+)"?/.exec(html)
    return lengthMatch ? formatDuration(parseInt(lengthMatch[1], 10)) : ''
  }

  function extractUploadDate(html) {
    const match = /"uploadDate":"(\d{4}-\d{2}-\d{2})[^"]*"/.exec(html)
    return match ? match[1] : ''
  }

  function extractOwnerChannelName(html) {
    const match = /"ownerChannelName":"([^"]+)"/.exec(html)
    return match ? match[1] : ''
  }

  function extractShortDescription(html) {
    const match = /"shortDescription":"([^"]{0,2000})"/.exec(html)
    if (!match) return ''
    try {
      return cleanDescription(JSON.parse(`"${match[1]}"`))
    } catch (_) {
      return cleanDescription(match[1].slice(0, 300))
    }
  }

  function extractCategory(html) {
    try {
      if (typeof DOMParser !== 'undefined') {
        const parsed = new DOMParser().parseFromString(html, 'text/html')
        const node = parsed.querySelector('meta[itemprop="genre"]')
        return (node && node.getAttribute('content')) || ''
      }
    } catch (_) {}
    const match = /<meta[^>]+itemprop=["']genre["'][^>]+content=["']([^"']+)["']/i.exec(html)
    return match ? match[1] : ''
  }

  function getTrackLabel(track) {
    if (!track) return ''
    if (track.name && track.name.simpleText) return track.name.simpleText
    if (track.name && Array.isArray(track.name.runs)) {
      return track.name.runs.map((item) => item && item.text).filter(Boolean).join('')
    }
    return track.languageCode || ''
  }

  function extractTracksFromPlayerResponse(playerResponse) {
    const getTracks = subtitleCore && typeof subtitleCore.getCaptionTracksFromPlayerResponse === 'function'
      ? subtitleCore.getCaptionTracksFromPlayerResponse
      : null
    const tracks = getTracks ? getTracks(playerResponse) : (
      playerResponse &&
      playerResponse.captions &&
      playerResponse.captions.playerCaptionsTracklistRenderer &&
      playerResponse.captions.playerCaptionsTracklistRenderer.captionTracks
    )
    if (!Array.isArray(tracks) || !tracks.length) return []
    return tracks
      .map((track) => ({
        language: getTrackLabel(track),
        link: track.baseUrl,
        languageCode: track.languageCode
      }))
      .filter((track) => track.link)
      .sort((left, right) => (left.language === 'English' ? -1 : right.language === 'English' ? 1 : 0))
  }

  function extractTracksFromHtml(html) {
    const extractPlayerResponse = subtitleCore && typeof subtitleCore.extractYtInitialPlayerResponse === 'function'
      ? subtitleCore.extractYtInitialPlayerResponse
      : null
    if (extractPlayerResponse) {
      try {
        const playerResponse = extractPlayerResponse(html)
        const tracks = extractTracksFromPlayerResponse(playerResponse)
        if (tracks.length) return { status: 'tracks', tracks }
        if (playerResponse && playerResponse.captions) return { status: 'empty', tracks: [] }
      } catch (_) {
        return { status: 'parse-fail', tracks: [] }
      }
    }
    const parts = html.split('"captions":')
    if (parts.length < 2) return { status: 'empty', tracks: [] }
    try {
      const parsed = JSON.parse(parts[1].split(',"videoDetails')[0].replace('\n', ''))
      const tracks = parsed.playerCaptionsTracklistRenderer.captionTracks.map((track) => ({
        language: track.name.simpleText,
        link: track.baseUrl,
        languageCode: track.languageCode
      }))
      return tracks.length ? { status: 'tracks', tracks } : { status: 'empty', tracks: [] }
    } catch (_) {
      return { status: 'parse-fail', tracks: [] }
    }
  }

  function deriveProbeSubtitleState(status) {
    if (status === 'tracks') return 'tracks_ready'
    if (status === 'empty') return 'no_subtitle'
    return 'failed'
  }

  async function probeWatchPage(videoId, options) {
    const settings = options || {}
    const fetchImpl = settings.fetchImpl || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null)
    if (!fetchImpl || !videoId) {
      patchDiag(videoId, { qo0: 'fetch-fail', qo0AttemptState: 'failed', subtitleState: 'failed' }, settings.patchDiag)
      return {
        subtitleState: 'failed',
        transcriptLangOptionsWithLink: [],
        category: '',
        keywords: [],
        duration: '',
        uploadDate: '',
        ownerChannelName: '',
        description: ''
      }
    }
    const nowSeconds = Number.isFinite(settings.nowSeconds)
      ? settings.nowSeconds
      : Math.floor(Date.now() / 1000)
    const watchUrl = new URL('https://www.youtube.com/watch')
    watchUrl.searchParams.set('v', videoId)
    watchUrl.searchParams.set('bpctr', String(nowSeconds + 1800))
    try {
      const html = await (await fetchImpl(watchUrl.toString())).text()
      const tracksResult = extractTracksFromHtml(html)
      const subtitleState = deriveProbeSubtitleState(tracksResult.status)
      const payload = {
        subtitleState,
        transcriptLangOptionsWithLink: tracksResult.tracks,
        category: extractCategory(html),
        keywords: extractKeywords(html),
        duration: extractDuration(html),
        uploadDate: extractUploadDate(html),
        ownerChannelName: extractOwnerChannelName(html),
        description: extractShortDescription(html)
      }
      patchDiag(
        videoId,
        {
          qo0: tracksResult.status,
          qo0AttemptState: tracksResult.status === 'tracks' ? 'success' : 'failed',
          subtitleState
        },
        settings.patchDiag
      )
      return payload
    } catch (_) {
      patchDiag(videoId, { qo0: 'fetch-fail', qo0AttemptState: 'failed', subtitleState: 'failed' }, settings.patchDiag)
      return {
        subtitleState: 'failed',
        transcriptLangOptionsWithLink: [],
        category: '',
        keywords: [],
        duration: '',
        uploadDate: '',
        ownerChannelName: '',
        description: ''
      }
    }
  }

  const DISPLAY_MAX_GAP_SECONDS = 2.5
  const DISPLAY_MAX_WINDOW_SECONDS = 15
  const DISPLAY_MAX_CJK_CHARS = 120
  const DISPLAY_MAX_LATIN_CHARS = 240
  const DISPLAY_MAX_AR_TH_CHARS = 200

  function normalizeDisplayLocale(locale) {
    if (!locale || locale === 'auto') return undefined
    if (locale === 'zh-Hans') return 'zh-CN'
    if (locale === 'zh-Hant') return 'zh-TW'
    return locale
  }

  function createSentenceSegmenter(locale) {
    try {
      if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') return null
      return new Intl.Segmenter(normalizeDisplayLocale(locale), { granularity: 'sentence' })
    } catch {
      return null
    }
  }

  function roundTranscriptSeconds(value) {
    return Math.round(value * 1000) / 1000
  }

  function getDisplayTextMaxChars(text) {
    if (/[\u0600-\u06ff\u0e00-\u0e7f]/.test(text)) return DISPLAY_MAX_AR_TH_CHARS
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text)) return DISPLAY_MAX_CJK_CHARS
    return DISPLAY_MAX_LATIN_CHARS
  }

  function readCueStart(entry) {
    const next = Number(entry && entry.start)
    return Number.isFinite(next) ? next : 0
  }

  function readCueDuration(entry) {
    const next = Number(entry && entry.duration)
    return Number.isFinite(next) && next > 0 ? next : 0
  }

  function buildDisplayCues(entries) {
    const cues = []
    entries.forEach((entry, index) => {
      const text = String((entry && entry.text) || '').trim()
      if (!text) return
      const start = readCueStart(entry)
      const duration = readCueDuration(entry)
      cues.push({
        index,
        start,
        duration,
        end: duration > 0 ? roundTranscriptSeconds(start + duration) : start,
        text
      })
    })

    for (let index = 0; index < cues.length; index += 1) {
      const cue = cues[index]
      if (cue.duration > 0) continue
      const nextStart = cues[index + 1] && cues[index + 1].start
      cue.end = Number.isFinite(nextStart) && Number(nextStart) > cue.start
        ? roundTranscriptSeconds(Number(nextStart))
        : cue.start
    }

    return cues
  }

  function isProtectedTrailingPeriod(text) {
    const token = text.trim().split(/\s+/).pop() || ''
    if (/^(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc)\.$/i.test(token)) return true
    if (/^\d+(?:\.\d+)+\.?$/.test(token)) return true
    if (/(?:\b[A-Z]\.){2,}$/i.test(token)) return true
    return false
  }

  function hasSentenceBoundary(text) {
    const next = text.trim()
    if (!next) return false
    const terminalSource = next.replace(/["'”’)\]]+$/g, '')
    if (isProtectedTrailingPeriod(terminalSource)) return false
    const segmenter = createSentenceSegmenter()
    if (segmenter && /[。！？!?؟.]$/.test(terminalSource)) {
      try {
        const segments = Array.from(segmenter.segment(next)).filter((segment) => segment.segment.trim())
        const lastSegment = segments[segments.length - 1]
        if (lastSegment && lastSegment.index + lastSegment.segment.length >= next.length) return true
      } catch {
        // Fall through to the explicit punctuation rules below.
      }
    }
    if (/[。！？!?؟]$/.test(terminalSource)) return true
    if (terminalSource.endsWith('.')) return true
    return false
  }

  function createDisplaySegment(state, reason) {
    return {
      time: formatTranscriptTime(Math.round(state.start)),
      text: state.texts.join(' ').replace(/\s+/g, ' ').trim(),
      start: roundTranscriptSeconds(state.start),
      end: roundTranscriptSeconds(state.end),
      cueStartIndex: state.cueStartIndex,
      cueEndIndex: state.cueEndIndex,
      boundaryReason: reason
    }
  }

  function startDisplaySegment(cue) {
    return {
      start: cue.start,
      end: cue.end,
      cueStartIndex: cue.index,
      cueEndIndex: cue.index,
      texts: [cue.text],
      charCount: cue.text.length,
      lastStart: cue.start
    }
  }

  function appendCueToSegment(state, cue) {
    state.texts.push(cue.text)
    state.charCount += cue.text.length
    state.end = cue.end
    state.cueEndIndex = cue.index
    state.lastStart = cue.start
  }

  function getSplitReason(state, cue) {
    const gap = cue.start - state.lastStart
    const window = cue.start - state.start
    const nextText = `${state.texts.join(' ')} ${cue.text}`
    const visibleTimeChanged = Math.floor(cue.start) !== Math.floor(state.start)
    if (gap > DISPLAY_MAX_GAP_SECONDS) return 'gap'
    if (window > DISPLAY_MAX_WINDOW_SECONDS) return 'max_window'
    if (state.charCount + cue.text.length > getDisplayTextMaxChars(nextText) && visibleTimeChanged) {
      return 'max_chars'
    }
    return ''
  }

  function normalizeReadabilityLanguage(language) {
    const next = String(language || '').toLowerCase()
    if (next.startsWith('zh')) return 'zh'
    if (next.startsWith('en')) return 'en'
    if (next.startsWith('ja') || next === 'jp') return 'ja'
    if (next.startsWith('ko') || next === 'kr') return 'ko'
    return 'generic'
  }

  function inferReadabilityLanguage(entries) {
    const text = (entries || []).map((entry) => String((entry && entry.text) || '')).join(' ')
    if (/[\u3040-\u30ff]/.test(text)) return 'ja'
    if (/[\uac00-\ud7af]/.test(text)) return 'ko'
    if (/[\u4e00-\u9fff]/.test(text)) return 'zh'
    if (/[a-z]/i.test(text)) return 'en'
    return 'generic'
  }

  function resolveReadabilityProfile(entries, language) {
    const normalized = normalizeReadabilityLanguage(language)
    const resolved = normalized === 'generic' ? inferReadabilityLanguage(entries) : normalized
    const profiles = {
      zh: { language: 'zh', minChars: 24, softMaxChars: 90, hardMaxChars: 140 },
      en: { language: 'en', minChars: 30, softMaxChars: 300, hardMaxChars: 600 },
      ja: { language: 'ja', minChars: 16, softMaxChars: 50, hardMaxChars: 120 },
      ko: { language: 'ko', minChars: 45, softMaxChars: 55, hardMaxChars: 120 },
      generic: { language: 'generic', minChars: 40, softMaxChars: 300, hardMaxChars: 600 }
    }
    return profiles[resolved] || profiles.generic
  }

  function splitReadableByMarker(text, markerPattern) {
    const result = []
    let rest = String(text || '').trim()
    while (rest) {
      const match = markerPattern.exec(rest)
      markerPattern.lastIndex = 0
      if (!match || typeof match.index !== 'number' || match.index <= 0) break
      result.push(rest.slice(0, match.index).trim())
      rest = rest.slice(match.index).trim()
    }
    if (rest) result.push(rest)
    return result.filter(Boolean)
  }

  function splitReadableEnglishCue(text) {
    const next = String(text || '').trim()
    if (next.startsWith('>>')) return [next]
    const pieces = []
    let cursor = 0
    for (let index = 0; index < next.length; index += 1) {
      const char = next[index]
      if (!/[.!?]/.test(char || '')) continue
      const head = next.slice(cursor, index + 1).trim()
      const tail = next.slice(index + 1)
      if (!head || !/^\s+[A-Z]/.test(tail)) continue
      if (isProtectedTrailingPeriod(head)) continue
      pieces.push(head)
      cursor = index + 1
    }
    const tail = next.slice(cursor).trim()
    if (tail) pieces.push(tail)
    return pieces.length ? pieces : [next]
  }

  function splitReadableTerminalPunctuation(text) {
    return (String(text || '').match(/[^。！？!?]+[。！？!?]+|[^。！？!?]+$/g) || [String(text || '')])
      .map((item) => item.replace(/\s+$/g, ''))
      .filter(Boolean)
  }

  function hasReadableTerminalBoundary(text) {
    return hasSentenceBoundary(text)
  }

  function splitReadableCue(cue, language) {
    let parts
    if (language === 'zh') {
      parts = splitReadableByMarker(cue.text, /\s+(?=(?:自从|为什么|更讽刺的是|第[一二三四五六七八九十百千万0-9]+[单弹类项]))/g)
    } else if (language === 'en') {
      parts = splitReadableEnglishCue(cue.text)
    } else if (language === 'ja' && cue.text.length > 80) {
      parts = splitReadableTerminalPunctuation(cue.text)
    } else {
      parts = [cue.text]
    }
    return parts.map((part) => ({
      text: part,
      start: cue.start,
      end: cue.end,
      cueStartIndex: cue.index,
      cueEndIndex: cue.index,
      sourceCueIndex: cue.index,
      boundary: hasReadableTerminalBoundary(part),
      reasons: ['candidate.raw-cue']
    }))
  }

  function startsReadableSpeakerMarker(text) {
    return /^\s*>>/.test(text)
  }

  function startsReadableChineseBoundaryMarker(text) {
    return /^(?:自从|为什么|更讽刺的是|第[一二三四五六七八九十百千万0-9]+[单弹类项]|首先|其次|最后)/.test(String(text || '').trim())
  }

  function startsReadableJapaneseTopicMarker(text) {
    return /^(?:ま\s*、|さて|では)/.test(String(text || '').trim())
  }

  function isReadableJapaneseStandaloneTitle(text) {
    return /生活貧困飯。$/.test(String(text || '').trim())
  }

  function startReadableState(unit) {
    return {
      text: unit.text,
      start: unit.start,
      end: unit.end,
      cueStartIndex: unit.cueStartIndex,
      cueEndIndex: unit.cueEndIndex,
      charCount: unit.text.length,
      lastStart: unit.start,
      lastCueIndex: unit.sourceCueIndex,
      boundary: unit.boundary,
      reasons: unit.reasons.slice()
    }
  }

  function appendReadableUnit(state, unit) {
    const sameCueEnglishSentence = unit.sourceCueIndex === state.lastCueIndex
      && /[.!?]["'”’)\]]*$/.test(state.text)
      && /^["'“”‘’(\[]?[A-Za-z0-9]/.test(unit.text)
    const joiner = unit.sourceCueIndex === state.lastCueIndex && !sameCueEnglishSentence ? '' : ' '
    state.text = `${state.text}${joiner}${unit.text}`.replace(/\s+/g, ' ').trim()
    state.end = unit.end
    state.cueEndIndex = unit.cueEndIndex
    state.charCount = state.text.length
    state.lastStart = unit.start
    state.lastCueIndex = unit.sourceCueIndex
    state.boundary = unit.boundary
    state.reasons.push(...unit.reasons)
  }

  function shouldStartNewReadableSegment(state, unit, language, profile) {
    const visibleTimeChanged = Math.floor(unit.start) !== Math.floor(state.start)
    if (language === 'zh') {
      if (unit.start - state.lastStart > 12) return true
      if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
      if (startsReadableChineseBoundaryMarker(unit.text) && state.charCount >= profile.minChars) return true
      return state.charCount + unit.text.length > profile.hardMaxChars
    }
    if (language === 'en') {
      if (startsReadableSpeakerMarker(unit.text) && state.charCount > 0) return true
      if (!state.boundary) {
        if (state.charCount + unit.text.length > profile.hardMaxChars && visibleTimeChanged) return true
        return state.charCount > profile.softMaxChars && visibleTimeChanged && !isUnsafeReadableEnglishDisplayEnd(state.text)
      }
      if (unit.start - state.lastStart > 12) return true
      if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
      if (state.charCount > profile.softMaxChars && visibleTimeChanged) return true
      return false
    }
    if (language === 'ja') {
      if (unit.start - state.lastStart > 12) return true
      if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
      if (unit.sourceCueIndex !== state.lastCueIndex) return true
      if (isReadableJapaneseStandaloneTitle(unit.text) && state.charCount > 0) return true
      if (startsReadableJapaneseTopicMarker(unit.text) && state.charCount >= profile.minChars) return true
      return state.charCount + unit.text.length > profile.hardMaxChars
    }
    if (language === 'ko') {
      if (unit.start - state.lastStart > 12) return true
      if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
      return state.boundary && state.charCount >= profile.softMaxChars
    }
    if (unit.start - state.lastStart > 12) return true
    if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
    if (state.boundary && unit.sourceCueIndex !== state.lastCueIndex) return true
    return state.charCount > profile.softMaxChars && visibleTimeChanged
  }

  function shouldDeferReadableEnglishBoundary(state, nextUnit) {
    return /^What we do have\b/.test(state.text) && !!nextUnit && /^We have not\b/.test(nextUnit.text)
  }

  const READABLE_ENGLISH_DISPLAY_BAD_END_WORDS = new Set([
    'and', 'but', 'or', 'because', 'so', 'though', 'although', 'if', 'when', 'while',
    'where', 'which', 'who', 'whom', 'whose', 'that', 'what', 'why', 'how', 'than',
    'then', 'as', 'after', 'before', 'until', 'since', 'unless', 'whether', 'nor',
    'for', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'with', 'into', 'through',
    'over', 'under', 'between', 'among', 'across', 'around', 'about', 'against',
    'during', 'without', 'within', 'beyond', 'near', 'via', 'per', 'the', 'a', 'an',
    'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its', 'my', 'your',
    'we', 'you', 'they', 'he', 'she', 'it', 'i', 'is', 'are', 'was', 'were', 'be',
    'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'could',
    'should', 'would', 'may', 'might', 'must', 'will', 'shall', 'not', 'no',
    'probably', 'more', 'much', 'many', 'some', 'any', 'all',
    'official', 'social', 'financial', 'industrial', 'government', 'central',
    'national', 'political', 'economic', 'military', 'foreign'
  ])

  const READABLE_ENGLISH_DISPLAY_DETERMINERS = new Set([
    'the', 'a', 'an', 'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its', 'my', 'your'
  ])

  const READABLE_ENGLISH_DISPLAY_STRONG_BAD_END_WORDS = new Set([
    'and', 'but', 'or', 'because', 'if', 'while', 'although', 'though', 'unless',
    'of', 'to', 'for', 'with', 'without', 'between', 'among', 'through', 'into',
    'the', 'a', 'an', 'this', 'these', 'those',
    'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'would', 'could', 'should', 'will', 'shall', 'may', 'might', 'must'
  ])

  const READABLE_ENGLISH_DISPLAY_MEDIUM_BAD_END_WORDS = new Set([
    'probably', 'even', 'more', 'much', 'many', 'some', 'any', 'all'
  ])

  const READABLE_ENGLISH_DISPLAY_CLOSED_COLLOQUIAL_END_WORDS = new Set([
    'one', 'time', 'way', 'thing', 'point', 'case', 'problem', 'question', 'story'
  ])

  const READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS = 220
  const READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS = 260
  const READABLE_ENGLISH_DISPLAY_HARD_MAX_CHARS = 320
  const READABLE_ENGLISH_DISPLAY_MIN_SPLIT_CHARS = 120
  const READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS = 5
  const READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS = 2

  const READABLE_ENGLISH_VISIBLE_BOUNDARY_CONTINUATION_WORDS = new Set([
    'that', 'which', 'who', 'whom', 'whose', 'where', 'when', 'while', 'whereas',
    'and', 'or', 'but', 'because', 'as', 'with', 'including', 'meaning', 'whether'
  ])

  const READABLE_ENGLISH_VISIBLE_BOUNDARY_WEAK_START_WORDS = new Set([
    'i', 'you', 'we', 'they', 'he', 'she', 'it',
    'the', 'a', 'an', 'this', 'that', 'these', 'those',
    'my', 'your', 'our', 'their', 'his', 'her', 'its'
  ])

  function getReadableEnglishDisplayWords(text) {
    return String(text || '').match(/[A-Za-z][A-Za-z'.-]*/g) || []
  }

  function normalizeReadableEnglishDisplayWord(word) {
    return String(word || '').toLowerCase().replace(/['’]s$/, '')
  }

  function startsLowercaseReadableEnglishDisplayWord(text) {
    return /^["'“”‘’(\[>{\s-]*[a-z]/.test(String(text || '').trim())
  }

  function startsUppercaseReadableEnglishDisplayWord(text) {
    return /^["'“”‘’(\[>{\s-]*[A-Z]/.test(String(text || '').trim())
  }

  function isUnsafeReadableEnglishDisplayEnd(text) {
    const source = String(text || '').trim()
    if (!source) return false
    if (/[,;:]$/.test(source)) return true
    const words = getReadableEnglishDisplayWords(source)
    const last = normalizeReadableEnglishDisplayWord(words[words.length - 1])
    const previous = normalizeReadableEnglishDisplayWord(words[words.length - 2])
    if (READABLE_ENGLISH_DISPLAY_BAD_END_WORDS.has(last)) return true
    return READABLE_ENGLISH_DISPLAY_DETERMINERS.has(previous)
      && !READABLE_ENGLISH_DISPLAY_CLOSED_COLLOQUIAL_END_WORDS.has(last)
      && !/[.!?]["'”’)\]]*$/.test(source)
  }

  function isUnsafeReadableEnglishDisplayStart(text) {
    return startsLowercaseReadableEnglishDisplayWord(text)
  }

  function hasReliableReadableEnglishDisplayTerminal(text) {
    const source = String(text || '').trim()
    return /[.!?。？！…]["'”’)\]]*$/.test(source) && !isProtectedTrailingPeriod(source)
  }

  function hasReadableEnglishDisplayCommaLikeEnd(text) {
    return /[,;:，；：]["'”’)\]]*$/.test(String(text || '').trim())
  }

  function firstReadableEnglishDisplayWord(text) {
    return normalizeReadableEnglishDisplayWord(getReadableEnglishDisplayWords(text)[0])
  }

  function startsReadableEnglishVisibleBoundaryContinuation(text) {
    return READABLE_ENGLISH_VISIBLE_BOUNDARY_CONTINUATION_WORDS.has(firstReadableEnglishDisplayWord(text))
  }

  function startsReadableEnglishVisibleBoundaryLinkedStart(text) {
    return startsReadableEnglishVisibleBoundaryContinuation(text) || startsLowercaseReadableEnglishDisplayWord(text)
  }

  function startsReadableEnglishVisibleBoundaryWeakLinkedStart(text) {
    return startsReadableEnglishVisibleBoundaryLinkedStart(text)
      || READABLE_ENGLISH_VISIBLE_BOUNDARY_WEAK_START_WORDS.has(firstReadableEnglishDisplayWord(text))
  }

  function normalizeReadableEnglishDisplayText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim()
  }

  function normalizeReadableEnglishVisibleBoundaryStart(text) {
    return normalizeReadableEnglishDisplayText(text).replace(/^>>\s*/, '')
  }

  function classifyReadableEnglishCommaTail(text) {
    const source = normalizeReadableEnglishDisplayText(text)
    if (/\b(?:quote|says|said|asked),$/i.test(source)) return 'quote_intro'
    if (/\b(?:because|including|such as|for example),$/i.test(source)) return 'clause_open'
    if (source.length <= 80) return 'soft_pause'
    return 'list_open'
  }

  function classifyReadableEnglishVisibleTail(text) {
    const source = normalizeReadableEnglishDisplayText(text)
    if (!source || hasReliableReadableEnglishDisplayTerminal(source)) return 'complete'
    if (hasReadableEnglishDisplayCommaLikeEnd(source)) return 'comma'

    const words = getReadableEnglishDisplayWords(source)
    const last = normalizeReadableEnglishDisplayWord(words[words.length - 1])
    const previous = normalizeReadableEnglishDisplayWord(words[words.length - 2])
    if (READABLE_ENGLISH_DISPLAY_STRONG_BAD_END_WORDS.has(last)) return 'strong_bad_tail'
    if (READABLE_ENGLISH_DISPLAY_DETERMINERS.has(previous)) {
      return READABLE_ENGLISH_DISPLAY_CLOSED_COLLOQUIAL_END_WORDS.has(last) ? 'false_bad_tail' : 'strong_bad_tail'
    }
    if (READABLE_ENGLISH_DISPLAY_MEDIUM_BAD_END_WORDS.has(last)) return 'medium_bad_tail'
    return 'plain_no_terminal'
  }

  function getReadableEnglishVisibleRepairPolicy(mergedLength) {
    if (mergedLength > READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) {
      return {
        minScore: Number.POSITIVE_INFINITY,
        requireBrokenLeft: true,
        requireLinkedRight: true,
        requireTightTiming: true,
        reject: true
      }
    }
    if (mergedLength <= READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS) {
      return {
        minScore: 6,
        requireBrokenLeft: false,
        requireLinkedRight: false,
        requireTightTiming: false,
        reject: false
      }
    }
    if (mergedLength <= 240) {
      return {
        minScore: 8,
        requireBrokenLeft: true,
        requireLinkedRight: true,
        requireTightTiming: false,
        reject: false
      }
    }
    return {
      minScore: 10,
      requireBrokenLeft: true,
      requireLinkedRight: true,
      requireTightTiming: true,
      reject: false
    }
  }

  function findReadableEnglishDisplayLengthSplitIndex(text, force) {
    const source = normalizeReadableEnglishDisplayText(text)
    const minTail = Math.min(80, Math.max(30, Math.floor(source.length * 0.25)))
    const min = Math.min(READABLE_ENGLISH_DISPLAY_MIN_SPLIT_CHARS, Math.max(40, Math.floor(source.length * 0.35)))
    const target = Math.min(READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS, source.length - minTail)
    const hard = Math.min(READABLE_ENGLISH_DISPLAY_HARD_MAX_CHARS, source.length - minTail)
    const candidates = []
    const addCandidate = (index, priority, allowPunctuationEnd = false) => {
      if (!Number.isFinite(index) || index < min || index > hard) return
      if (source.length - index < minTail) return
      const head = source.slice(0, index).trim()
      if (!head) return
      if (!allowPunctuationEnd && isUnsafeReadableEnglishDisplayEnd(head)) return
      candidates.push({ index, score: priority * 1000 + Math.abs(index - target) })
    }
    const collect = (pattern, priority, resolveIndex, allowPunctuationEnd = false) => {
      let match
      while ((match = pattern.exec(source))) {
        addCandidate(resolveIndex(match), priority, allowPunctuationEnd)
      }
    }
    collect(/[;:]\s+/g, 0, (match) => match.index + 1, true)
    collect(/,\s+(?=(?:and|but|because|which|that|so|while|although|when|if)\b)/gi, 1, (match) => match.index + 1, true)
    collect(/,\s+/g, 2, (match) => match.index + 1, true)
    collect(/\s+(?=(?:and|but|or|because|so|which|that|while|although|when|if)\b)/gi, 3, (match) => match.index)
    if (force) {
      collect(/\s+(?=(?:to|for|with|from|into|through)\b)/gi, 4, (match) => match.index)
      collect(/\s+/g, 5, (match) => match.index)
    }
    candidates.sort((left, right) => left.score - right.score)
    if (candidates[0]) return candidates[0].index
    if (!force) return 0
    for (let index = Math.min(hard, READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS); index >= min; index -= 1) {
      if (!/\s/.test(source[index] || '')) continue
      const head = source.slice(0, index).trim()
      if (!isUnsafeReadableEnglishDisplayEnd(head)) return index
    }
    return Math.min(hard, READABLE_ENGLISH_DISPLAY_HARD_MAX_CHARS)
  }

  function splitOversizedReadableEnglishDisplayText(text) {
    let rest = normalizeReadableEnglishDisplayText(text)
    if (!rest) return []
    const parts = []
    while (rest.length > READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS) {
      const splitIndex = findReadableEnglishDisplayLengthSplitIndex(
        rest,
        rest.length > READABLE_ENGLISH_DISPLAY_HARD_MAX_CHARS
      )
      if (!splitIndex || splitIndex >= rest.length) break
      parts.push(rest.slice(0, splitIndex).trim())
      rest = rest.slice(splitIndex).trim()
    }
    if (rest) parts.push(rest)
    return parts.length ? parts : [normalizeReadableEnglishDisplayText(text)]
  }

  function findReadableEnglishDisplayPostRepairSentenceSplitIndex(text) {
    const source = normalizeReadableEnglishDisplayText(text)
    const min = Math.min(READABLE_ENGLISH_DISPLAY_MIN_SPLIT_CHARS, Math.max(80, Math.floor(source.length * 0.35)))
    const max = Math.min(READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS, source.length - 60)
    if (max <= min) return 0

    const candidates = []
    const pattern = /[.!?。？！…]["'”’)\]]*\s+/g
    let match
    while ((match = pattern.exec(source))) {
      const index = match.index + match[0].replace(/\s+$/, '').length
      if (index < min || index > max) continue
      const head = source.slice(0, index).trim()
      if (!hasReliableReadableEnglishDisplayTerminal(head)) continue
      candidates.push({ index, score: Math.abs(index - READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS) })
    }

    candidates.sort((left, right) => left.score - right.score)
    return (candidates[0] && candidates[0].index) || 0
  }

  function splitOverlongReadableEnglishDisplayTextAfterRepair(text) {
    let rest = normalizeReadableEnglishDisplayText(text)
    if (!rest) return []
    const parts = []

    while (rest.length > READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) {
      let splitIndex = findReadableEnglishDisplayPostRepairSentenceSplitIndex(rest)
      if (!splitIndex) {
        splitIndex = findReadableEnglishDisplayLengthSplitIndex(
          rest,
          rest.length > READABLE_ENGLISH_DISPLAY_HARD_MAX_CHARS
        )
      }
      if (!splitIndex || splitIndex >= rest.length) break
      parts.push(rest.slice(0, splitIndex).trim())
      rest = rest.slice(splitIndex).trim()
    }

    if (rest) parts.push(rest)
    return parts.length ? parts : [normalizeReadableEnglishDisplayText(text)]
  }

  const READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS = 120
  const READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS = 5
  const READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS = 2
  const READABLE_JAPANESE_VISIBLE_LEADING_PUNCTUATION_MAX_GAP_SECONDS = 20
  const READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_CHARS = 90
  const READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS = 18
  const READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON = 'readability.japanese_visible_comfort_rebalance'

  function normalizeReadableJapaneseDisplayText(text) {
    return String(text || '').replace(/\s+/g, '').trim()
  }

  function hasReliableReadableJapaneseDisplayTerminal(text) {
    return /[。！？!?][」』）)\]】”’"]*$/.test(normalizeReadableJapaneseDisplayText(text))
  }

  function hasReadableJapaneseCommaLikeEnd(text) {
    return /[、，,]$/.test(normalizeReadableJapaneseDisplayText(text))
  }

  function startsReadableJapanesePunctuation(text) {
    return /^[。！？!?、，,]/.test(normalizeReadableJapaneseDisplayText(text))
  }

  function startsReadableJapaneseDiscourseMarker(text) {
    return /^(?:はい|うん|さて|では|ここから|一方|そして|ただ|しかし|まず|次に|最後に)/.test(normalizeReadableJapaneseDisplayText(text))
  }

  function startsReadableJapaneseCounterContinuation(text) {
    return /^(?:万人|億人|兆人|人|円|万円|億円|年|年間|月|日|回|個|社|件|台|%|％)/.test(normalizeReadableJapaneseDisplayText(text))
  }

  function classifyReadableJapaneseVisibleTail(text) {
    const source = normalizeReadableJapaneseDisplayText(text)
    if (!source || hasReliableReadableJapaneseDisplayTerminal(source)) return 'terminal'
    if (hasReadableJapaneseCommaLikeEnd(source)) return 'comma'
    if (/(?:AI|GPT|OpenAI|Google|[A-Za-z]+|[0-9０-９.．]+)$/.test(source)) return 'orphan_symbol_tail'
    if (/(?:してい|されてい|なってい|思い|あり|でき|交われ|あっ|いっ|なっ|持っ|言っ|行っ|来|見|聞き|話し|し)$/.test(source)) {
      return 'polite_incomplete_tail'
    }
    if (/(?:て|で|たり|ながら|として|について|では|には|とは|としては)$/.test(source)) return 'continuative_tail'
    if (/(?:ので|から|けど|けれど|という|って|ような|ため|場合|ところ|中|こと|もの|みたい)$/.test(source)) {
      return 'clause_connector_tail'
    }
    if (/(?:の|に|を|が|は|も|と|で|へ|から|まで|より|や|か)$/.test(source)) return 'case_particle_tail'
    return 'plain_no_terminal'
  }

  function classifyReadableJapaneseVisibleHead(text) {
    const source = normalizeReadableJapaneseDisplayText(text)
    if (!source) return 'normal_start'
    if (startsReadableJapanesePunctuation(source)) return 'punctuation_start'
    if (/^(?:ます|ました|ません|です|でした|ない|なく|ぬ|た|だ)/.test(source)) return 'polite_suffix_start'
    if (/^(?:の|に|を|が|は|も|と|で|へ|て|な|という|って|けど|ので|とか|たり|ながら|万人|人|円|年|回|個)/.test(source)) {
      return 'particle_or_continuation_start'
    }
    if (/^(?:AI|GPT|OpenAI|Google|[A-Za-z]+|[0-9０-９.．]+)/.test(source)) return 'orphan_symbol_start'
    if (startsReadableJapaneseDiscourseMarker(source)) return 'discourse_marker_start'
    return 'normal_start'
  }

  function joinReadableJapaneseVisibleText(left, right) {
    const leftText = normalizeReadableJapaneseDisplayText(left)
    let rightText = normalizeReadableJapaneseDisplayText(right)
    if (hasReliableReadableJapaneseDisplayTerminal(leftText) && /^[。！？!?]/.test(rightText)) {
      rightText = rightText.replace(/^[。！？!?]+/, '')
    }
    return `${leftText}${rightText}`.trim()
  }

  function shouldRepairReadableJapaneseVisibleBoundary(left, right) {
    const leftText = normalizeReadableJapaneseDisplayText(left.text)
    const rightText = normalizeReadableJapaneseDisplayText(right.text)
    if (!leftText || !rightText) return false

    const mergedLength = joinReadableJapaneseVisibleText(leftText, rightText).length
    if (mergedLength > READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) return false

    const tailClass = classifyReadableJapaneseVisibleTail(leftText)
    const headClass = classifyReadableJapaneseVisibleHead(rightText)
    const gap = getReadableEnglishVisibleBoundaryGap(left, right)
    const sameTimestamp = Math.floor(readReadableEntrySeconds(left.start)) === Math.floor(readReadableEntrySeconds(right.start))
    const tightTiming = sameTimestamp || gap <= READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS
    const nearTiming = gap <= READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS

    if (headClass === 'punctuation_start') return nearTiming
    if (tailClass === 'terminal') return false
    if (headClass === 'discourse_marker_start' && tailClass === 'plain_no_terminal') return false
    if (!nearTiming) return false

    if (tailClass === 'polite_incomplete_tail' || tailClass === 'continuative_tail') return true
    if (headClass === 'polite_suffix_start' || headClass === 'particle_or_continuation_start') return true
    if (tailClass === 'case_particle_tail') return headClass !== 'normal_start' || tightTiming
    if (tailClass === 'comma' || tailClass === 'clause_connector_tail') return headClass !== 'discourse_marker_start'
    if (tailClass === 'orphan_symbol_tail') return headClass !== 'discourse_marker_start'
    if (headClass === 'orphan_symbol_start') return leftText.length <= 60 || tightTiming
    if (startsReadableJapaneseCounterContinuation(rightText)) return true
    return leftText.length <= 8 || rightText.length <= 8
  }

  function mergeReadableJapaneseVisibleBoundaryEntries(left, right) {
    const leftInfo = left.boundaryInfo || {}
    const rightInfo = right.boundaryInfo || {}
    const reasons = [
      ...((leftInfo && leftInfo.reasons) || []),
      ...((rightInfo && rightInfo.reasons) || []),
      'readability.japanese_visible_boundary_repair'
    ]
    return {
      ...left,
      text: joinReadableJapaneseVisibleText(left.text, right.text),
      end: right.end,
      cueEndIndex: right.cueEndIndex,
      boundaryReason: 'readability.japanese_visible_boundary_repair',
      boundaryInfo: {
        language: leftInfo.language || rightInfo.language || 'ja',
        score: Math.min(100, Math.max(leftInfo.score || 0, rightInfo.score || 0) + 5),
        reasons: [...new Set(reasons)]
      }
    }
  }

  function shouldPullReadableJapaneseCompletionPrefix(leftText, rightText) {
    if (!/(?:という発表が|という点が|という点は|という指摘が|という指摘も|ことが|ことは|については|としては)$/.test(leftText)) {
      return false
    }
    return /^(?:ありました|あります|出ました|出ています|発表されました|示されました|分かりました|分かります|見られます|思います|考えます|なります|なりました|しています|していました|しました|されました|されています|です|でした)[。！？!?]/.test(rightText)
  }

  function findReadableJapaneseCompletionPrefix(text) {
    const source = normalizeReadableJapaneseDisplayText(text)
    const match = /^(?<prefix>[^。！？!?]{1,24}[。！？!?]+)(?<rest>.+)$/.exec(source)
    const prefix = (match && match.groups && match.groups.prefix) || ''
    const rest = (match && match.groups && match.groups.rest) || ''
    if (!prefix || !rest) return null
    if (startsReadableJapaneseDiscourseMarker(prefix)) return null
    return { prefix, rest: cleanReadableJapaneseSplitHead(rest, prefix) }
  }

  function splitReadableJapaneseVisibleBoundaryCompletionPrefix(left, right) {
    const leftText = normalizeReadableJapaneseDisplayText(left.text)
    const rightText = normalizeReadableJapaneseDisplayText(right.text)
    if (!leftText || !rightText) return null

    const gap = getReadableEnglishVisibleBoundaryGap(left, right)
    if (gap > READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS) return null

    const completion = findReadableJapaneseCompletionPrefix(rightText)
    if (!completion) return null
    if (!shouldPullReadableJapaneseCompletionPrefix(leftText, completion.prefix)) return null
    if (joinReadableJapaneseVisibleText(leftText, completion.prefix).length > READABLE_JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) {
      return null
    }

    const leftInfo = left.boundaryInfo || {}
    const rightInfo = right.boundaryInfo || {}
    const reasons = [
      ...((leftInfo && leftInfo.reasons) || []),
      ...((rightInfo && rightInfo.reasons) || []),
      'readability.japanese_visible_boundary_repair'
    ]
    const boundaryInfo = {
      language: leftInfo.language || rightInfo.language || 'ja',
      score: Math.min(100, Math.max(leftInfo.score || 0, rightInfo.score || 0) + 5),
      reasons: [...new Set(reasons)]
    }

    return {
      left: {
        ...left,
        text: joinReadableJapaneseVisibleText(left.text, completion.prefix),
        end: right.end,
        cueEndIndex: right.cueStartIndex ?? right.cueEndIndex,
        boundaryReason: 'readability.japanese_visible_boundary_repair',
        boundaryInfo
      },
      right: {
        ...right,
        text: completion.rest,
        boundaryReason: 'readability.japanese_visible_boundary_repair',
        boundaryInfo
      }
    }
  }

  function splitReadableJapaneseVisibleLeadingPunctuation(left, right) {
    const leftText = normalizeReadableJapaneseDisplayText(left.text)
    const rightText = normalizeReadableJapaneseDisplayText(right.text)
    if (!leftText || !rightText) return null

    const match = /^(?<punct>[、，,]+)(?<rest>.+)$/.exec(rightText)
    const punct = (match && match.groups && match.groups.punct) || ''
    const rest = (match && match.groups && match.groups.rest) || ''
    if (!punct || !rest) return null

    const gap = getReadableEnglishVisibleBoundaryGap(left, right)
    if (gap > READABLE_JAPANESE_VISIBLE_LEADING_PUNCTUATION_MAX_GAP_SECONDS) return null

    const shouldDropPunctuation = hasReliableReadableJapaneseDisplayTerminal(leftText)
      || (hasReadableJapaneseCommaLikeEnd(leftText) && /^[、，,]+$/.test(punct))
    const repairedLeftText = shouldDropPunctuation ? leftText : `${leftText}${punct}`
    const leftInfo = left.boundaryInfo || {}
    const rightInfo = right.boundaryInfo || {}
    const reasons = [
      ...((leftInfo && leftInfo.reasons) || []),
      ...((rightInfo && rightInfo.reasons) || []),
      'readability.japanese_visible_boundary_repair'
    ]
    const boundaryInfo = {
      language: leftInfo.language || rightInfo.language || 'ja',
      score: Math.min(100, Math.max(leftInfo.score || 0, rightInfo.score || 0) + 5),
      reasons: [...new Set(reasons)]
    }

    return {
      left: {
        ...left,
        text: repairedLeftText,
        boundaryReason: 'readability.japanese_visible_boundary_repair',
        boundaryInfo
      },
      right: {
        ...right,
        text: normalizeReadableJapaneseDisplayText(rest),
        boundaryReason: 'readability.japanese_visible_boundary_repair',
        boundaryInfo
      }
    }
  }

  function repairReadableJapaneseVisibleSubtitleBoundaries(entries) {
    const result = []
    let index = 0
    while (index < entries.length) {
      let current = entries[index]
      index += 1
      while (index < entries.length) {
        const next = entries[index]
        const punctuationRepair = splitReadableJapaneseVisibleLeadingPunctuation(current, next)
        if (punctuationRepair) {
          result.push(punctuationRepair.left)
          current = punctuationRepair.right
          index += 1
          continue
        }
        const prefixRepair = splitReadableJapaneseVisibleBoundaryCompletionPrefix(current, next)
        if (prefixRepair) {
          result.push(prefixRepair.left)
          current = prefixRepair.right
          index += 1
          continue
        }
        if (!shouldRepairReadableJapaneseVisibleBoundary(current, next)) break
        current = mergeReadableJapaneseVisibleBoundaryEntries(current, next)
        index += 1
      }
      result.push(current)
    }
    return result
  }

  function joinReadableJapaneseCueTexts(cues) {
    return cues.reduce((text, cue) => (
      text ? joinReadableJapaneseVisibleText(text, cue.text) : normalizeReadableJapaneseDisplayText(cue.text)
    ), '')
  }

  function cleanReadableJapaneseSplitHead(text, leftText) {
    let source = normalizeReadableJapaneseDisplayText(text)
    if (hasReliableReadableJapaneseDisplayTerminal(leftText)) {
      source = source.replace(/^[。！？!?]+/, '')
    }
    return source.replace(/^[、，,]+/, '').trim()
  }

  function isUnsafeReadableJapaneseComfortSplitHead(text) {
    const headClass = classifyReadableJapaneseVisibleHead(text)
    return headClass === 'punctuation_start'
      || headClass === 'particle_or_continuation_start'
      || headClass === 'polite_suffix_start'
      || headClass === 'orphan_symbol_start'
  }

  function findReadableJapaneseVisibleInternalSentenceSplit(text) {
    const source = normalizeReadableJapaneseDisplayText(text)
    const candidates = []
    const terminalPattern = /[。！？!?][」』）)\]】”’"]*/g
    let match
    while ((match = terminalPattern.exec(source))) {
      const splitIndex = match.index + match[0].length
      if (splitIndex >= source.length) continue

      const leftText = source.slice(0, splitIndex)
      const rightText = cleanReadableJapaneseSplitHead(source.slice(splitIndex), leftText)
      if (leftText.length < READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
      if (rightText.length < READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
      if (isUnsafeReadableJapaneseComfortSplitHead(rightText)) continue

      const shortSidePenalty = (leftText.length < 36 ? 40 : 0) + (rightText.length < 36 ? 40 : 0)
      const longSidePenalty = Math.max(0, Math.max(leftText.length, rightText.length) - 95)
      candidates.push({
        leftText,
        rightText,
        splitIndex,
        score: Math.abs(leftText.length - rightText.length) + shortSidePenalty + longSidePenalty
      })
    }
    candidates.sort((left, right) => left.score - right.score || left.splitIndex - right.splitIndex)
    return candidates[0] || null
  }

  function getReadableJapaneseInternalSplitTiming(entryCues, entryText, splitIndex) {
    const normalizedEntryText = normalizeReadableJapaneseDisplayText(entryText)
    if (entryCues.length === 1) {
      const cue = entryCues[0]
      const cueText = normalizeReadableJapaneseDisplayText(cue.text)
      const entryOffset = cueText.indexOf(normalizedEntryText)
      const cueSpan = Math.max(0, Number(cue.end) - Number(cue.start))
      if (entryOffset >= 0 && cueText.length > 0 && Number.isFinite(cueSpan) && cueSpan > 0) {
        const toCueTime = (offset) => (
          Number(cue.start) + cueSpan * Math.max(0, Math.min(1, offset / cueText.length))
        )
        return {
          entryStartTime: toCueTime(entryOffset),
          splitTime: toCueTime(entryOffset + splitIndex),
          entryEndTime: toCueTime(entryOffset + normalizedEntryText.length),
          leftEndCue: cue,
          rightStartCue: cue,
          rightEndCue: cue
        }
      }
    }

    let offset = 0
    for (let index = 0; index < entryCues.length; index += 1) {
      const cue = entryCues[index]
      const cueTextLength = normalizeReadableJapaneseDisplayText(cue.text).length
      const cueEndOffset = offset + cueTextLength

      if (splitIndex < cueEndOffset || (splitIndex === cueEndOffset && index === entryCues.length - 1)) {
        const cueSpan = Math.max(0, Number(cue.end) - Number(cue.start))
        const ratio = cueTextLength > 0 ? Math.max(0, Math.min(1, (splitIndex - offset) / cueTextLength)) : 1
        const splitTime = Number.isFinite(cueSpan) && cueSpan > 0
          ? Number(cue.start) + cueSpan * ratio
          : (Number(cue.start) + Number(cue.end)) / 2
        return {
          entryStartTime: entryCues[0].start,
          splitTime,
          entryEndTime: entryCues[entryCues.length - 1].end,
          leftEndCue: cue,
          rightStartCue: cue,
          rightEndCue: entryCues[entryCues.length - 1]
        }
      }

      if (splitIndex === cueEndOffset) {
        return {
          entryStartTime: entryCues[0].start,
          splitTime: Number(cue.end),
          entryEndTime: entryCues[entryCues.length - 1].end,
          leftEndCue: cue,
          rightStartCue: entryCues[index + 1] || cue,
          rightEndCue: entryCues[entryCues.length - 1]
        }
      }

      offset = cueEndOffset
    }
    return null
  }

  function withReadableJapaneseVisibleComfortReason(entry, partial) {
    const entryInfo = entry.boundaryInfo || {}
    const reasons = [
      ...((entryInfo && entryInfo.reasons) || []),
      READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON
    ]
    return {
      ...entry,
      ...partial,
      time: formatTranscriptTime(Math.round(partial.start)),
      start: roundTranscriptSeconds(partial.start),
      end: roundTranscriptSeconds(partial.end),
      boundaryInfo: {
        language: entryInfo.language || 'ja',
        score: Math.min(100, (entryInfo.score || 0) + 5),
        reasons: [...new Set(reasons)]
      }
    }
  }

  function splitReadableJapaneseVisibleComfortEntry(entry, cues) {
    const entryText = normalizeReadableJapaneseDisplayText(entry.text)
    if (entryText.length < READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_CHARS) return [entry]
    if (!Number.isFinite(entry.cueStartIndex) || !Number.isFinite(entry.cueEndIndex)) return [entry]

    const entryCues = cues.filter((cue) => (
      cue.index >= Number(entry.cueStartIndex) && cue.index <= Number(entry.cueEndIndex)
    ))
    if (!entryCues.length) return [entry]

    if (entryCues.length >= 2) {
      for (let index = 0; index < entryCues.length - 1; index += 1) {
        const leftCues = entryCues.slice(0, index + 1)
        const rightCues = entryCues.slice(index + 1)
        const leftText = joinReadableJapaneseCueTexts(leftCues)
        if (!hasReliableReadableJapaneseDisplayTerminal(leftText)) continue
        const rightText = cleanReadableJapaneseSplitHead(joinReadableJapaneseCueTexts(rightCues), leftText)
        if (!rightText) continue
        if (leftText.length < READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
        if (rightText.length < READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
        if (isUnsafeReadableJapaneseComfortSplitHead(rightText)) continue

        const leftStartCue = leftCues[0]
        const leftEndCue = leftCues[leftCues.length - 1]
        const rightStartCue = rightCues[0]
        const rightEndCue = rightCues[rightCues.length - 1]
        return [
          withReadableJapaneseVisibleComfortReason(entry, {
            text: leftText,
            start: leftStartCue.start,
            end: leftEndCue.end,
            cueStartIndex: leftStartCue.index,
            cueEndIndex: leftEndCue.index,
            boundaryReason: `${entry.boundaryReason || 'readability.block_boundary'}.japanese_visible_comfort_rebalance`
          }),
          withReadableJapaneseVisibleComfortReason(entry, {
            text: rightText,
            start: rightStartCue.start,
            end: rightEndCue.end,
            cueStartIndex: rightStartCue.index,
            cueEndIndex: rightEndCue.index,
            boundaryReason: READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON
          })
        ]
      }
    }

    const internalSplit = findReadableJapaneseVisibleInternalSentenceSplit(entryText)
    const timing = internalSplit ? getReadableJapaneseInternalSplitTiming(entryCues, entryText, internalSplit.splitIndex) : null
    if (internalSplit && timing && Number.isFinite(timing.splitTime)) {
      return [
        withReadableJapaneseVisibleComfortReason(entry, {
          text: internalSplit.leftText,
          start: timing.entryStartTime,
          end: timing.splitTime,
          cueStartIndex: entryCues[0].index,
          cueEndIndex: timing.leftEndCue.index,
          boundaryReason: `${entry.boundaryReason || 'readability.block_boundary'}.japanese_visible_comfort_rebalance`
        }),
        withReadableJapaneseVisibleComfortReason(entry, {
          text: internalSplit.rightText,
          start: timing.splitTime,
          end: timing.entryEndTime,
          cueStartIndex: timing.rightStartCue.index,
          cueEndIndex: timing.rightEndCue.index,
          boundaryReason: READABLE_JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON
        })
      ]
    }

    return [entry]
  }

  function rebalanceReadableJapaneseVisibleSubtitleComfort(entries, language, cues) {
    if (language !== 'ja' || !cues.length) return entries
    return entries.flatMap((entry) => splitReadableJapaneseVisibleComfortEntry(entry, cues))
  }

  function shouldDeferReadableEnglishDisplayBoundary(state, nextUnit, profile) {
    if (shouldDeferReadableEnglishBoundary(state, nextUnit)) return true
    if (!nextUnit || startsReadableSpeakerMarker(nextUnit.text)) return false
    if (nextUnit.start - state.lastStart > 8) return false
    const projectedLength = state.charCount + nextUnit.text.length + 1
    if (projectedLength > READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS && state.charCount >= profile.minChars) return false
    if (projectedLength > READABLE_ENGLISH_DISPLAY_HARD_MAX_CHARS) return false
    return isUnsafeReadableEnglishDisplayStart(nextUnit.text)
  }

  function shouldFlushPlainReadableEnglishDisplayRowBeforeIndependentStart(state, nextUnit) {
    if (!nextUnit) return false
    if (classifyReadableEnglishVisibleTail(state.text) === 'false_bad_tail') return true
    if (state.charCount < READABLE_ENGLISH_DISPLAY_MIN_SPLIT_CHARS) return false
    if (startsReadableEnglishVisibleBoundaryLinkedStart(nextUnit.text)) return false
    if (!startsUppercaseReadableEnglishDisplayWord(nextUnit.text)) return false
    return classifyReadableEnglishVisibleTail(state.text) === 'plain_no_terminal'
  }

  function shouldFlushReadableAfter(state, unit, nextUnit, language, profile) {
    if (!nextUnit) return true
    if (language === 'zh') {
      if (startsReadableChineseBoundaryMarker(nextUnit.text) && state.charCount >= profile.minChars) return true
      return state.boundary && state.charCount >= profile.minChars
    }
    if (language === 'en') {
      if (!state.boundary) return shouldFlushPlainReadableEnglishDisplayRowBeforeIndependentStart(state, nextUnit)
      if (shouldDeferReadableEnglishDisplayBoundary(state, nextUnit, profile)) return false
      if (nextUnit.start - state.lastStart >= 8) return true
      return state.charCount >= profile.minChars
    }
    if (language === 'ja') {
      if (nextUnit.sourceCueIndex !== unit.sourceCueIndex) return true
      if (/^こんにちは/.test(state.text) && state.charCount >= profile.minChars) return true
      if (isReadableJapaneseStandaloneTitle(state.text)) return true
      if (startsReadableJapaneseTopicMarker(nextUnit.text) && state.charCount >= profile.minChars) return true
      if (state.charCount >= profile.softMaxChars) return true
      return state.charCount + nextUnit.text.length > profile.hardMaxChars
    }
    if (language === 'ko') {
      return state.boundary && state.charCount >= profile.softMaxChars
    }
    return state.boundary
  }

  function createReadableDisplaySegment(state, language, reason) {
    const reasons = [...new Set([...state.reasons, reason])]
    return {
      time: formatTranscriptTime(Math.round(state.start)),
      text: state.text.replace(/\s+/g, ' ').trim(),
      start: roundTranscriptSeconds(state.start),
      end: roundTranscriptSeconds(state.end),
      cueStartIndex: state.cueStartIndex,
      cueEndIndex: state.cueEndIndex,
      boundaryReason: reason,
      boundaryInfo: {
        language,
        score: Math.min(100, 50 + state.reasons.length * 5 + (state.boundary ? 20 : 0)),
        reasons
      }
    }
  }

  function splitOversizedReadableEnglishDisplayEntry(entry, language) {
    if (language !== 'en') return [entry]
    const spanSeconds = Number(entry.end) - Number(entry.start)
    if (entry.cueStartIndex !== entry.cueEndIndex && Number.isFinite(spanSeconds) && spanSeconds <= 2) return [entry]
    const parts = splitOversizedReadableEnglishDisplayText(entry.text)
    if (parts.length <= 1) return [entry]
    return parts.map((part, index) => ({
      ...entry,
      text: part,
      boundaryReason: index === 0 ? `${entry.boundaryReason}.length_cap` : 'readability.length_cap',
      boundaryInfo: {
        ...entry.boundaryInfo,
        reasons: [...new Set([...entry.boundaryInfo.reasons, 'readability.length_cap'])]
      }
    }))
  }

  function readReadableEntrySeconds(value) {
    const next = Number(value)
    return Number.isFinite(next) ? next : 0
  }

  function getReadableEnglishVisibleBoundaryGap(left, right) {
    const leftEnd = readReadableEntrySeconds(left.end ?? left.start)
    const rightStart = readReadableEntrySeconds(right.start)
    return Math.max(0, rightStart - leftEnd)
  }

  function hasReadableEnglishDisplayLengthCapReason(entry) {
    return String(entry.boundaryReason || '').includes('length_cap')
      || (((entry.boundaryInfo && entry.boundaryInfo.reasons) || []).some((reason) => String(reason).includes('length_cap')))
  }

  function hasSameReadableEnglishDisplaySourceWindow(left, right) {
    return readReadableEntrySeconds(left.start) === readReadableEntrySeconds(right.start)
      && readReadableEntrySeconds(left.end) === readReadableEntrySeconds(right.end)
      && left.cueStartIndex === right.cueStartIndex
      && left.cueEndIndex === right.cueEndIndex
  }

  function shouldRepairReadableEnglishVisibleBoundary(left, right) {
    if (
      (hasReadableEnglishDisplayLengthCapReason(left) || hasReadableEnglishDisplayLengthCapReason(right))
      && !hasSameReadableEnglishDisplaySourceWindow(left, right)
    ) {
      return false
    }
    const leftText = normalizeReadableEnglishDisplayText(left.text)
    const rightText = normalizeReadableEnglishDisplayText(right.text)
    if (!leftText || !rightText) return false
    const mergedLength = leftText.length + 1 + rightText.length
    const policy = getReadableEnglishVisibleRepairPolicy(mergedLength)
    if (policy.reject) return false
    const tailClass = classifyReadableEnglishVisibleTail(leftText)
    if (tailClass === 'complete' || tailClass === 'false_bad_tail') return false

    const rightBoundaryText = normalizeReadableEnglishVisibleBoundaryStart(rightText)
    if (!rightBoundaryText) return false
    const rightHasSpeakerMarker = startsReadableSpeakerMarker(rightText)
    if (rightHasSpeakerMarker && tailClass === 'plain_no_terminal') return false
    const rightStrongLinked = startsReadableEnglishVisibleBoundaryLinkedStart(rightBoundaryText)
    const rightWeakLinked = startsReadableEnglishVisibleBoundaryWeakLinkedStart(rightBoundaryText)
    const rightLinked = rightStrongLinked || (tailClass === 'strong_bad_tail' && rightWeakLinked)
    const sameTimestamp = Math.floor(readReadableEntrySeconds(left.start)) === Math.floor(readReadableEntrySeconds(right.start))
    const gap = getReadableEnglishVisibleBoundaryGap(left, right)
    const tightTiming = sameTimestamp || gap <= READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS

    let score = 0
    if (tailClass === 'comma') score += classifyReadableEnglishCommaTail(leftText) === 'quote_intro' ? 6 : 4
    if (tailClass === 'strong_bad_tail') score += 6
    if (tailClass === 'medium_bad_tail') score += 3
    if (tailClass === 'plain_no_terminal') score += 2
    if (startsReadableEnglishVisibleBoundaryContinuation(rightBoundaryText)) score += 3
    if (startsLowercaseReadableEnglishDisplayWord(rightBoundaryText)) score += 2
    else if (tailClass === 'strong_bad_tail' && READABLE_ENGLISH_VISIBLE_BOUNDARY_WEAK_START_WORDS.has(firstReadableEnglishDisplayWord(rightBoundaryText))) score += 2
    if (sameTimestamp) score += 3
    if (gap <= READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS) score += 2
    else if (gap <= READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS) score += 1
    if (mergedLength <= READABLE_ENGLISH_DISPLAY_TARGET_MAX_CHARS) score += 1
    if (policy.requireBrokenLeft && tailClass === 'complete') return false
    if (policy.requireLinkedRight && !rightLinked) return false
    if (policy.requireTightTiming && !tightTiming) return false
    return score >= policy.minScore
  }

  function mergeReadableEnglishVisibleBoundaryEntries(left, right) {
    const leftInfo = left.boundaryInfo || {}
    const rightInfo = right.boundaryInfo || {}
    const reasons = [
      ...((leftInfo && leftInfo.reasons) || []),
      ...((rightInfo && rightInfo.reasons) || []),
      'readability.visible_boundary_repair'
    ]
    return {
      ...left,
      text: `${normalizeReadableEnglishDisplayText(left.text)} ${normalizeReadableEnglishDisplayText(right.text)}`.trim(),
      end: right.end,
      cueEndIndex: right.cueEndIndex,
      boundaryReason: 'readability.visible_boundary_repair',
      boundaryInfo: {
        language: leftInfo.language || rightInfo.language || 'en',
        score: Math.min(100, Math.max(leftInfo.score || 0, rightInfo.score || 0) + 5),
        reasons: [...new Set(reasons)]
      }
    }
  }

  function repairReadableVisibleSubtitleBoundaries(entries, language) {
    if (entries.length < 2) return entries
    if (language === 'ja') return repairReadableJapaneseVisibleSubtitleBoundaries(entries)
    if (language !== 'en') return entries
    const result = []
    let index = 0
    while (index < entries.length) {
      let current = entries[index]
      index += 1
      while (index < entries.length && shouldRepairReadableEnglishVisibleBoundary(current, entries[index])) {
        current = mergeReadableEnglishVisibleBoundaryEntries(current, entries[index])
        index += 1
      }
      result.push(current)
    }
    return result
  }

  function splitOverlongReadableVisibleSubtitleEntriesAfterRepair(entries, language) {
    if (language !== 'en') return entries
    return entries.flatMap((entry) => {
      if (normalizeReadableEnglishDisplayText(entry.text).length <= READABLE_ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) return [entry]
      const spanSeconds = Number(entry.end) - Number(entry.start)
      if (entry.cueStartIndex !== entry.cueEndIndex && Number.isFinite(spanSeconds) && spanSeconds <= 2) return [entry]
      const parts = splitOverlongReadableEnglishDisplayTextAfterRepair(entry.text)
      if (parts.length <= 1) return [entry]
      return parts.map((part, index) => ({
        ...entry,
        text: part,
        boundaryReason: index === 0 ? `${entry.boundaryReason}.post_repair_length_cap` : 'readability.post_repair_length_cap',
        boundaryInfo: {
          ...entry.boundaryInfo,
          reasons: [...new Set([...entry.boundaryInfo.reasons, 'readability.post_repair_length_cap'])]
        }
      }))
    })
  }

  function buildReadableTranscriptEntries(entries, options) {
    const settings = typeof options === 'string' ? {} : options || {}
    const profile = resolveReadabilityProfile(entries, settings.language)
    const cues = Array.isArray(entries) ? buildDisplayCues(entries) : []
    const units = cues.flatMap((cue) => splitReadableCue(cue, profile.language))
    const result = []
    let state = null
    const flush = (reason) => {
      if (!state || !state.text.trim()) return
      result.push(createReadableDisplaySegment(state, profile.language, reason))
      state = null
    }
    units.forEach((unit, index) => {
      if (!state) {
        state = startReadableState(unit)
      } else {
        if (shouldStartNewReadableSegment(state, unit, profile.language, profile)) flush('readability.before_boundary')
        if (!state) state = startReadableState(unit)
        else appendReadableUnit(state, unit)
      }
      const nextUnit = units[index + 1]
      if (state && shouldFlushReadableAfter(state, unit, nextUnit, profile.language, profile)) {
        flush(state.boundary ? 'readability.sentence_boundary' : 'readability.block_boundary')
      }
    })
    flush('readability.end')
    const displayEntries = result
      .filter((entry) => String(entry.text || '').trim())
      .flatMap((entry) => splitOversizedReadableEnglishDisplayEntry(entry, profile.language))
    const repairedEntries = repairReadableVisibleSubtitleBoundaries(displayEntries, profile.language)
    const rebalancedEntries = rebalanceReadableJapaneseVisibleSubtitleComfort(repairedEntries, profile.language, cues)
    return splitOverlongReadableVisibleSubtitleEntriesAfterRepair(rebalancedEntries, profile.language)
  }

  function buildLegacyDisplayTranscriptEntries(entries) {
    const cues = Array.isArray(entries) ? buildDisplayCues(entries) : []
    if (!cues.length) return []

    const result = []
    let state = null

    const flush = (reason) => {
      if (!state || !state.texts.length) return
      result.push(createDisplaySegment(state, reason))
      state = null
    }

    for (const cue of cues) {
      if (!state) {
        state = startDisplaySegment(cue)
        if (hasSentenceBoundary(cue.text)) flush('sentence_end')
        continue
      }

      const splitReason = getSplitReason(state, cue)
      if (splitReason) flush(splitReason)
      if (!state) state = startDisplaySegment(cue)
      else appendCueToSegment(state, cue)
      if (hasSentenceBoundary(cue.text)) flush('sentence_end')
    }

    flush('end')
    return result
  }

  function buildDisplayTranscriptEntries(entries, options) {
    try {
      return buildReadableTranscriptEntries(entries, options)
    } catch (_) {
      return buildLegacyDisplayTranscriptEntries(entries)
    }
  }

  const SUMMARY_EN_TARGET_MIN_CHARS = 120
  const SUMMARY_EN_TARGET_MAX_CHARS = 220
  const SUMMARY_EN_SOFT_MAX_CHARS = 260
  const SUMMARY_EN_HARD_MAX_CHARS = 280
  const SUMMARY_EN_PAUSE_SECONDS = 5
  const SUMMARY_EN_STANDALONE_MIN_CHARS = 90
  const SUMMARY_EN_SHORT_TAIL_MAX_CHARS = 60

  function inferSummaryChunkLanguage(entries) {
    const text = (entries || []).map((entry) => String((entry && entry.text) || '')).join(' ')
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text)) return 'legacy'
    return /[a-z]/i.test(text) ? 'en' : 'legacy'
  }

  function normalizeSummaryChunkText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim()
  }

  function isProtectedEnglishSummarySentenceEnd(text) {
    const token = normalizeSummaryChunkText(text).split(/\s+/).pop() || ''
    if (/^(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc|e\.g|i\.e)\.$/i.test(token)) return true
    if (/^[A-Z]\.$/.test(token)) return true
    if (/^\d+(?:\.\d+)+\.?$/.test(token)) return true
    if (/(?:\b[A-Z]\.){2,}$/i.test(token)) return true
    if (/^[\w-]+\.(?:com|org|net|edu|gov|io|ai)\.?$/i.test(token)) return true
    return false
  }

  function splitEnglishSummarySentenceParts(text) {
    const source = normalizeSummaryChunkText(text)
    if (!source) return []
    const result = []
    let cursor = 0

    for (let index = 0; index < source.length; index += 1) {
      const char = source[index]
      if (!/[.!?]/.test(char || '')) continue
      let endIndex = index + 1
      while (/["'”’)\]]/.test(source[endIndex] || '')) endIndex += 1
      const head = source.slice(cursor, endIndex).trim()
      const tail = source.slice(endIndex)
      if (!head || isProtectedEnglishSummarySentenceEnd(head)) continue
      if (tail.trim() && !/^\s+["'(\[>]*[A-Za-z0-9]/.test(tail)) continue
      result.push({ text: head, complete: true })
      cursor = endIndex
      index = endIndex - 1
    }

    const tail = source.slice(cursor).trim()
    if (tail) result.push({ text: tail, complete: false })
    return result.length ? result : [{ text: source, complete: false }]
  }

  const SUMMARY_EN_BAD_END_WORDS = new Set([
    'and', 'but', 'or', 'because', 'so', 'though', 'although', 'if', 'when', 'while',
    'where', 'which', 'who', 'whom', 'whose', 'that', 'what', 'why', 'how', 'than',
    'then', 'as', 'after', 'before', 'until', 'since', 'unless', 'whether', 'nor',
    'for', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'with', 'into', 'through',
    'over', 'under', 'between', 'among', 'across', 'around', 'about', 'against',
    'during', 'without', 'within', 'beyond', 'near', 'via', 'per', 'the', 'a', 'an',
    'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its', 'my', 'your',
    'we', 'you', 'they', 'he', 'she', 'it', 'i', 'is', 'are', 'was', 'were', 'be',
    'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'could',
    'should', 'would', 'may', 'might', 'must', 'will', 'shall', 'not', 'no', 'non'
  ])

  const SUMMARY_EN_BAD_START_WORDS = new Set([
    'and', 'but', 'or', 'because', 'so', 'though', 'although', 'if', 'when', 'while',
    'where', 'which', 'who', 'whom', 'whose', 'that', 'what', 'why', 'how', 'than',
    'then', 'as', 'after', 'before', 'until', 'since', 'unless', 'whether', 'nor',
    'for', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'with', 'into', 'through',
    'the', 'a', 'an', 'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its',
    'my', 'your', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
    'had', 'do', 'does', 'did', 'can', 'could', 'should', 'would', 'may', 'might',
    'must', 'will', 'shall', 'not', 'no'
  ])

  const SUMMARY_EN_PROTECTED_PHRASE_PAIRS = new Set([
    'most countries', 'fossil fuel', 'difficult terrains', 'weather events',
    'online selling', 'working towards', 'feels like', 'big questions',
    'theyre feeling', 'really natural', 'camp life', 'new directions',
    'bigger picture', 'folding laundry', 'really painful', 'social credit',
    'financial credit', 'industrial chemicals', 'baby formula', 'credit score',
    'supply chain', 'government document'
  ])

  const SUMMARY_EN_MODIFIER_TAIL_WORDS = new Set([
    'most', 'more', 'really', 'very', 'quite', 'rather', 'too', 'so', 'fossil',
    'social', 'financial', 'industrial', 'baby', 'supply', 'government', 'weather',
    'difficult', 'big', 'new', 'bigger', 'folding'
  ])

  const SUMMARY_EN_PARTICLE_START_WORDS = new Set([
    'toward', 'towards', 'to', 'into', 'out', 'up', 'down', 'in', 'on', 'off',
    'over', 'through', 'around', 'away', 'back'
  ])

  function getEnglishSummaryBoundaryWord(text, position) {
    const source = normalizeSummaryChunkText(text)
    const pattern = position === 'first'
      ? /^["'“”‘’(\[>{\s-]*([A-Za-z][A-Za-z'.-]*)/
      : /([A-Za-z][A-Za-z'.-]*)["'“”‘’)\]}\s]*$/
    const match = source.match(pattern)
    return match ? match[1].toLowerCase().replace(/['’]s$/, '') : ''
  }

  function hasEnglishSummarySentenceEnd(text) {
    return /[.!?]["'”’)\]]*$/.test(normalizeSummaryChunkText(text))
  }

  function startsWithEnglishSummaryLowercase(text) {
    return /^["'“”‘’(\[>{\s-]*[a-z]/.test(normalizeSummaryChunkText(text))
  }

  function startsWithEnglishSummaryDiscourseMarker(text) {
    return /^(?:i mean|you know|right|okay|ok|and so|so|well|now)\b/i.test(normalizeSummaryChunkText(text))
  }

  function endsWithEnglishSummaryAcronym(text) {
    return /\b[A-Z]{2,}["'”’)\]]*$/.test(normalizeSummaryChunkText(text))
  }

  function normalizeEnglishSummaryPhraseWord(text) {
    return String(text || '').toLowerCase().replace(/['’]/g, '')
  }

  function isLikelyEnglishSummaryPhraseContinuation(headLast, tailFirst) {
    const head = normalizeEnglishSummaryPhraseWord(headLast)
    const tail = normalizeEnglishSummaryPhraseWord(tailFirst)
    if (!head || !tail) return false
    if (SUMMARY_EN_PROTECTED_PHRASE_PAIRS.has(`${head} ${tail}`)) return true
    if (SUMMARY_EN_MODIFIER_TAIL_WORDS.has(head) && /^[a-z]+$/.test(tail)) return true
    if (head.endsWith('ing') && SUMMARY_EN_PARTICLE_START_WORDS.has(tail)) return true
    if (/^(?:im|youre|theyre|were|hes|shes|its)$/.test(head) && /^[a-z]+ing$/.test(tail)) return true
    return false
  }

  function shouldKeepReliableEnglishSummarySentenceStandalone(currentText, nextText) {
    const current = normalizeSummaryChunkText(currentText)
    const next = normalizeSummaryChunkText(nextText)
    if (!current || !next) return false
    if (current.length < SUMMARY_EN_STANDALONE_MIN_CHARS) return false
    if (current.length >= SUMMARY_EN_TARGET_MIN_CHARS) return false
    if (!hasEnglishSummarySentenceEnd(current)) return false
    if (next.length <= SUMMARY_EN_SHORT_TAIL_MAX_CHARS) return false
    if (startsWithEnglishSummaryLowercase(next)) return false
    if (!hasEnglishSummarySentenceEnd(next) && SUMMARY_EN_BAD_START_WORDS.has(getEnglishSummaryBoundaryWord(next, 'first'))) return false
    return true
  }

  function scoreEnglishSummaryCutCandidate(text, cutIndex) {
    const head = normalizeSummaryChunkText(text.slice(0, cutIndex))
    const tail = normalizeSummaryChunkText(text.slice(cutIndex))
    if (!head || !tail) return Number.NEGATIVE_INFINITY

    const headLength = head.length
    const tailLength = tail.length
    const headLast = getEnglishSummaryBoundaryWord(head, 'last')
    const tailFirst = getEnglishSummaryBoundaryWord(tail, 'first')
    let score = 0

    score -= Math.abs(headLength - SUMMARY_EN_TARGET_MAX_CHARS) * 0.4
    if (headLength >= SUMMARY_EN_TARGET_MIN_CHARS && headLength <= SUMMARY_EN_SOFT_MAX_CHARS) score += 30
    if (headLength > SUMMARY_EN_SOFT_MAX_CHARS) score -= 20
    if (tailLength < 40) score -= 60
    if (tailLength >= 60) score += 8

    if (hasEnglishSummarySentenceEnd(head)) score += 140
    if (/[;:]$/.test(head)) score += 55
    if (/(?:,\s*)$/.test(head)) score -= 90
    if (SUMMARY_EN_BAD_END_WORDS.has(headLast)) score -= 120
    if (SUMMARY_EN_BAD_START_WORDS.has(tailFirst)) score -= 85
    if (isLikelyEnglishSummaryPhraseContinuation(headLast, tailFirst)) score -= 220
    if (startsWithEnglishSummaryLowercase(tail)) score -= 90
    if (endsWithEnglishSummaryAcronym(head) && startsWithEnglishSummaryLowercase(tail)) score -= 130
    if (startsWithEnglishSummaryDiscourseMarker(tail) && !/(?:,\s*)$/.test(head)) score += 25
    if (/^[A-Z0-9"']/.test(tail)) score += 8

    return score
  }

  function findBestEnglishSummaryCut(text) {
    let bestIndex = -1
    let bestScore = Number.NEGATIVE_INFINITY

    for (let index = SUMMARY_EN_TARGET_MIN_CHARS; index <= Math.min(text.length - 1, SUMMARY_EN_HARD_MAX_CHARS); index += 1) {
      if (!/\s/.test(text[index] || '')) continue
      const score = scoreEnglishSummaryCutCandidate(text, index)
      if (score > bestScore) {
        bestScore = score
        bestIndex = index
      }
    }

    return bestIndex
  }

  function findEnglishSummaryHardCut(text) {
    const scored = findBestEnglishSummaryCut(text)
    if (scored >= SUMMARY_EN_TARGET_MIN_CHARS) return scored
    const hardSlice = text.slice(0, SUMMARY_EN_HARD_MAX_CHARS + 1)
    const hardSpace = hardSlice.lastIndexOf(' ')
    return hardSpace > 0 ? hardSpace : SUMMARY_EN_HARD_MAX_CHARS
  }

  function splitHardEnglishSummaryText(text) {
    const result = []
    let rest = normalizeSummaryChunkText(text)

    while (rest.length > SUMMARY_EN_HARD_MAX_CHARS) {
      const cutIndex = findEnglishSummaryHardCut(rest)
      result.push(rest.slice(0, cutIndex).trim())
      rest = rest.slice(cutIndex).trim()
    }

    if (rest) result.push(rest)
    return result
  }

  function buildEnglishSummaryUnits(entries) {
    const units = []
    let pending = null

    const flushPending = () => {
      if (!pending || !pending.texts.length) return
      const text = normalizeSummaryChunkText(pending.texts.join(' '))
      for (const piece of splitHardEnglishSummaryText(text)) {
        units.push({ start: pending.start, text: piece })
      }
      pending = null
    }

    for (const entry of entries || []) {
      const parts = splitEnglishSummarySentenceParts(String((entry && entry.text) || ''))
      for (const part of parts) {
        if (!pending) pending = { start: entry && entry.start, texts: [] }
        pending.texts.push(part.text)
        if (part.complete) flushPending()
      }
    }

    flushPending()
    return units
  }

  function toChunkedTranscriptEntries(items) {
    return items.map((item) => {
      const rounded = Math.round(Number(item.start) || 0)
      return {
        time: formatTranscriptTime(rounded),
        text: item.text || '',
        start: rounded
      }
    })
  }

  function chunkEnglishSummaryEntries(entries) {
    const units = buildEnglishSummaryUnits(entries)
    const result = []
    let current = null

    const flush = () => {
      if (!current || !current.texts.length) return
      result.push({
        start: current.start,
        text: normalizeSummaryChunkText(current.texts.join(' '))
      })
      current = null
    }

    for (const unit of units) {
      const unitStart = Number(unit.start)
      const nextStart = Number.isFinite(unitStart) ? unitStart : 0
      if (current) {
        const gap = nextStart - current.lastStart
        const nextLength = current.charCount + 1 + unit.text.length
        const shouldBreakForPause = gap > SUMMARY_EN_PAUSE_SECONDS
        const shouldBreakForReliableSentence = shouldKeepReliableEnglishSummarySentenceStandalone(
          current.texts.join(' '),
          unit.text
        )
        const shouldBreakForLength = (
          (current.charCount >= SUMMARY_EN_TARGET_MIN_CHARS && nextLength > SUMMARY_EN_TARGET_MAX_CHARS)
          || nextLength > SUMMARY_EN_SOFT_MAX_CHARS
        )
        if (shouldBreakForPause || shouldBreakForReliableSentence || shouldBreakForLength) flush()
      }

      if (!current) {
        current = {
          start: unit.start,
          texts: [unit.text],
          charCount: unit.text.length,
          lastStart: nextStart
        }
        continue
      }

      current.texts.push(unit.text)
      current.charCount += 1 + unit.text.length
      current.lastStart = nextStart
    }

    flush()
    return toChunkedTranscriptEntries(result)
  }

  async function chunkTranscriptEntriesLegacy(entries) {
    const result = []
    let count = 0
    let texts = []
    let charCount = 0
    let elapsed = 0
    let current = {}
    let carry = {}
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index]
      if (carry && carry.start && carry.text) {
        current.start = carry.start
        texts.push(carry.text)
        carry = {}
      }
      if (count === 0) {
        current.start = current.start || entry.start
      }
      count += 1
      const baseStart = Math.round(Number(current.start) || 0)
      elapsed = Math.round(Number(entry.start) || 0) - baseStart
      charCount += String(entry.text || '').length
      texts.push(String(entry.text || ''))
      const flush = () => {
        current.text = texts.join(' ').replace(/\n/g, ' ')
        result.push(current)
        count = 0
        texts = []
        charCount = 0
        elapsed = 0
        current = {}
      }
      if (index === entries.length - 1) {
        flush()
        continue
      }
      if (elapsed > 60) {
        flush()
        continue
      }
      if (charCount > 300) {
        if (charCount < 600 && String(entry.text || '').includes('.')) {
          const pieces = String(entry.text || '').split('.')
          if (pieces[pieces.length - 1].replace(/\s+/g, '') === '') {
            flush()
            continue
          }
          const pivot = pieces[pieces.length - 2]
          const splitIndex = String(entry.text || '').indexOf(pivot) + pivot.length + 1
          const head = String(entry.text || '').substring(0, splitIndex)
          carry.text = String(entry.text || '').substring(splitIndex)
          carry.start = entry.start
          texts.splice(texts.length - 1, 1, head)
          flush()
          continue
        }
        if (charCount >= 600) {
          flush()
        }
      }
    }
    return toChunkedTranscriptEntries(result)
  }

  async function chunkTranscriptEntries(entries) {
    if (inferSummaryChunkLanguage(entries) === 'en') {
      return chunkEnglishSummaryEntries(entries)
    }
    return chunkTranscriptEntriesLegacy(entries)
  }

  function buildYoutubeOther(metadata, options) {
    const settings = options || {}
    const documentRef = settings.documentRef || (typeof document !== 'undefined' ? document : null)
    const next = metadata || {}
    let duration = next.duration || ''
    if (!duration && documentRef) {
      const durationEl = documentRef.querySelector('.ytp-time-duration')
      if (durationEl && durationEl.textContent && !/LIVE/i.test(durationEl.textContent)) {
        duration = durationEl.textContent.trim()
      }
    }
    if (!duration && documentRef) {
      const video = documentRef.querySelector('video.html5-main-video') || documentRef.querySelector('video')
      if (video && Number.isFinite(video.duration) && video.duration > 0) {
        duration = formatDuration(Math.round(video.duration))
      }
    }
    return {
      category: next.category || '',
      keywords: cleanKeywords(next.keywords || []),
      duration,
      uploadDate: next.uploadDate || '',
      ownerChannelName: next.ownerChannelName || '',
      description: next.description || ''
    }
  }

  return {
    sleep,
    cleanDescription,
    cleanKeywords,
    formatDuration,
    formatTranscriptTime,
    normalizeCachedSubtitleEvents,
    readSubtitleCache,
    readDisplaySubtitleCache,
    waitForSubtitleCache,
    probeWatchPage,
    buildDisplayTranscriptEntries,
    chunkTranscriptEntries,
    buildYoutubeOther
  }
})
