;(function () {
  if (!/youtube\.com\/watch/.test(location.href)) return

  const SubtitleCore = globalThis.GlaritySubtitleCore || {}
  const GlaritySubtitlePageRuntime = globalThis.GlaritySubtitlePageRuntime || null

  // 竞速标记：记录哪些 videoId 已经抢先写入，防止重复覆盖
  const _raceWon = {}
  const _subtitleBootstrapRunId = {}
  const _spaBootstrapRetryUsed = {}
  let _pathACurrentCtx = null
  let _errorTimer = null
  let _spaBootstrapRetryTimer = null
  const DIAG_KEY_PREFIX = '__glaritySubtitleDiag__:'
  const ATTEMPT_FIELD_MAP = {
    pathA: 'pathAAttemptState',
    pathB: 'pathBAttemptState',
    pathC: 'pathCAttemptState',
  }
  const PATH_A_DEV_DISABLE_KEY = '__glarityDevDisablePathA__'
  const DEFAULT_ERROR_TIMEOUT_MS = 8000
  const TRACK_CONFIRMED_ERROR_TIMEOUT_MS = 20000
  const INNER_TUBE_CLIENTS = [
    {
      name: 'ANDROID',
      clientVersion: '20.10.38',
      headers: {
        'User-Agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 14)',
      },
    },
    {
      name: 'WEB',
      clientVersion: '2.20250312.01.00',
      needsApiKey: true,
      headers: {
        'X-YouTube-Client-Name': '1',
        'X-YouTube-Client-Version': '2.20250312.01.00',
      },
    },
    {
      name: 'IOS',
      clientVersion: '20.10.4',
      headers: {
        'User-Agent': 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3 like Mac OS X)',
      },
    },
  ]
  const PATH_C_PRIMARY_CLIENT_NAME = 'ANDROID'
  const PATH_C_WEB_DELAY_MS = 250
  const PATH_C_IOS_DELAY_MS = 500

  function getDiagKey(videoId) {
    return `${DIAG_KEY_PREFIX}${videoId}`
  }

  function isPathADevDisabled() {
    try {
      return localStorage.getItem(PATH_A_DEV_DISABLE_KEY) === '1'
    } catch (_) {
      return false
    }
  }

  function createDiagRecordId(videoId) {
    const suffix = Math.random().toString(36).slice(2, 10)
    return `${videoId || 'video'}:${Date.now()}:${suffix}`
  }

  function createDiagBase(videoId) {
    const createdAt = Date.now()
    return {
      videoId,
      createdAt,
      recordId: createDiagRecordId(videoId),
      timingVersion: 1,
      timing: {
        sessionStartedAt: createdAt,
      },
      timingExcludedReason: '',
      pathA: 'no-hit',
      pathB: 'unknown',
      pathC: 'unknown',
      qo0: 'unknown',
      gsc: 'unknown',
      pathAAttemptState: 'not_invoked',
      pathBAttemptState: 'not_invoked',
      pathCAttemptState: 'not_invoked',
      qo0AttemptState: 'not_invoked',
      gscAttemptState: 'not_invoked',
      subtitleState: 'probing',
      winningPath: 'none',
      finalDecision: 'pending',
      finalSource: 'none',
      resolutionType: 'pending',
      bodyFormatsTried: [],
      bodyFormatUsed: '',
      innerTubeClientsTried: [],
      innerTubeClientResults: [],
      innerTubeClientUsed: '',
      innerTubeTrackSource: '',
      innerTubeFinalStatus: '',
      innerTubePlayabilityStatus: '',
      innerTubeCaptionTrackCount: 0,
      trackKindUsed: '',
      trackLanguageUsed: '',
      trackIsAsr: false,
      trackIsTranslated: false,
      htmlFallbackUsed: false,
      htmlFallbackStage: '',
      failureStage: '',
      playerResponseSource: '',
    }
  }

  function readDiag(videoId) {
    if (!videoId) return null
    try {
      return JSON.parse(localStorage.getItem(getDiagKey(videoId)) || 'null')
    } catch (_) {
      return null
    }
  }

  function patchDiag(videoId, patch) {
    if (!videoId) return null
    const current = readDiag(videoId) || createDiagBase(videoId)
    const next = {
      ...current,
      ...(patch || {}),
      timing: {
        ...((current.timing && typeof current.timing === 'object') ? current.timing : {}),
        ...((patch && patch.timing && typeof patch.timing === 'object') ? patch.timing : {}),
      },
      updatedAt: Date.now()
    }
    localStorage.setItem(getDiagKey(videoId), JSON.stringify(next))
    return next
  }

  function initDiag(videoId) {
    if (!videoId) return
    patchDiag(videoId, createDiagBase(videoId))
  }

  function pushDiagListValue(videoId, key, value) {
    if (!videoId || !key || !value) return null
    const current = readDiag(videoId) || createDiagBase(videoId)
    const next = Array.isArray(current[key]) ? current[key].slice() : []
    if (!next.includes(value)) next.push(value)
    return patchDiag(videoId, { [key]: next })
  }

  function pushInnerTubeClientResult(videoId, result) {
    if (!videoId || !result) return null
    const current = readDiag(videoId) || createDiagBase(videoId)
    const next = Array.isArray(current.innerTubeClientResults)
      ? current.innerTubeClientResults.slice()
      : []
    const normalized = {
      client: result.client || '',
      fetchStatus: result.fetchStatus || '',
      httpStatus: Number(result.httpStatus || 0),
      decision: result.decision || '',
      elapsedMs: Number(result.elapsedMs || 0),
      playabilityStatus: result.playabilityStatus || '',
      hasCaptions: !!result.hasCaptions,
      captionTrackCount: Number(result.captionTrackCount || 0),
      enteredBodyFetch: !!result.enteredBodyFetch,
      bodyFetchSuccess: !!result.bodyFetchSuccess,
      lateAfterRace: !!result.lateAfterRace,
    }
    const index = next.findIndex((item) => item && item.client === normalized.client)
    if (index >= 0) next[index] = { ...next[index], ...normalized }
    else next.push(normalized)
    return patchDiag(videoId, { innerTubeClientResults: next.slice(-INNER_TUBE_CLIENTS.length) })
  }

  function finalizePathCStatus(clientResults, diag = {}) {
    const decisions = Array.isArray(clientResults)
      ? clientResults.map((item) => item && item.decision).filter(Boolean)
      : []
    if (!decisions.length) return 'error'
    if (decisions.includes('captcha')) return 'captcha'
    if (decisions.every((decision) => decision === 'soft_blocked')) return 'limited'
    if (!decisions.some((decision) => decision === 'error') && decisions.includes('empty')) return 'empty'
    return 'error'
  }

  function markPathStatus(videoId, pathKey, status, extra = {}) {
    return patchDiag(videoId, {
      [pathKey]: status,
      ...(extra || {})
    })
  }

  function markPathAttemptState(videoId, pathKey, attemptState, extra = {}) {
    const field = ATTEMPT_FIELD_MAP[pathKey]
    if (!field) return null
    return patchDiag(videoId, {
      [field]: attemptState,
      ...(extra || {})
    })
  }

  function markRemainingPathsSkipped(videoId, winningPath) {
    const winningKey = winningPath === 'A' ? 'pathA' : winningPath === 'B' ? 'pathB' : winningPath === 'C' ? 'pathC' : null
    const current = readDiag(videoId) || {}
    ;['pathA', 'pathB', 'pathC'].forEach((pathKey) => {
      if (pathKey === winningKey) return
      const attemptField = ATTEMPT_FIELD_MAP[pathKey]
      const currentState = current[attemptField] || 'not_invoked'
      if (currentState === 'started') {
        patchDiag(videoId, { [attemptField]: 'skipped_after_winner' })
      }
    })
  }

  function buildSuccessMetaPatch(meta = {}) {
    const patch = { failureStage: '' }
    if (meta.bodyFormatUsed) patch.bodyFormatUsed = meta.bodyFormatUsed
    if (meta.innerTubeClientUsed) patch.innerTubeClientUsed = meta.innerTubeClientUsed
    if (meta.innerTubeTrackSource) patch.innerTubeTrackSource = meta.innerTubeTrackSource
    if (meta.trackKindUsed) patch.trackKindUsed = meta.trackKindUsed
    if (meta.trackLanguageUsed) patch.trackLanguageUsed = meta.trackLanguageUsed
    if (typeof meta.trackIsAsr === 'boolean') patch.trackIsAsr = meta.trackIsAsr
    if (typeof meta.trackIsTranslated === 'boolean') patch.trackIsTranslated = meta.trackIsTranslated
    if (typeof meta.htmlFallbackUsed === 'boolean') patch.htmlFallbackUsed = meta.htmlFallbackUsed
    if (meta.htmlFallbackStage) patch.htmlFallbackStage = meta.htmlFallbackStage
    if (meta.playerResponseSource) patch.playerResponseSource = meta.playerResponseSource
    return patch
  }

  function markPathSuccess(videoId, sourcePath, extra = {}) {
    const pathKey = sourcePath === 'A' ? 'pathA' : sourcePath === 'B' ? 'pathB' : sourcePath === 'C' ? 'pathC' : null
    if (!pathKey) return
    markPathStatus(videoId, pathKey, 'success', {
      winningPath: sourcePath,
      finalSource: sourcePath,
      ...buildSuccessMetaPatch(extra)
    })
    markPathAttemptState(videoId, pathKey, 'success')
    markRemainingPathsSkipped(videoId, sourcePath)
  }

  function getPreferredLanguage() {
    return (navigator.language || 'en').toLowerCase()
  }

  function isSubtitleUrl(url) {
    return !!(url && /\/api\/timedtext/.test(url))
  }

  function detectPlayerResponseLiveFlag(playerResponse, expectedVideoId) {
    let obj = playerResponse
    if (!obj) return false
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj) } catch (_) { return false }
    }
    if (!obj || typeof obj !== 'object') return false
    try {
      const vd = obj.videoDetails || {}
      // Ignore stale SPA playerResponse from a previous live watch.
      if (expectedVideoId) {
        if (!vd.videoId || String(vd.videoId) !== String(expectedVideoId)) return false
      }
      // Prefer explicit "now" signals; bare isLiveContent is often true for ended lives.
      const micro = (obj.microformat && obj.microformat.playerMicroformatRenderer) || null
      const lbd = (micro && micro.liveBroadcastDetails) || obj.liveBroadcastDetails || null
      if (lbd && (lbd.isLiveNow === true || lbd.isLiveNow === 'true')) return true
      if (vd.isLive === true || vd.isLive === 'true') return true
      if (obj.playabilityStatus && obj.playabilityStatus.liveStreamability) return true
    } catch (_) { return false }
    return false
  }

  function isVisibleLiveEl(el) {
    if (!el) return false
    try {
      const rect = el.getBoundingClientRect && el.getBoundingClientRect()
      if (rect && (rect.width <= 0 || rect.height <= 0)) return false
    } catch (_) {}
    try {
      const style = window.getComputedStyle ? window.getComputedStyle(el) : null
      if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false
    } catch (_) {}
    return true
  }

  function looksLikeLiveChrome(el) {
    if (!el) return false
    try {
      if (el.matches && el.matches('.ytp-live, .ytp-live *, .ytp-live-badge, .ytp-live-badge *, button.ytp-live-badge, .ytp-time-display.ytp-live, .ytp-time-display.ytp-live *')) {
        return true
      }
    } catch (_) {}
    try {
      const cls = String(el.className || (el.getAttribute && el.getAttribute('class')) || '')
      if (/(?:^|\\s)ytp-live(?:\\s|$)/.test(cls) || /ytp-live-badge/.test(cls)) return true
    } catch (_) {}
    return false
  }

  /** Visible Live chrome only — hidden leftover .ytp-live nodes must not count. */
  function hasVisiblePlayerLiveControl() {
    const selectors = [
      '#movie_player .ytp-time-display.notranslate.ytp-live button',
      '#movie_player .ytp-time-display.ytp-live button',
      '#movie_player .ytp-live-badge',
      'button.ytp-live-badge',
    ]
    for (const sel of selectors) {
      try {
        const nodes = document.querySelectorAll(sel)
        for (const el of nodes) {
          if (!looksLikeLiveChrome(el) && !(el.closest && el.closest('.ytp-live, .ytp-live-badge, .ytp-time-display.ytp-live'))) continue
          if (isVisibleLiveEl(el)) return true
          // parent time-display may carry ytp-live while button is the hit target
          const parent = el.closest && el.closest('.ytp-time-display.ytp-live, .ytp-live')
          if (parent && isVisibleLiveEl(parent)) return true
        }
      } catch (_) {}
    }
    return false
  }

  function isLiveStream(videoId) {
    try {
      if (hasVisiblePlayerLiveControl()) return true
    } catch (_) {}
    try {
      const expected = videoId || new URLSearchParams(location.search).get('v') || ''
      const pr = window.ytInitialPlayerResponse
        || (window.ytplayer && window.ytplayer.config && window.ytplayer.config.args && window.ytplayer.config.args.player_response)
        || null
      if (detectPlayerResponseLiveFlag(pr, expected)) return true
    } catch (_) {}
    return false
  }

  function markLiveSkipDiag(videoId) {
    if (!videoId) return
    patchDiag(videoId, {
      isLive: true,
      noSubtitle: true,
      subtitleState: 'no_subtitle',
      finalDecision: 'no-subtitle',
      resolutionType: 'no-subtitle',
      subtitleSuccess: false,
      winningPath: 'none',
      finalSource: 'none',
      pathA: 'unknown',
      pathB: 'unknown',
      pathC: 'unknown',
      qo0: 'unknown',
      gsc: 'unknown',
      pathAAttemptState: 'not_invoked',
      pathBAttemptState: 'not_invoked',
      pathCAttemptState: 'not_invoked',
      qo0AttemptState: 'not_invoked',
      gscAttemptState: 'not_invoked',
      timing: {
        subtitleProbeStartedAt: Date.now(),
      },
    })
    try { localStorage.setItem('__glarityCaptionAvailable__', '0') } catch (_) {}
  }

  function detectSubtitleFormat(url) {
    try {
      const fmt = new URL(url).searchParams.get('fmt')
      return fmt || 'xml'
    } catch (_) {
      const matched = String(url || '').match(/[?&]fmt=([^&]+)/)
      return matched ? matched[1] : 'xml'
    }
  }

  function getTrackVideoId(track) {
    if (!track || !track.baseUrl) return ''
    try {
      return new URL(track.baseUrl).searchParams.get('v') || ''
    } catch (_) {
      return new URLSearchParams(String(track.baseUrl).split('?')[1] || '').get('v') || ''
    }
  }

  function getTracksFromPlayerResponse(playerResponse) {
    if (SubtitleCore.getCaptionTracksFromPlayerResponse) {
      return SubtitleCore.getCaptionTracksFromPlayerResponse(playerResponse)
    }
    return playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks || []
  }

  function getPlayerResponseVideoId(playerResponse) {
    if (!playerResponse) return ''
    const direct = playerResponse?.videoDetails?.videoId || ''
    if (direct) return direct
    const tracks = getTracksFromPlayerResponse(playerResponse)
    return getTrackVideoId(tracks[0])
  }

  function isPlayerResponseForVideo(playerResponse, videoId) {
    if (!playerResponse || !videoId) return false
    const responseVideoId = getPlayerResponseVideoId(playerResponse)
    return !!responseVideoId && responseVideoId === videoId
  }

  function readPlayerResponseFromScripts(videoId) {
    if (!SubtitleCore.extractYtInitialPlayerResponse) return null
    const scripts = document.querySelectorAll('script')
    for (const script of scripts) {
      const text = script.textContent || ''
      if (!text || !text.includes('ytInitialPlayerResponse')) continue
      try {
        const parsed = SubtitleCore.extractYtInitialPlayerResponse(text)
        if (parsed && isPlayerResponseForVideo(parsed, videoId)) {
          return {
            playerResponse: parsed,
            source: 'html_script',
          }
        }
      } catch (_) {}
    }
    return null
  }

  function readPlayerResponse(videoId) {
    const direct = window.ytInitialPlayerResponse
    if (isPlayerResponseForVideo(direct, videoId)) {
      return { playerResponse: direct, source: 'window' }
    }
    const fallback = readPlayerResponseFromScripts(videoId)
    if (fallback) return fallback
    if (direct) return { playerResponse: direct, source: 'window_stale' }
    return null
  }

  function getInnertubeApiKey() {
    try {
      if (window.ytcfg && typeof window.ytcfg.get === 'function') {
        const key = window.ytcfg.get('INNERTUBE_API_KEY')
        if (key) return key
      }
      const ytcfgData = window.ytcfg && (window.ytcfg.data_ || window.ytcfg.data)
      if (ytcfgData && ytcfgData.INNERTUBE_API_KEY) {
        return ytcfgData.INNERTUBE_API_KEY
      }
    } catch (_) {}

    if (SubtitleCore.extractInnertubeApiKey) {
      const scripts = document.querySelectorAll('script')
      for (const script of scripts) {
        const key = SubtitleCore.extractInnertubeApiKey(script.textContent || '')
        if (key) return key
      }
    }
    return ''
  }

  function buildInnerTubeUrl(clientConfig) {
    const url = new URL('https://www.youtube.com/youtubei/v1/player?prettyPrint=false')
    if (clientConfig && clientConfig.needsApiKey) {
      const key = getInnertubeApiKey()
      if (key) url.searchParams.set('key', key)
    }
    return url.toString()
  }

  function buildInnerTubeHeaders(clientConfig) {
    return {
      'Content-Type': 'application/json',
      ...(clientConfig && clientConfig.headers ? clientConfig.headers : {}),
    }
  }

  function buildInnerTubePayload(videoId, clientConfig) {
    return {
      context: {
        client: {
          clientName: clientConfig.name,
          clientVersion: clientConfig.clientVersion,
          hl: getPreferredLanguage(),
          gl: 'US',
        },
      },
      videoId: videoId,
    }
  }

  function describeTrack(track) {
    if (SubtitleCore.describeTrack) {
      return SubtitleCore.describeTrack(track)
    }
    const languageCode = String(track?.languageCode || '').toLowerCase()
    const isAsr = track?.kind === 'asr'
    const isTranslated = Boolean(track?.isTranslated)
    return {
      languageCode,
      kind: isTranslated ? 'translated' : (isAsr ? 'asr' : 'manual'),
      isAsr,
      isTranslated,
    }
  }

  function selectTrack(videoId, tracks, extra = {}) {
    const track = SubtitleCore.pickTrack
      ? SubtitleCore.pickTrack(tracks, getPreferredLanguage())
      : (Array.isArray(tracks) ? tracks[0] : null)
    if (!track) {
      patchDiag(videoId, {
        failureStage: 'select',
        ...(extra || {}),
      })
      return null
    }
    const info = describeTrack(track)
    patchDiag(videoId, {
      trackKindUsed: info.kind || '',
      trackLanguageUsed: info.languageCode || '',
      trackIsAsr: !!info.isAsr,
      trackIsTranslated: !!info.isTranslated,
      ...(extra || {}),
    })
    return track
  }

  function buildTimedtextRequestVariants(baseUrl) {
    if (SubtitleCore.buildTimedtextRequestVariants) {
      return SubtitleCore.buildTimedtextRequestVariants(baseUrl)
    }
    return [
      {
        format: detectSubtitleFormat(baseUrl),
        url: baseUrl,
      }
    ]
  }

  function fetchText(url, init) {
    return fetch(url, init).then((response) => {
      if (!response || !response.ok) return null
      return response.text()
    }).catch(() => null)
  }

  function extractTracksFromHtml(videoId, html) {
    if (!html) return null
    if (SubtitleCore.extractYtInitialPlayerResponse) {
      try {
        const playerResponse = SubtitleCore.extractYtInitialPlayerResponse(html)
        if (isPlayerResponseForVideo(playerResponse, videoId)) {
          const tracks = getTracksFromPlayerResponse(playerResponse)
          if (tracks.length) {
            return {
              status: 'tracks',
              tracks,
              playerResponse,
              source: 'watch_html',
            }
          }
          if (playerResponse && playerResponse.captions) {
            return {
              status: 'empty',
              tracks: [],
              playerResponse,
              source: 'watch_html',
            }
          }
        }
      } catch (_) {
        return null
      }
    }

    const parts = String(html).split('"captions":')
    if (parts.length < 2) return null

    try {
      const parsed = JSON.parse(parts[1].split(',"videoDetails')[0].replace('\n', ''))
      const tracks = Array.isArray(parsed?.playerCaptionsTracklistRenderer?.captionTracks)
        ? parsed.playerCaptionsTracklistRenderer.captionTracks.filter((track) => {
          if (!track || !track.baseUrl) return false
          const trackVideoId = getTrackVideoId(track)
          return !trackVideoId || trackVideoId === videoId
        })
        : []
      return {
        status: tracks.length ? 'tracks' : 'empty',
        tracks,
        playerResponse: null,
        source: 'watch_html_captions',
      }
    } catch (_) {
      return null
    }
  }

  function fetchWatchPageTrackSource(videoId) {
    if (!videoId) return Promise.resolve(null)
    const watchUrl = new URL('https://www.youtube.com/watch')
    watchUrl.searchParams.set('v', videoId)
    watchUrl.searchParams.set('bpctr', String(Math.floor(Date.now() / 1000) + 1800))
    return fetchText(watchUrl.toString(), {
      cache: 'no-store',
      credentials: 'same-origin',
    }).then((html) => extractTracksFromHtml(videoId, html)).catch(() => null)
  }

  function getHtmlFallbackStage(source) {
    if (source === 'html_script') return 'pathB_script_player_response'
    if (source === 'watch_html' || source === 'watch_html_captions') {
      return 'pathB_watch_html_player_response'
    }
    return ''
  }

  function chunkEvents(events) {
    const chunks = []
    let buf = ''
    let startMs = 0
    const WINDOW = 60000
    const MAX_CHARS = 500

    let lastMs = 0
    let lastDur = 0
    for (const e of events) {
      if (!buf) startMs = e.tStartMs
      if (buf && (e.tStartMs - startMs >= WINDOW || buf.length >= MAX_CHARS)) {
        chunks.push({ tStartMs: startMs, dDurationMs: lastMs - startMs + lastDur, text: buf.trim() })
        buf = ''
        startMs = e.tStartMs
      }
      buf += (buf ? ' ' : '') + e.text
      lastMs = e.tStartMs
      lastDur = e.dDurationMs || 0
    }
    if (buf.trim()) {
      chunks.push({ tStartMs: startMs, dDurationMs: lastMs - startMs + lastDur, text: buf.trim() })
    }
    return chunks
  }

  function storeSubtitleEvents(ctx, rawEvents, meta = {}) {
    if (!ctx || !rawEvents || !rawEvents.length) return false
    if (typeof ctx.isStale === 'function' && ctx.isStale()) return false

    const events = chunkEvents(rawEvents)
    const ok = GlaritySubtitlePageRuntime && typeof GlaritySubtitlePageRuntime.commitSubtitle === 'function'
      ? GlaritySubtitlePageRuntime.commitSubtitle(ctx, events, meta, { storage: localStorage, rawEvents })
      : false
    if (!ok) return false

    _raceWon[ctx.videoId] = true
    patchDiag(ctx.videoId, {
      subtitleState: 'tracks_ready',
      timingExcludedReason: '',
      timing: {
        subtitleReadyAt: Date.now(),
      },
    })
    if (ctx.sourcePath) markPathSuccess(ctx.videoId, ctx.sourcePath, meta)
    localStorage.setItem('__subtitleContent__', JSON.stringify({
      videoId: ctx.videoId,
      sourcePath: ctx.sourcePath || 'unknown',
      bodyFormat: meta.bodyFormatUsed || '',
      innerTubeClient: meta.innerTubeClientUsed || '',
      trackKind: meta.trackKindUsed || '',
      trackLanguage: meta.trackLanguageUsed || '',
      events,
      rawCount: rawEvents.length,
      timestamp: Date.now(),
      epoch: ctx.epoch
    }))
    return true
  }

  function fetchSubtitleTrack(ctx, track, meta = {}) {
    if (!ctx || (typeof ctx.isStale === 'function' && ctx.isStale())) {
      return Promise.resolve(false)
    }
    if (!ctx.videoId || !track?.baseUrl || _raceWon[ctx.videoId]) {
      return Promise.resolve(false)
    }
    const variants = buildTimedtextRequestVariants(track.baseUrl)
    const enrichedMeta = {
      ...meta,
      ...describeTrack(track),
      trackLanguageUsed: describeTrack(track).languageCode || '',
    }
    patchDiag(ctx.videoId, { failureStage: 'body' })
    let index = 0

    function tryNext() {
      if (_raceWon[ctx.videoId]) return Promise.resolve(false)
      if (typeof ctx.isStale === 'function' && ctx.isStale()) return Promise.resolve(false)
      const variant = variants[index]
      index += 1
      if (!variant) return Promise.resolve(false)
      pushDiagListValue(ctx.videoId, 'bodyFormatsTried', variant.format)
      return fetchText(variant.url).then((text) => {
        if (!text) return tryNext()
        const rawEvents = parseEvents(text)
        if (!rawEvents || !rawEvents.length) {
          patchDiag(ctx.videoId, { failureStage: 'parse' })
          return tryNext()
        }
        return storeSubtitleEvents(ctx, rawEvents, {
          ...enrichedMeta,
          bodyFormatUsed: variant.format,
        })
      }).catch(() => tryNext())
    }

    return tryNext()
  }

  function detectPathKey(sourcePath) {
    return sourcePath === 'A' ? 'pathA' : sourcePath === 'B' ? 'pathB' : sourcePath === 'C' ? 'pathC' : ''
  }

  function markSourcePathFailure(videoId, sourcePath, status, extra = {}) {
    const pathKey = detectPathKey(sourcePath)
    if (!pathKey) return
    markPathStatus(videoId, pathKey, status, extra)
    markPathAttemptState(videoId, pathKey, status === 'timeout' ? 'timeout' : 'failed')
  }

  function storeSubtitle(ctx, responseText, meta = {}) {
    if (!responseText) return false
    if (!ctx || !ctx.videoId) return false
    if (meta.videoId && meta.videoId !== ctx.videoId) return false
    if (typeof ctx.isStale === 'function' && ctx.isStale()) return false
    if (_raceWon[ctx.videoId]) return false
    const rawEvents = parseEvents(responseText)
    if (!rawEvents || !rawEvents.length) {
      markSourcePathFailure(ctx.videoId, ctx.sourcePath, 'error', { failureStage: 'parse' })
      return false
    }
    return storeSubtitleEvents(ctx, rawEvents, meta)
  }

  function parseEvents(raw) {
    try {
      const json = JSON.parse(raw)
      if (json && json.events) {
        return json.events
          .map(e => ({
            tStartMs: e.tStartMs || 0,
            dDurationMs: e.dDurationMs || 0,
            text: (e.segs || []).map(s => s.utf8 || '').join('')
          }))
          .filter(e => e.text.trim())
      }
    } catch (_) {}
    try {
      const doc = new DOMParser().parseFromString(raw, 'text/xml')
      return Array.from(doc.querySelectorAll('p'))
        .map(p => ({
          tStartMs: Number(p.getAttribute('t') || 0),
          dDurationMs: Number(p.getAttribute('d') || 0),
          text: p.textContent.trim()
        }))
        .filter(e => e.text)
    } catch (_) {}
    return []
  }

  function fetchPlayerResponseWithClient(videoId, clientConfig) {
    const url = buildInnerTubeUrl(clientConfig)
    return fetch(url, {
      method: 'POST',
      headers: buildInnerTubeHeaders(clientConfig),
      body: JSON.stringify(buildInnerTubePayload(videoId, clientConfig)),
    }).then((response) => {
      if (!response) return { status: 'error', data: null, httpStatus: 0 }
      if (response.status === 429) return { status: 'captcha', data: null, httpStatus: response.status }
      if (!response.ok) return { status: 'error', data: null, httpStatus: response.status }
      return response.json().then((data) => ({ status: 'ok', data, httpStatus: response.status }))
    }).catch(() => ({ status: 'error', data: null, httpStatus: 0 }))
  }

  function hasSubtitleTrackEvidence(videoId) {
    const diag = readDiag(videoId) || {}
    return (
      diag.subtitleState === 'tracks_ready' ||
      diag.qo0 === 'tracks' ||
      Number(diag.innerTubeCaptionTrackCount || 0) > 0 ||
      diag.pathAAttemptState === 'started'
    )
  }

  // 三路全失败超时：8秒内无任何路径成功且无明确状态码 → 写入 error
  function startErrorTimer(videoId, startedAt = Date.now()) {
    if (_errorTimer) clearTimeout(_errorTimer)
    const timeoutMs = hasSubtitleTrackEvidence(videoId)
      ? TRACK_CONFIRMED_ERROR_TIMEOUT_MS
      : DEFAULT_ERROR_TIMEOUT_MS
    const elapsedMs = Date.now() - startedAt
    const delayMs = Math.max(0, timeoutMs - elapsedMs)
    _errorTimer = setTimeout(() => {
      if (_raceWon[videoId]) return
      if (timeoutMs === DEFAULT_ERROR_TIMEOUT_MS && hasSubtitleTrackEvidence(videoId)) {
        startErrorTimer(videoId, startedAt)
        return
      }
      const flag = localStorage.getItem('__glarityCaptionAvailable__')
      if (flag && flag !== '1') return
      const diag = readDiag(videoId)
      if (!diag || diag.pathB === 'unknown') {
        markPathStatus(videoId, 'pathB', 'timeout')
        markPathAttemptState(videoId, 'pathB', 'timeout')
      }
      localStorage.setItem('__glarityCaptionAvailable__', 'error')
    }, delayMs)
  }

  function shouldRetrySpaBootstrap(diag = {}) {
    const allPathsNotInvoked =
      diag.pathAAttemptState === 'not_invoked' &&
      diag.pathBAttemptState === 'not_invoked' &&
      diag.pathCAttemptState === 'not_invoked'
    const noInnerTubeAttempts = !Array.isArray(diag.innerTubeClientsTried) || diag.innerTubeClientsTried.length === 0
    const noBodyAttempts = !Array.isArray(diag.bodyFormatsTried) || diag.bodyFormatsTried.length === 0
    return allPathsNotInvoked && noInnerTubeAttempts && noBodyAttempts
  }

  function resetSubtitlePipelineState(videoId) {
    if (_errorTimer) {
      clearTimeout(_errorTimer)
      _errorTimer = null
    }
    if (_spaBootstrapRetryTimer) {
      clearTimeout(_spaBootstrapRetryTimer)
      _spaBootstrapRetryTimer = null
    }
    delete _raceWon[videoId]
    localStorage.removeItem('__glarityCaptionAvailable__')
    _pathACurrentCtx = null
  }

  function scheduleSpaBootstrapRetry(videoId, reason, runId) {
    if (reason !== 'spa_navigate') return
    _spaBootstrapRetryTimer = setTimeout(() => {
      _spaBootstrapRetryTimer = null
      const activeVideoId = new URLSearchParams(location.search).get('v')
      if (activeVideoId !== videoId) return
      if (_subtitleBootstrapRunId[videoId] !== runId) return
      if (_spaBootstrapRetryUsed[videoId]) return
      const diag = readDiag(videoId) || {}
      if (!shouldRetrySpaBootstrap(diag)) return
      _spaBootstrapRetryUsed[videoId] = true
      bootstrapSubtitlePipeline(videoId, 'spa_retry')
    }, 1200)
  }

  function bootstrapSubtitlePipeline(videoId, reason) {
    if (!videoId) return
    const runId = (_subtitleBootstrapRunId[videoId] || 0) + 1
    _subtitleBootstrapRunId[videoId] = runId
    if (reason !== 'spa_retry') _spaBootstrapRetryUsed[videoId] = false
    resetSubtitlePipelineState(videoId)
    if (GlaritySubtitlePageRuntime && typeof GlaritySubtitlePageRuntime.bumpEpoch === 'function') {
      GlaritySubtitlePageRuntime.bumpEpoch(videoId)
    }
    initDiag(videoId)
    // Live now: do not race subtitle paths; mark skip so stats stay clean.
    // Must use strict visible-live / matching playerResponse (see isLiveStream).
    if (isLiveStream(videoId)) {
      markLiveSkipDiag(videoId)
      return
    }
    patchDiag(videoId, {
      subtitleState: 'probing',
      timingExcludedReason: '',
      timing: {
        subtitleProbeStartedAt: Date.now(),
      },
    })
    const ctxA = new GlaritySubtitlePageRuntime.RequestContext(videoId, 'A')
    const ctxC = new GlaritySubtitlePageRuntime.RequestContext(videoId, 'C')
    if (isPathADevDisabled()) {
      _pathACurrentCtx = null
      markPathStatus(videoId, 'pathA', 'disabled')
      markPathAttemptState(videoId, 'pathA', 'not_invoked')
    } else {
      _pathACurrentCtx = ctxA
    }
    markPathStatus(videoId, 'pathB', 'disabled', { failureStage: 'body_empty_evidence' })
    markPathAttemptState(videoId, 'pathB', 'not_invoked')
    innerTubeFetch(ctxC)
    startErrorTimer(videoId)
    scheduleSpaBootstrapRetry(videoId, reason, runId)
  }

  interceptor()
  const _initVideoId = new URLSearchParams(location.search).get('v')
  if (_initVideoId) {
    bootstrapSubtitlePipeline(_initVideoId, 'direct_watch')
  }

  window.addEventListener('yt-navigate-finish', () => {
    const videoId = new URLSearchParams(location.search).get('v')
    if (!videoId) return
    bootstrapSubtitlePipeline(videoId, 'spa_navigate')
  })

  /* ─── Path A：拦截 YouTube 播放器自己发出的字幕 XHR ─── */
  function interceptor() {
    const open = XMLHttpRequest.prototype.open
    const send = XMLHttpRequest.prototype.send

    Object.defineProperty(XMLHttpRequest.prototype, 'open', {
      value: function (...params) {
        this._url = typeof params[1] === 'string' ? params[1] : params[1]?.href
        return open.apply(this, params)
      },
      writable: true,
    })

    Object.defineProperty(XMLHttpRequest.prototype, 'send', {
      value: function (...params) {
        if (isSubtitleUrl(this._url)) {
          const xhr = this
          const videoId = new URLSearchParams((xhr._url || '').split('?')[1] || '').get('v')
          if (isLiveStream(videoId)) return send.apply(this, params)
          if (isPathADevDisabled()) return send.apply(this, params)
          const ctx = _pathACurrentCtx
          markPathAttemptState(videoId, 'pathA', 'started')
          xhr.addEventListener('load', function () {
            if (xhr.status === 200) {
              try {
                storeSubtitle(ctx, xhr.responseText, {
                  videoId,
                  bodyFormatUsed: detectSubtitleFormat(xhr._url),
                })
              } catch (_) {
                markSourcePathFailure(videoId, 'A', 'error', { failureStage: 'parse' })
              }
              return
            }
            markSourcePathFailure(videoId, 'A', 'error', { failureStage: 'body' })
          })
        }
        return send.apply(this, params)
      },
      writable: true,
    })
  }

  /* ─── Path B：主动从 ytInitialPlayerResponse 获取字幕轨道并正文回退抓取 ─── */
  function activeFetch(ctx) {
    if (!ctx || !ctx.videoId || isLiveStream(ctx.videoId)) return
    const videoId = ctx.videoId
    markPathAttemptState(videoId, 'pathB', 'started')

    const deadline = Date.now() + 5000

    function continueWithResolved(resolved) {
      if (!resolved) {
        setTimeout(tryFetch, 300)
        return
      }
      if (resolved.source === 'window_stale') {
        markPathStatus(videoId, 'pathB', 'stale', { failureStage: 'track' })
        setTimeout(tryFetch, 300)
        return
      }

      const ipr = resolved.playerResponse
      const tracks = Array.isArray(resolved.tracks) ? resolved.tracks : getTracksFromPlayerResponse(ipr)
      const htmlFallbackStage = getHtmlFallbackStage(resolved.source)
      const usingHtmlFallback = !!htmlFallbackStage
      patchDiag(videoId, {
        playerResponseSource: resolved.source,
        htmlFallbackUsed: usingHtmlFallback,
        htmlFallbackStage,
      })

      if (ipr && ipr.playabilityStatus && !ipr.captions && !tracks.length) {
        markPathStatus(videoId, 'pathB', 'no-tracks', { failureStage: 'track' })
        markPathAttemptState(videoId, 'pathB', 'failed')
        localStorage.setItem('__glarityCaptionAvailable__', 'disabled')
        return
      }

      if (ipr && Array.isArray(tracks) && !tracks.length) {
        markPathStatus(videoId, 'pathB', 'no-tracks', { failureStage: 'track' })
        markPathAttemptState(videoId, 'pathB', 'failed')
        localStorage.setItem('__glarityCaptionAvailable__', '0')
        return
      }
      if (!tracks || !tracks.length) {
        setTimeout(tryFetch, 300)
        return
      }

      const track = selectTrack(videoId, tracks, {
        playerResponseSource: resolved.source,
        htmlFallbackUsed: usingHtmlFallback,
        htmlFallbackStage,
      })
      if (!track?.baseUrl) {
        markSourcePathFailure(videoId, 'B', 'error', { failureStage: 'select' })
        return
      }

      localStorage.setItem('__glarityCaptionAvailable__', '1')
      fetchSubtitleTrack(ctx, track, {
        playerResponseSource: resolved.source,
        htmlFallbackUsed: usingHtmlFallback,
        htmlFallbackStage,
      }).then((success) => {
        if (!success && !_raceWon[videoId] && !(typeof ctx.isStale === 'function' && ctx.isStale())) {
          const diag = readDiag(videoId) || {}
          if (Date.now() < deadline) {
            setTimeout(tryFetch, 300)
            return
          }
          markSourcePathFailure(videoId, 'B', 'error', { failureStage: diag.failureStage || 'body' })
        }
      })
    }

    function tryFetch() {
      if (typeof ctx.isStale === 'function' && ctx.isStale()) return
      if (Date.now() > deadline) {
        if ((readDiag(videoId) || {}).pathB === 'unknown') {
          markPathStatus(videoId, 'pathB', 'timeout', { failureStage: 'track' })
          markPathAttemptState(videoId, 'pathB', 'timeout')
        }
        return
      }
      if (_raceWon[videoId]) return

      try {
        const resolved = readPlayerResponse(videoId)
        if (!resolved || resolved.source === 'window_stale') {
          if (resolved && resolved.source === 'window_stale') {
            markPathStatus(videoId, 'pathB', 'stale', { failureStage: 'track' })
          }
          fetchWatchPageTrackSource(videoId).then((watchHtmlResolved) => {
            if (!watchHtmlResolved) {
              setTimeout(tryFetch, 300)
              return
            }
            continueWithResolved(watchHtmlResolved)
          }).catch(() => {
            setTimeout(tryFetch, 300)
          })
          return
        }
        continueWithResolved(resolved)
      } catch (_) {
        setTimeout(tryFetch, 300)
      }
    }

    setTimeout(tryFetch, 0)
  }

  /* ─── Path C：InnerTube family（ANDROID + IOS -> delayed WEB） ─── */
  function innerTubeFetch(ctx) {
    if (!ctx || !ctx.videoId || isLiveStream(ctx.videoId)) return
    const videoId = ctx.videoId
    markPathAttemptState(videoId, 'pathC', 'started')

    let lastStatus = 'error'
    const clientResults = []
    const probeSession = {
      pendingClients: 0,
      trackClaimed: false,
      trackClaimedBy: '',
      finalized: false,
    }

    function recordClientResult(result) {
      if (!result || !result.client) return null
      const index = clientResults.findIndex((item) => item && item.client === result.client)
      if (index >= 0) clientResults[index] = { ...clientResults[index], ...result }
      else clientResults.push({ ...result })
      return pushInnerTubeClientResult(videoId, result)
    }

    function finalizePathC() {
      if (probeSession.finalized) return
      probeSession.finalized = true
      const diag = readDiag(videoId) || {}
      lastStatus = finalizePathCStatus(clientResults, diag)
      markPathStatus(videoId, 'pathC', lastStatus, {
        failureStage: diag.failureStage || 'track',
        innerTubeFinalStatus: lastStatus,
      })
      markPathAttemptState(videoId, 'pathC', 'failed')
      if (lastStatus === 'captcha') localStorage.setItem('__glarityCaptionAvailable__', 'captcha')
      else if (lastStatus === 'limited') localStorage.setItem('__glarityCaptionAvailable__', 'limited')
      else if (lastStatus === 'disabled') localStorage.setItem('__glarityCaptionAvailable__', 'disabled')
      else if (lastStatus === 'empty') localStorage.setItem('__glarityCaptionAvailable__', '0')
    }

    function finishClientProbe() {
      probeSession.pendingClients = Math.max(0, probeSession.pendingClients - 1)
      if (probeSession.finalized || _raceWon[videoId]) return
      if (typeof ctx.isStale === 'function' && ctx.isStale()) return
      if (probeSession.pendingClients === 0) finalizePathC()
    }

    function claimTrackProbe(clientName, track) {
      if (!track?.baseUrl) return false
      if (probeSession.trackClaimed || probeSession.finalized || _raceWon[videoId]) return false
      if (typeof ctx.isStale === 'function' && ctx.isStale()) return false
      probeSession.trackClaimed = true
      probeSession.trackClaimedBy = clientName
      return true
    }

    function startClientProbe(client) {
      pushDiagListValue(videoId, 'innerTubeClientsTried', client.name)
      const startedAt = Date.now()
      return fetchPlayerResponseWithClient(videoId, client).then((result) => {
        if (_raceWon[videoId] || probeSession.finalized) return
        if (typeof ctx.isStale === 'function' && ctx.isStale()) return
        const data = result && result.data
        const tracks = getTracksFromPlayerResponse(data)
        const hasCaptions = !!(data && data.captions)
        const playabilityStatus = data?.playabilityStatus?.status || ''
        const baseClientResult = {
          client: client.name,
          fetchStatus: result ? result.status || 'error' : 'error',
          httpStatus: result?.httpStatus || 0,
          elapsedMs: Date.now() - startedAt,
          playabilityStatus,
          hasCaptions,
          captionTrackCount: Array.isArray(tracks) ? tracks.length : 0,
        }
        if (!result || result.status === 'error') {
          recordClientResult({
            ...baseClientResult,
            decision: 'error',
          })
          lastStatus = 'error'
          return
        }
        if (result.status === 'captcha') {
          recordClientResult({
            ...baseClientResult,
            decision: 'captcha',
          })
          lastStatus = 'captcha'
          return
        }

        if (data && data.playabilityStatus && !data.captions) {
          recordClientResult({
            ...baseClientResult,
            decision: 'soft_blocked',
          })
          lastStatus = 'soft_blocked'
          patchDiag(videoId, {
            innerTubePlayabilityStatus: playabilityStatus,
            innerTubeCaptionTrackCount: 0,
          })
          return
        }

        if (!Array.isArray(tracks) || !tracks.length) {
          recordClientResult({
            ...baseClientResult,
            decision: 'empty',
          })
          lastStatus = 'empty'
          patchDiag(videoId, {
            innerTubePlayabilityStatus: playabilityStatus,
            innerTubeCaptionTrackCount: 0,
          })
          return
        }

        localStorage.setItem('__glarityCaptionAvailable__', '1')
        patchDiag(videoId, {
          innerTubePlayabilityStatus: playabilityStatus,
          innerTubeCaptionTrackCount: tracks.length,
        })
        const track = selectTrack(videoId, tracks, {
          innerTubeTrackSource: client.name,
          playerResponseSource: `innertube_${client.name.toLowerCase()}`,
        })
        if (!track?.baseUrl) {
          recordClientResult({
            ...baseClientResult,
            decision: 'error',
          })
          lastStatus = 'error'
          return
        }
        if (!claimTrackProbe(client.name, track)) {
          recordClientResult({
            ...baseClientResult,
            decision: 'skipped_after_claim',
          })
          return
        }

        recordClientResult({
          ...baseClientResult,
          decision: 'started',
          enteredBodyFetch: true,
        })
        fetchSubtitleTrack(ctx, track, {
          innerTubeClientUsed: client.name,
          innerTubeTrackSource: client.name,
          playerResponseSource: `innertube_${client.name.toLowerCase()}`,
        }).then((success) => {
          if (success) {
            recordClientResult({
              ...baseClientResult,
              decision: 'success',
              enteredBodyFetch: true,
              bodyFetchSuccess: true,
            })
            return
          }
          const lateAfterRace = _raceWon[videoId]
          recordClientResult({
            ...baseClientResult,
            decision: 'error',
            enteredBodyFetch: true,
            bodyFetchSuccess: false,
            lateAfterRace,
          })
          if (_raceWon[videoId] || (typeof ctx.isStale === 'function' && ctx.isStale())) return
          const diag = readDiag(videoId) || {}
          patchDiag(videoId, { failureStage: diag.failureStage || 'body' })
          lastStatus = 'error'
        })
      }).catch(() => {
        recordClientResult({
          client: client.name,
          fetchStatus: 'error',
          httpStatus: 0,
          decision: 'error',
          elapsedMs: Date.now() - startedAt,
          playabilityStatus: '',
          hasCaptions: false,
          captionTrackCount: 0,
        })
        lastStatus = 'error'
      }).finally(() => {
        finishClientProbe()
      })
    }

    function scheduleClientProbe(client, delayMs) {
      if (!client) return
      probeSession.pendingClients += 1
      const launch = () => {
        if (probeSession.finalized || _raceWon[videoId]) {
          finishClientProbe()
          return
        }
        if (typeof ctx.isStale === 'function' && ctx.isStale()) {
          finishClientProbe()
          return
        }
        if (delayMs > 0 && probeSession.trackClaimed) {
          finishClientProbe()
          return
        }
        startClientProbe(client)
      }
      if (delayMs > 0) {
        setTimeout(launch, delayMs)
        return
      }
      launch()
    }

    const androidClient = INNER_TUBE_CLIENTS.find((client) => client.name === PATH_C_PRIMARY_CLIENT_NAME)
    if (androidClient) scheduleClientProbe(androidClient, 0)
    const webClient = INNER_TUBE_CLIENTS.find((client) => client.name === 'WEB')
    if (webClient) scheduleClientProbe(webClient, PATH_C_WEB_DELAY_MS)
    const iosClient = INNER_TUBE_CLIENTS.find((client) => client.name === 'IOS')
    if (iosClient) scheduleClientProbe(iosClient, PATH_C_IOS_DELAY_MS)
  }
})()
