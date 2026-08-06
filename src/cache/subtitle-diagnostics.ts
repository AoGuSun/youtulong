export const DIAG_LIMIT_OPTIONS = [100, 200, 500]
export const DEFAULT_DIAG_SAMPLE_LIMIT = 200
export const PATH_KEYS = ['pathA', 'pathB', 'pathC', 'qo0', 'gsc'] as const
export const ATTEMPT_STATE_FIELD_MAP = {
  pathA: 'pathAAttemptState',
  pathB: 'pathBAttemptState',
  pathC: 'pathCAttemptState',
  qo0: 'qo0AttemptState',
  gsc: 'gscAttemptState',
} as const
export const ATTEMPT_STATES = ['not_invoked', 'started', 'success', 'failed', 'timeout', 'skipped_after_winner'] as const

type PathKey = typeof PATH_KEYS[number]

export function normalizeSummaryType(summaryType?: string | null): string {
  return summaryType || 'youtube_summary'
}

export function normalizeDiagSampleLimit(limit?: number | null): number {
  const numeric = Number(limit)
  return DIAG_LIMIT_OPTIONS.includes(numeric) ? numeric : DEFAULT_DIAG_SAMPLE_LIMIT
}

export function createEmptySubtitleDiagAggregate() {
  return {
    total: 0,
    eligibleTotal: 0,
    subtitleSuccess: 0,
    subtitleFail: 0,
    summarySuccess: 0,
    summaryFail: 0,
    tracksTotal: 0,
    tracksSubtitleSuccess: 0,
    tracksSubtitleFail: 0,
    tracksSummarySuccess: 0,
    tracksSummaryFail: 0,
    noSubtitleTotal: 0,
    pathStats: {},
    winnerStats: {},
    resolutionStats: {},
    reasonStats: {},
    sceneStats: {},
    riskStats: {},
    versionStats: {},
    updatedAt: 0,
  }
}

function createOutcomeStatsEntry() {
  return {
    total: 0,
    eligibleTotal: 0,
    subtitleSuccess: 0,
    subtitleFail: 0,
    summarySuccess: 0,
    summaryFail: 0,
    tracksTotal: 0,
    tracksSubtitleSuccess: 0,
    tracksSubtitleFail: 0,
    tracksSummarySuccess: 0,
    tracksSummaryFail: 0,
    noSubtitleTotal: 0,
  }
}

function cloneObject<T>(value: T): T {
  return JSON.parse(JSON.stringify(value))
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function ensureArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(Boolean).map((item) => String(item)) : []
}

function nowId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

function pathSuccessStatus(pathKey: PathKey): string {
  if (pathKey === 'qo0') return 'tracks'
  if (pathKey === 'gsc') return 'hit'
  return 'success'
}

function getWinningPathValues(): string[] {
  return ['A', 'B', 'C', 'Qo0', 'gSC', 'none']
}

function pathKeyToWinningPath(pathKey: PathKey): string {
  if (pathKey === 'pathA') return 'A'
  if (pathKey === 'pathB') return 'B'
  if (pathKey === 'pathC') return 'C'
  if (pathKey === 'qo0') return 'Qo0'
  if (pathKey === 'gsc') return 'gSC'
  return 'none'
}

function isAttemptedAttemptState(state: string): boolean {
  return ['started', 'success', 'failed', 'timeout'].includes(state)
}

function isFailureAttemptState(state: string): boolean {
  return state === 'failed'
}

function deriveAttemptState(pathKey: PathKey, status: string, explicitAttemptState?: string | null): string {
  const value = status || 'unknown'
  if (value === pathSuccessStatus(pathKey)) return 'success'
  if (value === 'timeout') return 'timeout'
  if ((ATTEMPT_STATES as readonly string[]).includes(String(explicitAttemptState || ''))) return String(explicitAttemptState)
  if (value === 'unknown' || value === 'no-hit') return 'not_invoked'
  return 'failed'
}

function normalizeWinnerAlignedPathStatus(record: Record<string, any>) {
  if (!record || record.winningPath === 'none') return record
  if (!(record.subtitleStatus === 'success' || record.finalDecision === 'success' || record.subtitleSuccess === true)) {
    return record
  }
  if (record.winningPath === 'A') record.pathA = pathSuccessStatus('pathA')
  else if (record.winningPath === 'B') record.pathB = pathSuccessStatus('pathB')
  else if (record.winningPath === 'C') record.pathC = pathSuccessStatus('pathC')
  else if (record.winningPath === 'Qo0') record.qo0 = pathSuccessStatus('qo0')
  else if (record.winningPath === 'gSC') record.gsc = pathSuccessStatus('gsc')
  return record
}

function deriveResolutionType(finalDecision: string, explicitResolutionType?: string | null): string {
  if (explicitResolutionType) return explicitResolutionType
  if (finalDecision === 'success') return 'success'
  if (finalDecision === 'no-subtitle') return 'no_subtitle'
  return 'failed'
}

function deriveSubtitleState(input: Record<string, any> = {}): string {
  if (['probing', 'tracks_ready', 'no_subtitle', 'failed'].includes(input.subtitleState)) {
    return input.subtitleState
  }
  if (input.finalDecision === 'pending') return 'probing'
  if (input.noSubtitle === true || input.finalDecision === 'no-subtitle') return 'no_subtitle'
  if (input.tracksConfirmed === true || input.qo0 === 'tracks') return 'tracks_ready'
  return 'failed'
}

function deriveSubtitleStatus(input: Record<string, any> = {}, subtitleState: string): string {
  if (['probing', 'success', 'no_subtitle', 'failed'].includes(input.subtitleStatus)) {
    return input.subtitleStatus
  }
  if (subtitleState === 'probing') return 'probing'
  if (subtitleState === 'no_subtitle') return 'no_subtitle'
  if (input.subtitleSuccess === true || input.finalDecision === 'success') return 'success'
  return 'failed'
}

function hasSummaryArrivalEvidence(input: Record<string, any> = {}): boolean {
  if (input.timingExcludedReason === 'stale_session') return false
  const timing = isPlainObject(input.timing) ? input.timing : {}
  return (
    isValidTimingMetric(timing.summaryFirstVisibleAt) ||
    isValidTimingMetric(timing.openToSummaryFirstVisibleMs) ||
    isValidTimingMetric(timing.summaryFirstVisibleMs)
  )
}

function deriveSummaryStatus(input: Record<string, any> = {}, subtitleStatus: string): string {
  if (input.noSubtitle === true || input.finalDecision === 'no-subtitle' || subtitleStatus === 'no_subtitle' || input.summaryStatus === 'skipped_no_subtitle') return 'skipped_no_subtitle'
  if (input.summaryStatus === 'success' || input.summarySuccess === true || hasSummaryArrivalEvidence(input)) return 'success'
  if (['pending', 'skipped_manual', 'skipped_no_subtitle', 'failed'].includes(input.summaryStatus)) {
    return input.summaryStatus
  }
  if (input.finalDecision === 'pending' || subtitleStatus === 'probing') return 'pending'
  return 'failed'
}

function shouldCountSummarySuccess(record: Record<string, any>): boolean {
  return Boolean(record && !record.noSubtitle && record.summaryStatus === 'success' && record.summarySuccess)
}

function shouldCountSummaryFailure(record: Record<string, any>): boolean {
  return Boolean(record && !record.noSubtitle && record.summaryStatus === 'failed')
}

function deriveSubtitleSource(input: Record<string, any> = {}): string {
  if (input.subtitleSource) return input.subtitleSource
  if (getWinningPathValues().includes(input.winningPath)) return input.winningPath
  if (getWinningPathValues().includes(input.finalSource)) return input.finalSource
  return 'none'
}

function deriveSummarySource(input: Record<string, any> = {}, summaryStatus: string): string {
  if (input.summarySource) return input.summarySource
  if (summaryStatus === 'skipped_manual') return 'manual'
  if (summaryStatus === 'skipped_no_subtitle') return 'skipped'
  if (
    Object.prototype.hasOwnProperty.call(input, 'summarySuccess') ||
    Object.prototype.hasOwnProperty.call(input, 'subtitleSuccess') ||
    Object.prototype.hasOwnProperty.call(input, 'finalDecision')
  ) {
    return 'subtitle_pipeline'
  }
  return 'none'
}

function deriveSummaryLoadKind(input: Record<string, any> = {}, summarySource = ''): string {
  if (input.summaryLoadKind === 'cache') return 'cache'
  if (input.summaryLoadKind === 'fresh') return 'fresh'
  if (summarySource === 'cache') return 'cache'
  return ''
}

function sanitizeInnerTubeClientResults(value: unknown): Record<string, any>[] {
  return Array.isArray(value)
    ? value
        .filter((item) => item && typeof item === 'object')
        .map((item: Record<string, any>) => ({
          client: item.client || '',
          fetchStatus: item.fetchStatus || '',
          httpStatus: Number(item.httpStatus) || 0,
          decision: item.decision || '',
          elapsedMs: Number(item.elapsedMs) || 0,
          playabilityStatus: item.playabilityStatus || '',
          hasCaptions: Boolean(item.hasCaptions),
          captionTrackCount: Number(item.captionTrackCount) || 0,
          enteredBodyFetch: Boolean(item.enteredBodyFetch),
          bodyFetchSuccess: Boolean(item.bodyFetchSuccess),
          lateAfterRace: Boolean(item.lateAfterRace),
        }))
    : []
}

function normalizeTimingPoint(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null
}

function normalizeTimingDuration(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null
}

function deriveTimingDuration(start: number | null, end: number | null, fallback: unknown = null): number | null {
  if (start !== null && end !== null && end >= start) return end - start
  return normalizeTimingDuration(fallback)
}

export function sanitizeSubtitleDiagTiming(inputTiming: Record<string, any> | null = null) {
  if (!inputTiming || typeof inputTiming !== 'object') return null
  const sessionStartedAt = normalizeTimingPoint(inputTiming.sessionStartedAt)
  const subtitleProbeStartedAt = normalizeTimingPoint(inputTiming.subtitleProbeStartedAt)
  const subtitleReadyAt = normalizeTimingPoint(inputTiming.subtitleReadyAt)
  const summaryRequestStartedAt = normalizeTimingPoint(inputTiming.summaryRequestStartedAt)
  const summaryFirstVisibleAt = normalizeTimingPoint(inputTiming.summaryFirstVisibleAt)
  const summaryCompletedAt = normalizeTimingPoint(inputTiming.summaryCompletedAt)
  return {
    sessionStartedAt,
    subtitleProbeStartedAt,
    subtitleReadyAt,
    summaryRequestStartedAt,
    summaryFirstVisibleAt,
    summaryCompletedAt,
    openToSubtitleMs: deriveTimingDuration(sessionStartedAt, subtitleReadyAt, inputTiming.openToSubtitleMs),
    subtitleProbeMs: deriveTimingDuration(subtitleProbeStartedAt, subtitleReadyAt, inputTiming.subtitleProbeMs),
    subtitleToSummaryStartMs: deriveTimingDuration(subtitleReadyAt, summaryRequestStartedAt, inputTiming.subtitleToSummaryStartMs),
    summaryFirstVisibleMs: deriveTimingDuration(summaryRequestStartedAt, summaryFirstVisibleAt, inputTiming.summaryFirstVisibleMs),
    openToSummaryFirstVisibleMs: deriveTimingDuration(sessionStartedAt, summaryFirstVisibleAt, inputTiming.openToSummaryFirstVisibleMs),
    openToSummaryDoneMs: deriveTimingDuration(sessionStartedAt, summaryCompletedAt, inputTiming.openToSummaryDoneMs),
  }
}

function deriveImplicitTimingExcludedReason(timing: Record<string, any> | null = null) {
  if (!timing || typeof timing !== 'object') return ''
  const sessionStartedAt = normalizeTimingPoint(timing.sessionStartedAt)
  const subtitleProbeStartedAt = normalizeTimingPoint(timing.subtitleProbeStartedAt)
  const subtitleReadyAt = normalizeTimingPoint(timing.subtitleReadyAt)
  const summaryRequestStartedAt = normalizeTimingPoint(timing.summaryRequestStartedAt)
  const summaryFirstVisibleAt = normalizeTimingPoint(timing.summaryFirstVisibleAt)
  const summaryCompletedAt = normalizeTimingPoint(timing.summaryCompletedAt)
  const summaryFirstVisibleMs = normalizeTimingDuration(timing.summaryFirstVisibleMs)
  const openToSummaryFirstVisibleMs = normalizeTimingDuration(timing.openToSummaryFirstVisibleMs)
  if (
    (sessionStartedAt !== null && summaryRequestStartedAt !== null && summaryRequestStartedAt < sessionStartedAt) ||
    (sessionStartedAt !== null && summaryFirstVisibleAt !== null && summaryFirstVisibleAt < sessionStartedAt) ||
    (sessionStartedAt !== null && summaryCompletedAt !== null && summaryCompletedAt < sessionStartedAt) ||
    (summaryRequestStartedAt !== null && summaryFirstVisibleAt !== null && summaryFirstVisibleAt < summaryRequestStartedAt) ||
    (summaryRequestStartedAt !== null && summaryCompletedAt !== null && summaryCompletedAt < summaryRequestStartedAt) ||
    (summaryFirstVisibleAt !== null && summaryCompletedAt !== null && summaryCompletedAt < summaryFirstVisibleAt)
  ) {
    return 'time_order_invalid'
  }
  if (
    sessionStartedAt !== null &&
    subtitleProbeStartedAt !== null &&
    subtitleProbeStartedAt - sessionStartedAt > 15000
  ) {
    return 'session_anchor_drift'
  }
  if (
    subtitleReadyAt !== null &&
    summaryRequestStartedAt !== null &&
    summaryRequestStartedAt - subtitleReadyAt > 30000 &&
    summaryFirstVisibleMs !== null &&
    summaryFirstVisibleMs <= 5000 &&
    openToSummaryFirstVisibleMs !== null &&
    openToSummaryFirstVisibleMs > 60000
  ) {
    return 'session_anchor_drift'
  }
  return ''
}

export function mergeSubtitleDiagRecord(existingRecord: Record<string, any> | null = null, nextRecord: Record<string, any> = {}) {
  const merged = {
    ...(isPlainObject(existingRecord) ? existingRecord : {}),
    ...(isPlainObject(nextRecord) ? nextRecord : {}),
  }
  const existingTiming = isPlainObject(existingRecord) && isPlainObject(existingRecord.timing)
    ? existingRecord.timing
    : null
  const nextTiming = isPlainObject(nextRecord) && isPlainObject(nextRecord.timing)
    ? nextRecord.timing
    : null
  if (existingTiming || nextTiming) {
    merged.timing = {
      ...(existingTiming || {}),
      ...(nextTiming || {}),
    }
  }
  return merged
}

function sanitizeStoredPathStatsEntry(entry: Record<string, any> = {}) {
  const safeEntry = entry || {}
  return {
    total: Number(safeEntry.attempted ?? safeEntry.total) || 0,
    attempted: Number(safeEntry.attempted ?? safeEntry.total) || 0,
    success: Number(safeEntry.success) || 0,
    fail: Number(safeEntry.fail) || 0,
    timeout: Number(safeEntry.timeout) || 0,
    skipped: Number(safeEntry.skipped) || 0,
    winner: Number(safeEntry.winner) || 0,
    byStatus: safeEntry.byStatus || {},
    byAttemptState: safeEntry.byAttemptState || {},
  }
}

function sanitizeStoredOutcomeStatsEntry(entry: Record<string, any> = {}) {
  const total = Number(entry.total) || 0
  const noSubtitleTotal = Number(entry.noSubtitleTotal) || 0
  return {
    total,
    eligibleTotal: Number(entry.eligibleTotal ?? (total - noSubtitleTotal)) || 0,
    subtitleSuccess: Number(entry.subtitleSuccess) || 0,
    subtitleFail: Number(entry.subtitleFail) || 0,
    summarySuccess: Number(entry.summarySuccess) || 0,
    summaryFail: Number(entry.summaryFail) || 0,
    tracksTotal: Number(entry.tracksTotal) || 0,
    tracksSubtitleSuccess: Number(entry.tracksSubtitleSuccess) || 0,
    tracksSubtitleFail: Number(entry.tracksSubtitleFail) || 0,
    tracksSummarySuccess: Number(entry.tracksSummarySuccess) || 0,
    tracksSummaryFail: Number(entry.tracksSummaryFail) || 0,
    noSubtitleTotal,
  }
}

export function sanitizeSubtitleDiagAggregate(aggregate: Record<string, any> | null | undefined) {
  const next = {
    ...createEmptySubtitleDiagAggregate(),
    ...(aggregate || {}),
    pathStats: {},
    winnerStats: aggregate?.winnerStats ? { ...aggregate.winnerStats } : {},
    resolutionStats: aggregate?.resolutionStats ? { ...aggregate.resolutionStats } : {},
    reasonStats: aggregate?.reasonStats ? { ...aggregate.reasonStats } : {},
    sceneStats: {},
    riskStats: aggregate?.riskStats ? { ...aggregate.riskStats } : {},
    versionStats: {},
  }
  delete next.retryStats
  next.eligibleTotal = Number(aggregate?.eligibleTotal ?? (next.total - next.noSubtitleTotal)) || 0
  PATH_KEYS.forEach((pathKey) => {
    next.pathStats[pathKey] = sanitizeStoredPathStatsEntry(aggregate?.pathStats ? aggregate.pathStats[pathKey] : null)
  })
  Object.entries(aggregate?.sceneStats || {}).forEach(([key, value]) => {
    next.sceneStats[key] = sanitizeStoredOutcomeStatsEntry(value as Record<string, any>)
  })
  Object.entries(aggregate?.versionStats || {}).forEach(([key, value]) => {
    next.versionStats[key] = sanitizeStoredOutcomeStatsEntry(value as Record<string, any>)
  })
  return next
}

export function sanitizeSubtitleDiagRecord(input: Record<string, any> = {}) {
  const isLive = Boolean(input && (input.isLive === true || input.skipReason === 'live'))
  if (isLive) {
    input = {
      ...input,
      isLive: true,
      noSubtitle: true,
      finalDecision: input.finalDecision === 'success' ? 'success' : 'no-subtitle',
      subtitleState: input.subtitleState === 'tracks_ready' ? input.subtitleState : 'no_subtitle',
      gsc: input.gsc === 'hit' ? 'hit' : 'unknown',
      pathA: input.pathA === 'success' ? 'success' : 'unknown',
      pathB: input.pathB === 'success' ? 'success' : 'unknown',
      pathC: input.pathC === 'success' ? 'success' : 'unknown',
      qo0: input.qo0 === 'tracks' ? 'tracks' : 'unknown',
      gscAttemptState: input.gsc === 'hit' ? (input.gscAttemptState || 'success') : 'not_invoked',
      pathAAttemptState: input.pathA === 'success' ? (input.pathAAttemptState || 'success') : 'not_invoked',
      pathBAttemptState: input.pathB === 'success' ? (input.pathBAttemptState || 'success') : 'not_invoked',
      pathCAttemptState: input.pathC === 'success' ? (input.pathCAttemptState || 'success') : 'not_invoked',
      qo0AttemptState: input.qo0 === 'tracks' ? (input.qo0AttemptState || 'success') : 'not_invoked',
    }
  }
  const subtitleState = deriveSubtitleState(input)
  const subtitleStatus = deriveSubtitleStatus(input, subtitleState)
  const summaryStatus = deriveSummaryStatus(input, subtitleStatus)
  const timing = sanitizeSubtitleDiagTiming(input.timing)
  const summarySource = deriveSummarySource(input, summaryStatus)
  const timingExcludedReason = input.timingExcludedReason || deriveImplicitTimingExcludedReason(timing)
  const record: Record<string, any> = {
    id: input.id || nowId(),
    videoId: input.videoId || '',
    url: input.url || '',
    timestamp: Number(input.timestamp) || Date.now(),
    prevPageType: input.prevPageType || 'other',
    entryType: input.entryType || 'other_to_watch',
    version: input.version || '',
    pathA: input.pathA || 'unknown',
    pathB: input.pathB || 'unknown',
    pathC: input.pathC || 'unknown',
    qo0: input.qo0 || 'unknown',
    gsc: input.gsc || 'unknown',
    subtitleState,
    subtitleStatus,
    summaryStatus,
    finalDecision: input.finalDecision || 'failed',
    finalSource: input.finalSource || 'none',
    winningPath: getWinningPathValues().includes(input.winningPath)
      ? input.winningPath
      : (getWinningPathValues().includes(input.finalSource) ? input.finalSource : 'none'),
    subtitleSource: deriveSubtitleSource(input),
    summarySource,
    summaryLoadKind: deriveSummaryLoadKind(input, summarySource),
    summaryType: normalizeSummaryType(input.summaryType),
    promptHash: input.promptHash || '',
    resolutionType: deriveResolutionType(input.finalDecision || 'failed', input.resolutionType),
    subtitleSuccess: Boolean(input.subtitleSuccess),
    summarySuccess: summaryStatus === 'success' || Boolean(input.summarySuccess),
    tracksConfirmed: input.tracksConfirmed !== undefined ? Boolean(input.tracksConfirmed) : subtitleState === 'tracks_ready' || input.qo0 === 'tracks',
    isLive: Boolean(input.isLive === true || input.skipReason === 'live'),
    noSubtitle: input.noSubtitle !== undefined ? Boolean(input.noSubtitle) : (subtitleState === 'no_subtitle' || input.finalDecision === 'no-subtitle'),
    bodyFormatsTried: ensureArray(input.bodyFormatsTried),
    bodyFormatUsed: input.bodyFormatUsed || '',
    innerTubeClientsTried: ensureArray(input.innerTubeClientsTried),
    innerTubeClientResults: sanitizeInnerTubeClientResults(input.innerTubeClientResults),
    innerTubeClientUsed: input.innerTubeClientUsed || '',
    innerTubeTrackSource: input.innerTubeTrackSource || '',
    innerTubeFinalStatus: input.innerTubeFinalStatus || '',
    innerTubePlayabilityStatus: input.innerTubePlayabilityStatus || '',
    innerTubeCaptionTrackCount: Number(input.innerTubeCaptionTrackCount) || 0,
    trackKindUsed: input.trackKindUsed || '',
    trackLanguageUsed: input.trackLanguageUsed || '',
    trackIsAsr: Boolean(input.trackIsAsr),
    trackIsTranslated: Boolean(input.trackIsTranslated),
    htmlFallbackUsed: Boolean(input.htmlFallbackUsed),
    htmlFallbackStage: input.htmlFallbackStage || '',
    failureStage: input.failureStage || '',
    riskTags: ensureArray(input.riskTags),
    failureReasons: ensureArray(input.failureReasons),
    durationMs: Number(input.durationMs) || 0,
    timingVersion: timing ? Math.max(1, Math.floor(Number(input.timingVersion) || 1)) : 0,
    timing,
    timingExcludedReason,
  }
  normalizeWinnerAlignedPathStatus(record)
  record.pathAAttemptState = deriveAttemptState('pathA', record.pathA, input.pathAAttemptState)
  record.pathBAttemptState = deriveAttemptState('pathB', record.pathB, input.pathBAttemptState)
  record.pathCAttemptState = deriveAttemptState('pathC', record.pathC, input.pathCAttemptState)
  record.qo0AttemptState = deriveAttemptState('qo0', record.qo0, input.qo0AttemptState)
  record.gscAttemptState = deriveAttemptState('gsc', record.gsc, input.gscAttemptState)
  return record
}

function bumpCounter(map: Record<string, number>, key: string, delta = 1): void {
  if (!key) return
  const next = (Number(map[key]) || 0) + delta
  if (next <= 0) delete map[key]
  else map[key] = next
}

function bumpSignedNumber(target: Record<string, number>, key: string, delta = 1): void {
  target[key] = Math.max(0, (Number(target[key]) || 0) + delta)
}

function applyOutcomeStatsEntry(entry: Record<string, any>, record: Record<string, any>, delta = 1) {
  bumpSignedNumber(entry, 'total', delta)
  if (!record.noSubtitle) {
    bumpSignedNumber(entry, 'eligibleTotal', delta)
    if (record.subtitleSuccess) bumpSignedNumber(entry, 'subtitleSuccess', delta)
    else bumpSignedNumber(entry, 'subtitleFail', delta)
    if (shouldCountSummarySuccess(record)) bumpSignedNumber(entry, 'summarySuccess', delta)
    else if (shouldCountSummaryFailure(record)) bumpSignedNumber(entry, 'summaryFail', delta)
  }
  if (!record.noSubtitle && record.tracksConfirmed) {
    bumpSignedNumber(entry, 'tracksTotal', delta)
    if (record.subtitleSuccess) bumpSignedNumber(entry, 'tracksSubtitleSuccess', delta)
    else bumpSignedNumber(entry, 'tracksSubtitleFail', delta)
    if (shouldCountSummarySuccess(record)) bumpSignedNumber(entry, 'tracksSummarySuccess', delta)
    else if (shouldCountSummaryFailure(record)) bumpSignedNumber(entry, 'tracksSummaryFail', delta)
  }
  if (record.noSubtitle) bumpSignedNumber(entry, 'noSubtitleTotal', delta)
}

function ensurePathStats(aggregate: Record<string, any>, pathKey: PathKey) {
  if (!aggregate.pathStats[pathKey]) {
    aggregate.pathStats[pathKey] = {
      total: 0,
      attempted: 0,
      success: 0,
      fail: 0,
      timeout: 0,
      skipped: 0,
      winner: 0,
      byStatus: {},
      byAttemptState: {},
    }
  }
  return aggregate.pathStats[pathKey]
}

function applySubtitleDiagAggregateRecord(aggregate: Record<string, any>, recordInput: Record<string, any>, delta = 1) {
  const aggregateBase = sanitizeSubtitleDiagAggregate(aggregate ? cloneObject(aggregate) : createEmptySubtitleDiagAggregate())
  const record = sanitizeSubtitleDiagRecord(recordInput)
  aggregateBase.updatedAt = Date.now()

  applyOutcomeStatsEntry(aggregateBase, record, delta)

  const scene = record.entryType || 'other_to_watch'
  if (!aggregateBase.sceneStats[scene]) {
    aggregateBase.sceneStats[scene] = createOutcomeStatsEntry()
  }
  applyOutcomeStatsEntry(aggregateBase.sceneStats[scene], record, delta)

  const version = record.version || 'unknown'
  if (!aggregateBase.versionStats[version]) {
    aggregateBase.versionStats[version] = createOutcomeStatsEntry()
  }
  applyOutcomeStatsEntry(aggregateBase.versionStats[version], record, delta)

  PATH_KEYS.forEach((pathKey) => {
    const status = record[pathKey] || 'unknown'
    const attemptState = record[ATTEMPT_STATE_FIELD_MAP[pathKey]] || 'not_invoked'
    const pathStats = ensurePathStats(aggregateBase, pathKey)
    bumpCounter(pathStats.byStatus, status || 'unknown', delta)
    bumpCounter(pathStats.byAttemptState, attemptState, delta)
    if (isAttemptedAttemptState(attemptState)) {
      bumpSignedNumber(pathStats, 'attempted', delta)
      pathStats.total = pathStats.attempted
    }
    if (attemptState === 'success') bumpSignedNumber(pathStats, 'success', delta)
    else if (attemptState === 'timeout') bumpSignedNumber(pathStats, 'timeout', delta)
    else if (isFailureAttemptState(attemptState)) bumpSignedNumber(pathStats, 'fail', delta)
    else if (attemptState === 'skipped_after_winner') bumpSignedNumber(pathStats, 'skipped', delta)
    if (record.winningPath === pathKeyToWinningPath(pathKey)) bumpSignedNumber(pathStats, 'winner', delta)
  })

  bumpCounter(aggregateBase.winnerStats, record.winningPath || 'none', delta)
  bumpCounter(aggregateBase.resolutionStats, record.resolutionType || deriveResolutionType(record.finalDecision), delta)

  ensureArray(record.failureReasons).forEach((reason) => bumpCounter(aggregateBase.reasonStats, reason, delta))
  ensureArray(record.riskTags).forEach((tag) => bumpCounter(aggregateBase.riskStats, tag, delta))

  return aggregateBase
}

export function updateSubtitleDiagAggregate(aggregate: Record<string, any>, recordInput: Record<string, any>) {
  return applySubtitleDiagAggregateRecord(aggregate, recordInput, 1)
}

export function replaceSubtitleDiagAggregateRecord(
  aggregate: Record<string, any>,
  previousRecordInput: Record<string, any> | null,
  nextRecordInput: Record<string, any>
) {
  let nextAggregate = sanitizeSubtitleDiagAggregate(aggregate ? cloneObject(aggregate) : createEmptySubtitleDiagAggregate())
  if (previousRecordInput) nextAggregate = applySubtitleDiagAggregateRecord(nextAggregate, previousRecordInput, -1)
  return applySubtitleDiagAggregateRecord(nextAggregate, nextRecordInput, 1)
}

export function computeSubtitleDiagAggregateFromRecords(records: Record<string, any>[] = []) {
  return records.reduce((aggregate, record) => updateSubtitleDiagAggregate(aggregate, record), createEmptySubtitleDiagAggregate())
}

export function mergeRecentSubtitleDiagRecords(records: Record<string, any>[] = [], nextRecord: Record<string, any>, limit?: number | null) {
  const nextRecordId = sanitizeSubtitleDiagRecord(nextRecord).id
  const existing = (records || [])
    .map(sanitizeSubtitleDiagRecord)
    .find((record) => record.id === nextRecordId) || null
  const next = sanitizeSubtitleDiagRecord(mergeSubtitleDiagRecord(existing, nextRecord))
  const parsedLimit = Number(limit)
  const max = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.max(1, Math.floor(parsedLimit))
    : normalizeDiagSampleLimit(limit)
  const merged = [next]
  const seen = new Set([next.id])
  for (const record of records) {
    const sanitized = sanitizeSubtitleDiagRecord(record)
    if (seen.has(sanitized.id)) continue
    seen.add(sanitized.id)
    merged.push(sanitized)
  }
  merged.sort((left, right) => (right.timestamp || 0) - (left.timestamp || 0))
  return merged.slice(0, max)
}

export function selectRecentEligibleSubtitleDiagRecords(records: Record<string, any>[] = [], limit = 100) {
  const parsedLimit = Number(limit)
  const max = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.max(1, Math.floor(parsedLimit)) : 100
  return (records || [])
    .map(sanitizeSubtitleDiagRecord)
    .filter((record) => !record.noSubtitle)
    .sort((left, right) => (right.timestamp || 0) - (left.timestamp || 0))
    .slice(0, max)
}

export function selectLatestSubtitleDiagRecord(records: Record<string, any>[] = [], videoId = '') {
  if (!videoId) return null
  let latest: Record<string, any> | null = null
  for (const record of records) {
    const sanitized = sanitizeSubtitleDiagRecord(record)
    if (sanitized.videoId !== videoId) continue
    if (!latest || sanitized.timestamp > latest.timestamp) latest = sanitized
  }
  return latest
}

function isValidTimingMetric(value: unknown): boolean {
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric > 0
}

function createEmptyTimingMetricStats(minSamples: number) {
  return {
    count: 0,
    medianMs: null,
    averageMs: null,
    minMs: null,
    maxMs: null,
    hasEnoughSamples: false,
    insufficientReason: 'sample_count_below_minimum',
    minSamples,
  }
}

function computeTimingMetricStats(values: unknown[] = [], minSamples = 5) {
  const samples = values
    .map(Number)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((left, right) => left - right)
  if (samples.length === 0) return createEmptyTimingMetricStats(minSamples)
  const middle = Math.floor(samples.length / 2)
  const medianMs = samples.length % 2 === 0
    ? (samples[middle - 1] + samples[middle]) / 2
    : samples[middle]
  const averageMs = samples.reduce((sum, value) => sum + value, 0) / samples.length
  const hasEnoughSamples = samples.length >= minSamples
  return {
    count: samples.length,
    medianMs,
    averageMs,
    minMs: samples[0],
    maxMs: samples[samples.length - 1],
    hasEnoughSamples,
    insufficientReason: hasEnoughSamples ? '' : 'sample_count_below_minimum',
    minSamples,
  }
}

function collectSharedSessionDriftRecordIds(records: Record<string, any>[] = []) {
  const sessionVideoIds = new Map<number, Set<string>>()
  records.forEach((record) => {
    const sessionStartedAt = Number(record?.timing?.sessionStartedAt) || 0
    const videoId = record?.videoId ? String(record.videoId) : ''
    if (!sessionStartedAt || !videoId) return
    if (!sessionVideoIds.has(sessionStartedAt)) sessionVideoIds.set(sessionStartedAt, new Set())
    sessionVideoIds.get(sessionStartedAt)?.add(videoId)
  })
  const excluded = new Set<string>()
  records.forEach((record) => {
    const sessionStartedAt = Number(record?.timing?.sessionStartedAt) || 0
    const videoIds = sessionStartedAt ? sessionVideoIds.get(sessionStartedAt) : null
    if (videoIds && videoIds.size > 1) excluded.add(record.id)
  })
  return excluded
}

function shouldSkipSummaryTimingAggregateSample(record: Record<string, any> | null = null) {
  if (!record || !record.timing) return false
  if (record.summaryLoadKind === 'cache' || record.summarySource === 'cache') return true
  const subtitleToSummaryStartMs = normalizeTimingDuration(record.timing.subtitleToSummaryStartMs)
  const summaryFirstVisibleMs = normalizeTimingDuration(record.timing.summaryFirstVisibleMs)
  const summaryRequestStartedAt = normalizeTimingPoint(record.timing.summaryRequestStartedAt)
  const summaryCompletedAt = normalizeTimingPoint(record.timing.summaryCompletedAt)
  const requestToDoneMs =
    summaryRequestStartedAt !== null &&
    summaryCompletedAt !== null &&
    summaryCompletedAt >= summaryRequestStartedAt
      ? summaryCompletedAt - summaryRequestStartedAt
      : null
  return Boolean(
    subtitleToSummaryStartMs !== null &&
    subtitleToSummaryStartMs > 30000 &&
    summaryFirstVisibleMs !== null &&
    summaryFirstVisibleMs <= 5000 &&
    requestToDoneMs !== null &&
    requestToDoneMs <= 10000
  )
}

export function computeSubtitleDiagTimingAggregateFromRecords(
  records: Record<string, any>[] = [],
  { limit = 100, minSamples = 5 }: { limit?: number | null; minSamples?: number | null } = {}
) {
  const parsedLimit = Number(limit)
  const max = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.floor(parsedLimit) : 100
  const parsedMinSamples = Number(minSamples)
  const minimum = Number.isFinite(parsedMinSamples) && parsedMinSamples > 0 ? Math.floor(parsedMinSamples) : 5
  const recentBase = (records || [])
    .map(sanitizeSubtitleDiagRecord)
    .filter((record) => !record.timingExcludedReason)
    .sort((left, right) => (right.timestamp || 0) - (left.timestamp || 0))
    .slice(0, max)
  const sharedSessionDriftRecordIds = collectSharedSessionDriftRecordIds(recentBase)
  const recent = recentBase.filter((record) => !sharedSessionDriftRecordIds.has(record.id))
  const subtitleValues: number[] = []
  const summaryFirstVisibleValues: number[] = []
  recent.forEach((record) => {
    if (record.subtitleSuccess && record.timing && isValidTimingMetric(record.timing.openToSubtitleMs)) {
      subtitleValues.push(record.timing.openToSubtitleMs)
    }
    if (
      record.summarySuccess &&
      record.timing &&
      isValidTimingMetric(record.timing.openToSummaryFirstVisibleMs) &&
      !shouldSkipSummaryTimingAggregateSample(record)
    ) {
      summaryFirstVisibleValues.push(record.timing.openToSummaryFirstVisibleMs)
    }
  })
  return {
    limit: max,
    minSamples: minimum,
    subtitle: computeTimingMetricStats(subtitleValues, minimum),
    summaryFirstVisible: computeTimingMetricStats(summaryFirstVisibleValues, minimum),
    updatedAt: Date.now(),
  }
}

export function buildSubtitleDiagHealth({
  aggregate = null,
  recentAggregate = null,
  records = [],
}: {
  aggregate?: Record<string, any> | null
  recentAggregate?: Record<string, any> | null
  records?: Record<string, any>[]
} = {}) {
  const safeAggregate = sanitizeSubtitleDiagAggregate(aggregate || createEmptySubtitleDiagAggregate())
  const safeRecords = (records || []).map(sanitizeSubtitleDiagRecord)
  const computedRecent = recentAggregate ? sanitizeSubtitleDiagAggregate(recentAggregate) : computeSubtitleDiagAggregateFromRecords(safeRecords)
  const issues: string[] = []
  if (safeAggregate.total > 0 && safeRecords.length === 0) issues.push('records_empty_with_nonzero_aggregate')
  if (safeRecords.length === 0 && computedRecent.total === 0) issues.push('recent_zero_with_empty_records')
  if (computedRecent.total !== safeRecords.length) issues.push('recent_aggregate_record_mismatch')
  return {
    hasIssues: issues.length > 0,
    issues,
    aggregateTotal: safeAggregate.total,
    recentTotal: computedRecent.total,
    recordCount: safeRecords.length,
    updatedAt: Date.now(),
  }
}
