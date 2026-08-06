import {
  extractYtInitialPlayerResponse,
  getCaptionTracksFromPlayerResponse,
} from './core.ts'
import { buildReadableTranscriptEntries } from './readability/index.ts'
import type { BuildReadableTranscriptOptions } from './readability/index.ts'

export type SubtitleCacheEvent = {
  tStartMs?: number
  dDurationMs?: number
  text?: string
}

export type NormalizedSubtitleEvent = {
  start: string
  duration: string
  text: string | undefined
  time: number
}

export type TrackLink = {
  language: string
  link: string
  languageCode?: string
}

type PatchDiag = (videoId: string, patch: Record<string, unknown>) => unknown

type ReadSubtitleCacheOptions = {
  storage?: { getItem(key: string): string | null } | null
  nowMs?: number
  patchDiag?: PatchDiag
}

type WaitForSubtitleCacheOptions = ReadSubtitleCacheOptions & {
  timeoutMs?: number
  trackAwareTimeoutMs?: number
  pollMs?: number
  readSubtitleCache?: (videoId: string, options?: ReadSubtitleCacheOptions) => NormalizedSubtitleEvent[] | null
  readSubtitleDiag?: (videoId: string) => Record<string, unknown> | null
}

type ProbeWatchPageOptions = {
  fetchImpl?: (input: string) => Promise<{ text(): Promise<string> }>
  nowSeconds?: number
  patchDiag?: PatchDiag
}

type BuildYoutubeOtherOptions = {
  documentRef?: {
    querySelector(selector: string): { textContent?: string | null; duration?: number } | null
  } | null
}

type ProbeResult = {
  subtitleState: 'tracks_ready' | 'no_subtitle' | 'failed'
  transcriptLangOptionsWithLink: TrackLink[]
  category: string
  keywords: string[]
  duration: string
  uploadDate: string
  ownerChannelName: string
  description: string
}

export type ChunkedTranscriptEntry = {
  time: string
  text: string
  start: number
  end?: number
  cueStartIndex?: number
  cueEndIndex?: number
  boundaryReason?: string
  boundaryInfo?: {
    score: number
    reasons: string[]
    language?: string
  }
}

type PageSubtitleRuntime = {
  readSubtitle?: (
    videoId: string,
    options?: {
      storage?: { getItem(key: string): string | null } | null
      nowMs?: number
      patchDiag?: PatchDiag
    },
  ) => SubtitleCacheEvent[] | null
  readSubtitleEntry?: (
    videoId: string,
    options?: {
      storage?: { getItem(key: string): string | null } | null
      nowMs?: number
      patchDiag?: PatchDiag
    },
  ) => { events?: SubtitleCacheEvent[]; rawEvents?: SubtitleCacheEvent[] } | null
}

function patchDiag(videoId: string, patch: Record<string, unknown> | null | undefined, patchDiagImpl?: PatchDiag): unknown {
  if (!videoId || typeof patchDiagImpl !== 'function' || !patch) return null
  try {
    return patchDiagImpl(videoId, patch)
  } catch {
    return null
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function cleanDescription(text: unknown): string {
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
  next = next.replace(/^.*(\u5546\u52a1\u90ae\u4ef6|\u5408\u4f5c\u5fae\u4fe1|business\\s*:|contact\\s*:|\u8054\u7cfb\u65b9\u5f0f).*$/gim, '')
  next = next.replace(/^[^\n]*(\u00a9|\u00ae|\u2122|copyright|\u7248\u6743\u6240\u6709)[^\n]*$/gim, '')
  next = next.replace(/^[\s\-=_\u25ac\u25ad\u2501\u2500\u2550\u25a0\u25a1\u25cf\u25cb\u2605\u2606\u25b6\u25c0\u203b\u25c6\u25aa\u25ab|~]+$/gm, '')
  next = next.replace(/^[\s\ud83c-\udfff\u2600-\u27ff]+$/gm, '')
  next = next.replace(/\n{3,}/g, '\n\n')
  next = next.trim()
  if (next.length < 30) return ''
  if (next.length > 500) next = `${next.slice(0, 500)}...`
  return next
}

export function cleanKeywords(items: unknown): string {
  if (!Array.isArray(items) || !items.length) return ''
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of items) {
    const next = String(item || '').trim()
    if (!next) continue
    if (next.length > 30) continue
    if (/^[\d\s]+$/.test(next)) continue
    if (/^[^\w\u4e00-\u9fa5]+$/.test(next)) continue
    const lower = next.toLowerCase()
    if (seen.has(lower)) continue
    seen.add(lower)
    result.push(next)
    if (result.length >= 15) break
  }
  return result.join(', ')
}

export function formatDuration(totalSeconds: unknown): string {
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

export function formatTranscriptTime(startSeconds: unknown): string {
  const next = Number(startSeconds)
  if (!Number.isFinite(next) || next < 0) return '00:00'
  const date = new Date(next * 1000).toISOString()
  const start = next < 3600 ? 14 : 11
  return date.substring(start, 19).toString()
}

export function normalizeCachedSubtitleEvents(events: unknown): NormalizedSubtitleEvent[] {
  if (!Array.isArray(events)) return []
  return events.map((item) => ({
    start: String(Number((item as SubtitleCacheEvent).tStartMs || 0) / 1000),
    duration: String(Number((item as SubtitleCacheEvent).dDurationMs || 0) / 1000),
    text: (item as SubtitleCacheEvent).text,
    time: Number((item as SubtitleCacheEvent).tStartMs || 0),
  }))
}

const DEFAULT_SUBTITLE_CACHE_WAIT_MS = 8000
const TRACK_CONFIRMED_SUBTITLE_CACHE_WAIT_MS = 20000

function readSubtitleDiag(videoId: string, options: WaitForSubtitleCacheOptions = {}): Record<string, unknown> | null {
  if (typeof options.readSubtitleDiag === 'function') {
    try {
      return options.readSubtitleDiag(videoId) || null
    } catch {
      return null
    }
  }

  const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
  if (!storage || typeof storage.getItem !== 'function' || !videoId) return null
  try {
    return JSON.parse(storage.getItem(`__glaritySubtitleDiag__:${videoId}`) || 'null')
  } catch {
    return null
  }
}

function hasSubtitleTrackEvidence(diag: Record<string, unknown> | null): boolean {
  if (!diag || typeof diag !== 'object') return false
  return (
    diag.subtitleState === 'tracks_ready' ||
    diag.qo0 === 'tracks' ||
    Number(diag.innerTubeCaptionTrackCount || 0) > 0 ||
    diag.pathAAttemptState === 'started'
  )
}



function isVisibleLiveEl(el: any): boolean {
  if (!el) return false
  try {
    const rect = el.getBoundingClientRect && el.getBoundingClientRect()
    if (rect && (rect.width <= 0 || rect.height <= 0)) return false
  } catch { /* ignore */ }
  try {
    const style = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null
    if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false
  } catch { /* ignore */ }
  return true
}

function isLivePageDocument(): boolean {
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
      for (const el of Array.from(nodes)) {
        const cls = String((el as any).className || el.getAttribute?.('class') || '')
        const parent = el.closest?.('.ytp-time-display.ytp-live, .ytp-live, .ytp-live-badge')
        const parentCls = parent ? String((parent as any).className || '') : ''
        if (!/ytp-live/i.test(cls + ' ' + parentCls)) continue
        if (isVisibleLiveEl(el) || (parent && isVisibleLiveEl(parent))) return true
      }
    }
    const win = typeof window !== 'undefined' ? (window as any) : null
    const pr = win && (win.ytInitialPlayerResponse
      || (win.ytplayer && win.ytplayer.config && win.ytplayer.config.args && win.ytplayer.config.args.player_response))
    if (!pr) return false
    let obj: any = pr
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj) } catch { return false }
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
  } catch { /* ignore */ }
  return false
}

function markLiveGscNotInvoked(videoId: string, patchDiagFn?: Function) {
  if (!videoId || typeof patchDiagFn !== 'function') return
  try {
    patchDiagFn(videoId, {
      isLive: true,
      noSubtitle: true,
      finalDecision: 'no-subtitle',
      gsc: 'unknown',
      gscAttemptState: 'not_invoked',
    })
  } catch { /* ignore */ }
}

function getPageSubtitleRuntime(): PageSubtitleRuntime | null {
  return typeof globalThis !== 'undefined'
    ? (globalThis as typeof globalThis & { GlaritySubtitlePageRuntime?: PageSubtitleRuntime }).GlaritySubtitlePageRuntime || null
    : null
}

export function readSubtitleCache(videoId: string, options: ReadSubtitleCacheOptions = {}): NormalizedSubtitleEvent[] | null {
  const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
  const nowMs = Number.isFinite(options.nowMs) ? Number(options.nowMs) : Date.now()
  if (isLivePageDocument()) {
    markLiveGscNotInvoked(videoId, options.patchDiag)
    return null
  }
  if (!storage || typeof storage.getItem !== 'function') {
    patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, options.patchDiag)
    return null
  }

  const runtime = getPageSubtitleRuntime()
  if (runtime && typeof runtime.readSubtitle === 'function') {
    const hit = runtime.readSubtitle(videoId, {
      patchDiag: options.patchDiag,
      storage,
      nowMs,
    })
    if (hit) {
      return normalizeCachedSubtitleEvents(hit)
    }
  }

  patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, options.patchDiag)
  return null
}

export function readDisplaySubtitleCache(videoId: string, options: ReadSubtitleCacheOptions = {}): NormalizedSubtitleEvent[] | null {
  const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
  const nowMs = Number.isFinite(options.nowMs) ? Number(options.nowMs) : Date.now()
  if (!storage || typeof storage.getItem !== 'function') {
    patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, options.patchDiag)
    return null
  }

  const runtime = getPageSubtitleRuntime()
  if (runtime && typeof runtime.readSubtitleEntry === 'function') {
    const entry = runtime.readSubtitleEntry(videoId, {
      patchDiag: options.patchDiag,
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

  return readSubtitleCache(videoId, options)
}

export async function waitForSubtitleCache(videoId: string, options: WaitForSubtitleCacheOptions = {}): Promise<NormalizedSubtitleEvent[]> {
  if (isLivePageDocument()) {
    markLiveGscNotInvoked(videoId, options.patchDiag)
    return []
  }
  const defaultTimeoutMs = Number.isFinite(options.timeoutMs) ? Number(options.timeoutMs) : DEFAULT_SUBTITLE_CACHE_WAIT_MS
  const trackAwareTimeoutMs = Number.isFinite(options.trackAwareTimeoutMs)
    ? Math.max(defaultTimeoutMs, Number(options.trackAwareTimeoutMs))
    : Math.max(defaultTimeoutMs, TRACK_CONFIRMED_SUBTITLE_CACHE_WAIT_MS)
  const pollMs = Number.isFinite(options.pollMs) ? Number(options.pollMs) : 200
  const readImpl = options.readSubtitleCache || ((id: string, next?: ReadSubtitleCacheOptions) => readSubtitleCache(id, next))
  try {
    const first = readImpl(videoId, options)
    if (first) return first
    const startedAt = Date.now()
    while (true) {
      const elapsedMs = Date.now() - startedAt
      const diag = readSubtitleDiag(videoId, options)
      const timeoutMs = hasSubtitleTrackEvidence(diag) ? trackAwareTimeoutMs : defaultTimeoutMs
      if (elapsedMs > timeoutMs) break
      await sleep(pollMs)
      const next = readImpl(videoId, options)
      if (next) return next
    }
    patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, options.patchDiag)
    return []
  } catch {
    patchDiag(videoId, { gsc: 'miss', gscAttemptState: 'failed' }, options.patchDiag)
    return []
  }
}

function extractKeywords(html: string): string[] {
  const raw: string[] = []
  const keywordMatch = /"keywords":"([^"\\]+)"/.exec(html)
  if (keywordMatch?.[1]) {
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
    } catch {}
  }
  return raw
}

function extractDuration(html: string): string {
  const lengthMatch = /"lengthSeconds"\s*:\s*"?(\d+)"?/.exec(html)
  return lengthMatch ? formatDuration(parseInt(lengthMatch[1], 10)) : ''
}

function extractUploadDate(html: string): string {
  const match = /"uploadDate":"(\d{4}-\d{2}-\d{2})[^"]*"/.exec(html)
  return match ? match[1] : ''
}

function extractOwnerChannelName(html: string): string {
  const match = /"ownerChannelName":"([^"]+)"/.exec(html)
  return match ? match[1] : ''
}

function extractShortDescription(html: string): string {
  const match = /"shortDescription":"([^"]{0,2000})"/.exec(html)
  if (!match) return ''
  try {
    return cleanDescription(JSON.parse(`"${match[1]}"`))
  } catch {
    return cleanDescription(match[1].slice(0, 300))
  }
}

function extractCategory(html: string): string {
  try {
    if (typeof DOMParser !== 'undefined') {
      const parsed = new DOMParser().parseFromString(html, 'text/html')
      const node = parsed.querySelector('meta[itemprop="genre"]')
      return (node && node.getAttribute('content')) || ''
    }
  } catch {}
  const match = /<meta[^>]+itemprop=["']genre["'][^>]+content=["']([^"']+)["']/i.exec(html)
  return match ? match[1] : ''
}

function getTrackLabel(track: any): string {
  if (!track) return ''
  if (track.name?.simpleText) return track.name.simpleText
  if (track.name && Array.isArray(track.name.runs)) {
    return track.name.runs.map((item: { text?: string }) => item?.text).filter(Boolean).join('')
  }
  return track.languageCode || ''
}

function extractTracksFromPlayerResponse(playerResponse: unknown): TrackLink[] {
  const tracks = getCaptionTracksFromPlayerResponse(playerResponse as any)
  if (!Array.isArray(tracks) || !tracks.length) return []
  return tracks
    .map((track: any) => ({
      language: getTrackLabel(track),
      link: track.baseUrl,
      languageCode: track.languageCode,
    }))
    .filter((track: TrackLink) => track.link)
    .sort((left, right) => (left.language === 'English' ? -1 : right.language === 'English' ? 1 : 0))
}

function extractTracksFromHtml(html: string): { status: 'tracks' | 'empty' | 'parse-fail'; tracks: TrackLink[] } {
  try {
    const playerResponse = extractYtInitialPlayerResponse(html)
    const tracks = extractTracksFromPlayerResponse(playerResponse)
    if (tracks.length) return { status: 'tracks', tracks }
    if (playerResponse && (playerResponse as any).captions) return { status: 'empty', tracks: [] }
  } catch {
    return { status: 'parse-fail', tracks: [] }
  }

  const parts = html.split('"captions":')
  if (parts.length < 2) return { status: 'empty', tracks: [] }
  try {
    const parsed = JSON.parse(parts[1]!.split(',"videoDetails')[0]!.replace('\n', ''))
    const tracks = parsed.playerCaptionsTracklistRenderer.captionTracks.map((track: any) => ({
      language: track.name.simpleText,
      link: track.baseUrl,
      languageCode: track.languageCode,
    }))
    return tracks.length ? { status: 'tracks', tracks } : { status: 'empty', tracks: [] }
  } catch {
    return { status: 'parse-fail', tracks: [] }
  }
}

function deriveProbeSubtitleState(status: 'tracks' | 'empty' | 'parse-fail'): ProbeResult['subtitleState'] {
  if (status === 'tracks') return 'tracks_ready'
  if (status === 'empty') return 'no_subtitle'
  return 'failed'
}

export async function probeWatchPage(videoId: string, options: ProbeWatchPageOptions = {}): Promise<ProbeResult> {
  const fetchImpl = options.fetchImpl || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null)
  if (!fetchImpl || !videoId) {
    patchDiag(videoId, { qo0: 'fetch-fail', qo0AttemptState: 'failed', subtitleState: 'failed' }, options.patchDiag)
    return {
      subtitleState: 'failed',
      transcriptLangOptionsWithLink: [],
      category: '',
      keywords: [],
      duration: '',
      uploadDate: '',
      ownerChannelName: '',
      description: '',
    }
  }
  const nowSeconds = Number.isFinite(options.nowSeconds) ? Number(options.nowSeconds) : Math.floor(Date.now() / 1000)
  const watchUrl = new URL('https://www.youtube.com/watch')
  watchUrl.searchParams.set('v', videoId)
  watchUrl.searchParams.set('bpctr', String(nowSeconds + 1800))
  try {
    const html = await (await fetchImpl(watchUrl.toString())).text()
    const tracksResult = extractTracksFromHtml(html)
    const subtitleState = deriveProbeSubtitleState(tracksResult.status)
    const payload: ProbeResult = {
      subtitleState,
      transcriptLangOptionsWithLink: tracksResult.tracks,
      category: extractCategory(html),
      keywords: extractKeywords(html),
      duration: extractDuration(html),
      uploadDate: extractUploadDate(html),
      ownerChannelName: extractOwnerChannelName(html),
      description: extractShortDescription(html),
    }
    patchDiag(videoId, {
      qo0: tracksResult.status,
      qo0AttemptState: tracksResult.status === 'tracks' ? 'success' : 'failed',
      subtitleState,
    }, options.patchDiag)
    return payload
  } catch {
    patchDiag(videoId, { qo0: 'fetch-fail', qo0AttemptState: 'failed', subtitleState: 'failed' }, options.patchDiag)
    return {
      subtitleState: 'failed',
      transcriptLangOptionsWithLink: [],
      category: '',
      keywords: [],
      duration: '',
      uploadDate: '',
      ownerChannelName: '',
      description: '',
    }
  }
}

type DisplayCue = {
  index: number
  start: number
  duration: number
  end: number
  text: string
}

type DisplaySegmentState = {
  start: number
  end: number
  cueStartIndex: number
  cueEndIndex: number
  texts: string[]
  charCount: number
  lastStart: number
}

const DISPLAY_MAX_GAP_SECONDS = 2.5
const DISPLAY_MAX_WINDOW_SECONDS = 15
const DISPLAY_MAX_CJK_CHARS = 120
const DISPLAY_MAX_LATIN_CHARS = 240
const DISPLAY_MAX_AR_TH_CHARS = 200

function normalizeDisplayLocale(locale?: string): string | undefined {
  if (!locale || locale === 'auto') return undefined
  if (locale === 'zh-Hans') return 'zh-CN'
  if (locale === 'zh-Hant') return 'zh-TW'
  return locale
}

function createSentenceSegmenter(locale?: string): Intl.Segmenter | null {
  try {
    if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') return null
    return new Intl.Segmenter(normalizeDisplayLocale(locale), { granularity: 'sentence' })
  } catch {
    return null
  }
}

function roundTranscriptSeconds(value: number): number {
  return Math.round(value * 1000) / 1000
}

function getDisplayTextMaxChars(text: string): number {
  if (/[\u0600-\u06ff\u0e00-\u0e7f]/.test(text)) return DISPLAY_MAX_AR_TH_CHARS
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text)) return DISPLAY_MAX_CJK_CHARS
  return DISPLAY_MAX_LATIN_CHARS
}

function readCueStart(entry: NormalizedSubtitleEvent): number {
  const next = Number(entry?.start)
  return Number.isFinite(next) ? next : 0
}

function readCueDuration(entry: NormalizedSubtitleEvent): number {
  const next = Number(entry?.duration)
  return Number.isFinite(next) && next > 0 ? next : 0
}

function buildDisplayCues(entries: NormalizedSubtitleEvent[]): DisplayCue[] {
  const cues: DisplayCue[] = []
  entries.forEach((entry, index) => {
    const text = String(entry?.text || '').trim()
    if (!text) return
    const start = readCueStart(entry)
    const duration = readCueDuration(entry)
    cues.push({
      index,
      start,
      duration,
      end: duration > 0 ? roundTranscriptSeconds(start + duration) : start,
      text,
    })
  })

  for (let index = 0; index < cues.length; index += 1) {
    const cue = cues[index]!
    if (cue.duration > 0) continue
    const nextStart = cues[index + 1]?.start
    cue.end = Number.isFinite(nextStart) && Number(nextStart) > cue.start
      ? roundTranscriptSeconds(Number(nextStart))
      : cue.start
  }

  return cues
}

function isProtectedTrailingPeriod(text: string): boolean {
  const token = text.trim().split(/\s+/).pop() || ''
  if (/^(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc)\.$/i.test(token)) return true
  if (/^\d+(?:\.\d+)+\.?$/.test(token)) return true
  return false
}

function hasSentenceBoundary(text: string): boolean {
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

function createDisplaySegment(state: DisplaySegmentState, reason: string): ChunkedTranscriptEntry {
  return {
    time: formatTranscriptTime(Math.round(state.start)),
    text: state.texts.join(' ').replace(/\s+/g, ' ').trim(),
    start: roundTranscriptSeconds(state.start),
    end: roundTranscriptSeconds(state.end),
    cueStartIndex: state.cueStartIndex,
    cueEndIndex: state.cueEndIndex,
    boundaryReason: reason,
  }
}

function startDisplaySegment(cue: DisplayCue): DisplaySegmentState {
  return {
    start: cue.start,
    end: cue.end,
    cueStartIndex: cue.index,
    cueEndIndex: cue.index,
    texts: [cue.text],
    charCount: cue.text.length,
    lastStart: cue.start,
  }
}

function appendCueToSegment(state: DisplaySegmentState, cue: DisplayCue): void {
  state.texts.push(cue.text)
  state.charCount += cue.text.length
  state.end = cue.end
  state.cueEndIndex = cue.index
  state.lastStart = cue.start
}

function getSplitReason(state: DisplaySegmentState, cue: DisplayCue): string {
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

function buildLegacyDisplayTranscriptEntries(entries: NormalizedSubtitleEvent[]): ChunkedTranscriptEntry[] {
  const cues = Array.isArray(entries) ? buildDisplayCues(entries) : []
  if (!cues.length) return []

  const result: ChunkedTranscriptEntry[] = []
  let state: DisplaySegmentState | null = null

  const flush = (reason: string) => {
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

export function buildDisplayTranscriptEntries(
  entries: NormalizedSubtitleEvent[],
  options: BuildReadableTranscriptOptions | string = {},
): ChunkedTranscriptEntry[] {
  try {
    return buildReadableTranscriptEntries(entries, options)
  } catch {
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

type SummaryChunkDraft = {
  start?: string
  text?: string
}

type EnglishSummaryUnit = {
  start?: string
  text: string
}

type EnglishSummarySentencePart = {
  text: string
  complete: boolean
}

function inferSummaryChunkLanguage(entries: NormalizedSubtitleEvent[]): 'en' | 'legacy' {
  const text = (entries || []).map((entry) => String(entry?.text || '')).join(' ')
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text)) return 'legacy'
  return /[a-z]/i.test(text) ? 'en' : 'legacy'
}

function normalizeSummaryChunkText(text: string): string {
  return String(text || '').replace(/\s+/g, ' ').trim()
}

function isProtectedEnglishSummarySentenceEnd(text: string): boolean {
  const token = normalizeSummaryChunkText(text).split(/\s+/).pop() || ''
  if (/^(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc|e\.g|i\.e)\.$/i.test(token)) return true
  if (/^[A-Z]\.$/.test(token)) return true
  if (/^\d+(?:\.\d+)+\.?$/.test(token)) return true
  if (/(?:\b[A-Z]\.){2,}$/i.test(token)) return true
  if (/^[\w-]+\.(?:com|org|net|edu|gov|io|ai)\.?$/i.test(token)) return true
  return false
}

function splitEnglishSummarySentenceParts(text: string): EnglishSummarySentencePart[] {
  const source = normalizeSummaryChunkText(text)
  if (!source) return []
  const result: EnglishSummarySentencePart[] = []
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
  'should', 'would', 'may', 'might', 'must', 'will', 'shall', 'not', 'no', 'non',
])

const SUMMARY_EN_BAD_START_WORDS = new Set([
  'and', 'but', 'or', 'because', 'so', 'though', 'although', 'if', 'when', 'while',
  'where', 'which', 'who', 'whom', 'whose', 'that', 'what', 'why', 'how', 'than',
  'then', 'as', 'after', 'before', 'until', 'since', 'unless', 'whether', 'nor',
  'for', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'with', 'into', 'through',
  'the', 'a', 'an', 'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its',
  'my', 'your', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'can', 'could', 'should', 'would', 'may', 'might',
  'must', 'will', 'shall', 'not', 'no',
])

const SUMMARY_EN_PROTECTED_PHRASE_PAIRS = new Set([
  'most countries', 'fossil fuel', 'difficult terrains', 'weather events',
  'online selling', 'working towards', 'feels like', 'big questions',
  'theyre feeling', 'really natural', 'camp life', 'new directions',
  'bigger picture', 'folding laundry', 'really painful', 'social credit',
  'financial credit', 'industrial chemicals', 'baby formula', 'credit score',
  'supply chain', 'government document',
])

const SUMMARY_EN_MODIFIER_TAIL_WORDS = new Set([
  'most', 'more', 'really', 'very', 'quite', 'rather', 'too', 'so', 'fossil',
  'social', 'financial', 'industrial', 'baby', 'supply', 'government', 'weather',
  'difficult', 'big', 'new', 'bigger', 'folding',
])

const SUMMARY_EN_PARTICLE_START_WORDS = new Set([
  'toward', 'towards', 'to', 'into', 'out', 'up', 'down', 'in', 'on', 'off',
  'over', 'through', 'around', 'away', 'back',
])

function getEnglishSummaryBoundaryWord(text: string, position: 'first' | 'last'): string {
  const source = normalizeSummaryChunkText(text)
  const pattern = position === 'first'
    ? /^["'“”‘’(\[>{\s-]*([A-Za-z][A-Za-z'.-]*)/
    : /([A-Za-z][A-Za-z'.-]*)["'“”‘’)\]}\s]*$/
  const match = source.match(pattern)
  return match ? match[1].toLowerCase().replace(/['’]s$/, '') : ''
}

function hasEnglishSummarySentenceEnd(text: string): boolean {
  return /[.!?]["'”’)\]]*$/.test(normalizeSummaryChunkText(text))
}

function startsWithEnglishSummaryLowercase(text: string): boolean {
  return /^["'“”‘’(\[>{\s-]*[a-z]/.test(normalizeSummaryChunkText(text))
}

function startsWithEnglishSummaryDiscourseMarker(text: string): boolean {
  return /^(?:i mean|you know|right|okay|ok|and so|so|well|now)\b/i.test(normalizeSummaryChunkText(text))
}

function endsWithEnglishSummaryAcronym(text: string): boolean {
  return /\b[A-Z]{2,}["'”’)\]]*$/.test(normalizeSummaryChunkText(text))
}

function normalizeEnglishSummaryPhraseWord(text: string): string {
  return String(text || '').toLowerCase().replace(/['’]/g, '')
}

function isLikelyEnglishSummaryPhraseContinuation(headLast: string, tailFirst: string): boolean {
  const head = normalizeEnglishSummaryPhraseWord(headLast)
  const tail = normalizeEnglishSummaryPhraseWord(tailFirst)
  if (!head || !tail) return false
  if (SUMMARY_EN_PROTECTED_PHRASE_PAIRS.has(`${head} ${tail}`)) return true
  if (SUMMARY_EN_MODIFIER_TAIL_WORDS.has(head) && /^[a-z]+$/.test(tail)) return true
  if (head.endsWith('ing') && SUMMARY_EN_PARTICLE_START_WORDS.has(tail)) return true
  if (/^(?:im|youre|theyre|were|hes|shes|its)$/.test(head) && /^[a-z]+ing$/.test(tail)) return true
  return false
}

function shouldKeepReliableEnglishSummarySentenceStandalone(currentText: string, nextText: string): boolean {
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

function scoreEnglishSummaryCutCandidate(text: string, cutIndex: number): number {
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

function findBestEnglishSummaryCut(text: string): number {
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

function findEnglishSummaryHardCut(text: string): number {
  const scored = findBestEnglishSummaryCut(text)
  if (scored >= SUMMARY_EN_TARGET_MIN_CHARS) return scored
  const hardSlice = text.slice(0, SUMMARY_EN_HARD_MAX_CHARS + 1)
  const hardSpace = hardSlice.lastIndexOf(' ')
  return hardSpace > 0 ? hardSpace : SUMMARY_EN_HARD_MAX_CHARS
}

function splitHardEnglishSummaryText(text: string): string[] {
  const result: string[] = []
  let rest = normalizeSummaryChunkText(text)

  while (rest.length > SUMMARY_EN_HARD_MAX_CHARS) {
    const cutIndex = findEnglishSummaryHardCut(rest)
    result.push(rest.slice(0, cutIndex).trim())
    rest = rest.slice(cutIndex).trim()
  }

  if (rest) result.push(rest)
  return result
}

function buildEnglishSummaryUnits(entries: NormalizedSubtitleEvent[]): EnglishSummaryUnit[] {
  const units: EnglishSummaryUnit[] = []
  let pending: { start?: string; texts: string[] } | null = null

  const flushPending = () => {
    if (!pending || !pending.texts.length) return
    const text = normalizeSummaryChunkText(pending.texts.join(' '))
    for (const piece of splitHardEnglishSummaryText(text)) {
      units.push({ start: pending.start, text: piece })
    }
    pending = null
  }

  for (const entry of entries || []) {
    const parts = splitEnglishSummarySentenceParts(String(entry?.text || ''))
    for (const part of parts) {
      if (!pending) pending = { start: entry?.start, texts: [] }
      pending.texts.push(part.text)
      if (part.complete) flushPending()
    }
  }

  flushPending()
  return units
}

function toChunkedTranscriptEntries(items: SummaryChunkDraft[]): ChunkedTranscriptEntry[] {
  return items.map((item) => {
    const rounded = Math.round(Number(item.start) || 0)
    return {
      time: formatTranscriptTime(rounded),
      text: item.text || '',
      start: rounded,
    }
  })
}

function chunkEnglishSummaryEntries(entries: NormalizedSubtitleEvent[]): ChunkedTranscriptEntry[] {
  const units = buildEnglishSummaryUnits(entries)
  const result: SummaryChunkDraft[] = []
  let current: { start?: string; texts: string[]; charCount: number; lastStart: number } | null = null

  const flush = () => {
    if (!current || !current.texts.length) return
    result.push({
      start: current.start,
      text: normalizeSummaryChunkText(current.texts.join(' ')),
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
        unit.text,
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
        lastStart: nextStart,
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

async function chunkTranscriptEntriesLegacy(entries: NormalizedSubtitleEvent[]): Promise<ChunkedTranscriptEntry[]> {
  const result: Array<{ start?: string; text?: string }> = []
  let count = 0
  let texts: string[] = []
  let charCount = 0
  let elapsed = 0
  let current: { start?: string; text?: string } = {}
  let carry: { start?: string; text?: string } = {}

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]!
    if (carry.start && carry.text) {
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
        if (pieces[pieces.length - 1]!.replace(/\s+/g, '') === '') {
          flush()
          continue
        }
        const pivot = pieces[pieces.length - 2]!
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

export async function chunkTranscriptEntries(entries: NormalizedSubtitleEvent[]): Promise<ChunkedTranscriptEntry[]> {
  if (inferSummaryChunkLanguage(entries) === 'en') {
    return chunkEnglishSummaryEntries(entries)
  }
  return chunkTranscriptEntriesLegacy(entries)
}

export function buildYoutubeOther(
  metadata: Partial<ProbeResult> & { keywords?: unknown },
  options: BuildYoutubeOtherOptions = {},
) {
  const documentRef = options.documentRef || (typeof document !== 'undefined' ? document : null)
  let duration = metadata.duration || ''
  if (!duration && documentRef) {
    const durationEl = documentRef.querySelector('.ytp-time-duration')
    if (durationEl?.textContent && !/LIVE/i.test(durationEl.textContent)) {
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
    category: metadata.category || '',
    keywords: cleanKeywords(metadata.keywords || []),
    duration,
    uploadDate: metadata.uploadDate || '',
    ownerChannelName: metadata.ownerChannelName || '',
    description: metadata.description || '',
  }
}
