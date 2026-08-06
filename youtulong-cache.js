/**
 * Glarity 摘要缓存模块
 * 存储引擎：IndexedDB
 * 数据库：glarity_cache
 */
(function (global) {
  'use strict';

  const DB_NAME = 'glarity_cache';
  const DB_VERSION = 2;
  const STORE_SUMMARIES = 'summaries';
  const STORE_META = 'meta';
  const STORE_SUBTITLE_DIAGNOSTICS = 'subtitle_diagnostics';

  const DEFAULT_MAX_SIZE = 200 * 1024 * 1024; // 200MB
  const DEFAULT_MAX_DAYS = 300;
  const DIAG_SETTINGS_KEY = 'subtitleDiagSettings';
  const DIAG_AGGREGATE_KEY = 'subtitleDiagAggregate';
  const DIAG_RECORDS_KEY = 'subtitleDiagRecords';
  const DIAG_LIMIT_OPTIONS = [100, 200, 500];
  const DEFAULT_DIAG_SAMPLE_LIMIT = 200;
  const PATH_KEYS = ['pathA', 'pathB', 'pathC', 'qo0', 'gsc'];
  const ATTEMPT_STATE_FIELD_MAP = {
    pathA: 'pathAAttemptState',
    pathB: 'pathBAttemptState',
    pathC: 'pathCAttemptState',
    qo0: 'qo0AttemptState',
    gsc: 'gscAttemptState',
  };
  const ATTEMPT_STATES = ['not_invoked', 'started', 'success', 'failed', 'timeout', 'skipped_after_winner'];

  let db = null;

  // ─── 数据库初始化 ────────────────────────────────────────────────

  function initDB() {
    return new Promise((resolve, reject) => {
      if (db) { resolve(db); return; }

      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains(STORE_SUMMARIES)) {
          const s = d.createObjectStore(STORE_SUMMARIES, { keyPath: 'key' });
          s.createIndex('platform',    'platform',    { unique: false });
          s.createIndex('provider',    'provider',    { unique: false });
          s.createIndex('last_access', 'last_access', { unique: false });
          s.createIndex('created_at',  'created_at',  { unique: false });
        }
        if (!d.objectStoreNames.contains(STORE_META)) {
          d.createObjectStore(STORE_META, { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains(STORE_SUBTITLE_DIAGNOSTICS)) {
          const s = d.createObjectStore(STORE_SUBTITLE_DIAGNOSTICS, { keyPath: 'id' });
          s.createIndex('timestamp', 'timestamp', { unique: false });
          s.createIndex('entryType', 'entryType', { unique: false });
          s.createIndex('finalDecision', 'finalDecision', { unique: false });
          s.createIndex('version', 'version', { unique: false });
        }
      };

      req.onsuccess = (e) => { db = e.target.result; resolve(db); };
      req.onerror   = (e) => reject(e.target.error);
    });
  }

  // ─── 工具函数 ────────────────────────────────────────────────────

  function extractYouTubeId(url) {
    const patterns = [
      /[?&]v=([^&]+)/,
      /youtu\.be\/([^?&/]+)/,
      /youtube\.com\/shorts\/([^?&/]+)/,
      /youtube\.com\/live\/([^?&/]+)/,
      /youtube\.com\/embed\/([^?&/]+)/,
    ];
    for (const p of patterns) {
      const m = url.match(p);
      if (m) return m[1];
    }
    return null;
  }

  function isLiveStreamUrl(url) {
    if (!url) return false;
    if (/bilibili\.com\/live\//.test(url))     return true;
    if (/youtube\.com\/live\//.test(url))      return true;
    if (/twitch\.tv\//.test(url))              return true;
    if (/nicovideo\.jp\/live\//.test(url))     return true;
    if (/live\.bilibili\.com/.test(url))       return true;
    return false;
  }

  /** S1 DOM Live chrome (browser only) — visible live controls only. */
  function detectPlayerLiveControlDom(doc) {
    if (!doc || typeof doc.querySelector !== 'function') return false;
    const selectors = [
      '#movie_player .ytp-time-display.notranslate.ytp-live button',
      '#movie_player .ytp-time-display.ytp-live button',
      '#movie_player .ytp-time-display.ytp-live',
      '#movie_player .ytp-live-badge',
      'button.ytp-live-badge',
    ];
    const view = doc.defaultView;
    for (let i = 0; i < selectors.length; i++) {
      try {
        const nodes = doc.querySelectorAll ? doc.querySelectorAll(selectors[i]) : [];
        const list = nodes && nodes.length ? nodes : [];
        for (let j = 0; j < list.length; j++) {
          const el = list[j];
          if (!el) continue;
          const cls = String(el.className || (el.getAttribute && el.getAttribute('class')) || '');
          const parent = el.closest ? el.closest('.ytp-time-display.ytp-live, .ytp-live, .ytp-live-badge') : null;
          const parentCls = parent ? String(parent.className || '') : '';
          if (!/ytp-live/i.test(cls + ' ' + parentCls)) continue;
          try {
            const rect = el.getBoundingClientRect && el.getBoundingClientRect();
            if (rect && (rect.width <= 0 || rect.height <= 0)) continue;
            const style = (view && view.getComputedStyle) ? view.getComputedStyle(el) : null;
            if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) continue;
          } catch (_) {}
          return true;
        }
      } catch (_) {}
    }
    return false;
  }

  function detectPlayerResponseLiveFlag(playerResponse, expectedVideoId) {
    let obj = playerResponse;
    if (!obj) return false;
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj); } catch (_) { return false; }
    }
    if (!obj || typeof obj !== 'object') return false;
    try {
      const vd = obj.videoDetails || {};
      if (expectedVideoId) {
        if (!vd.videoId || String(vd.videoId) !== String(expectedVideoId)) return false;
      }
      const micro = (obj.microformat && obj.microformat.playerMicroformatRenderer) || null;
      const lbd = (micro && micro.liveBroadcastDetails) || obj.liveBroadcastDetails || null;
      if (lbd && (lbd.isLiveNow === true || lbd.isLiveNow === 'true')) return true;
      if (vd.isLive === true || vd.isLive === 'true') return true;
      const playability = obj.playabilityStatus || {};
      if (playability.liveStreamability) return true;
    } catch (_) { return false; }
    return false;
  }

  /**
   * Unified "live now" for page scripts.
   * S1 visible DOM ∨ S2 matching player response ∨ weak /live/ URL.
   */
  function isYouTubeLivePage(url, doc) {
    if (isLiveStreamUrl(url)) return true;
    const root = doc || (typeof document !== 'undefined' ? document : null);
    if (detectPlayerLiveControlDom(root)) return true;
    let expectedVideoId = '';
    try {
      expectedVideoId = new URL(url || '', 'https://www.youtube.com').searchParams.get('v') || '';
    } catch (_) {}
    try {
      const win = (root && root.defaultView) || (typeof window !== 'undefined' ? window : null);
      if (win) {
        const pr = win.ytInitialPlayerResponse
          || (win.ytplayer && win.ytplayer.config && win.ytplayer.config.args && win.ytplayer.config.args.player_response)
          || null;
        if (detectPlayerResponseLiveFlag(pr, expectedVideoId)) return true;
      }
    } catch (_) {}
    return false;
  }

  function detectPlatform(url) {
    if (/youtube\.com|youtu\.be/.test(url))   return 'youtube';
    if (/bilibili\.com/.test(url))             return 'bilibili';
    if (/twitter\.com|x\.com/.test(url))       return 'twitter';
    if (/tiktok\.com/.test(url))               return 'tiktok';
    if (/weibo\.com/.test(url))                return 'weibo';
    if (/xiaohongshu\.com/.test(url))          return 'xiaohongshu';
    if (/nicovideo\.jp/.test(url))             return 'nicovideo';
    return 'other';
  }

  function normalizeSummaryType(summaryType) {
    return summaryType || 'youtube_summary';
  }

  function normalizeCacheLanguage(language) {
    const value = String(language || '').trim();
    if (value === 'zh-CN') return 'zh-Hans';
    if (value === 'zh-TW' || value === 'zh-HK') return 'zh-Hant';
    return value;
  }

  function isLanguageCompatibleCacheEntry(entry, summaryType, targetLanguage) {
    const normalizedTargetLanguage = normalizeCacheLanguage(targetLanguage);
    if (normalizeSummaryType(summaryType) !== 'faq_summary') return true;
    if (!normalizedTargetLanguage) return true;
    if (!entry) return false;
    return normalizeCacheLanguage(entry && entry.language) === normalizedTargetLanguage;
  }

  function generateKey(url, provider, summaryType) {
    const normalizedSummaryType = normalizeSummaryType(summaryType);
    const vid = extractYouTubeId(url);
    if (vid) return `${vid}_${provider}_${normalizedSummaryType}`;
    const clean = url.split('#')[0].split('?')[0];
    return `${clean}_${provider}_${normalizedSummaryType}`;
  }

  function hashPrompt(systemPrompt, customPrompt) {
    const str = (systemPrompt || '') + '||' + (customPrompt || '');
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(31, h) + str.charCodeAt(i) | 0;
    }
    return (h >>> 0).toString(16);
  }

  function byteSize(str) {
    try { return new Blob([str || '']).size; } catch (e) { return (str || '').length * 2; }
  }

  function estimateEntrySize(entry) {
    return (
      byteSize(entry.summary) +
      byteSize(entry.title) +
      byteSize(entry.url) +
      byteSize(entry.video_id) +
      byteSize(entry.channel_name) +
      byteSize(entry.language) +
      byteSize(entry.summary_type) +
      byteSize(entry.model) +
      byteSize(entry.prompt_profile) +
      byteSize(entry.prompt_hash) +
      320
    );
  }

  function createEmptySubtitleDiagAggregate() {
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
    };
  }

  function normalizeDiagSampleLimit(limit) {
    const num = Number(limit);
    return DIAG_LIMIT_OPTIONS.includes(num) ? num : DEFAULT_DIAG_SAMPLE_LIMIT;
  }

  function cloneObject(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function ensureArray(value) {
    return Array.isArray(value) ? value.filter(Boolean) : [];
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function sanitizeInnerTubeClientResults(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter(Boolean)
      .map((item) => ({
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
      }));
  }

  function normalizeTimingPoint(value) {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  function normalizeTimingDuration(value) {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  function deriveTimingDuration(start, end, fallback = null) {
    if (start !== null && end !== null && end >= start) return end - start;
    return normalizeTimingDuration(fallback);
  }

  function sanitizeSubtitleDiagTiming(inputTiming = null) {
    if (!inputTiming || typeof inputTiming !== 'object') return null;
    const sessionStartedAt = normalizeTimingPoint(inputTiming.sessionStartedAt);
    const subtitleProbeStartedAt = normalizeTimingPoint(inputTiming.subtitleProbeStartedAt);
    const subtitleReadyAt = normalizeTimingPoint(inputTiming.subtitleReadyAt);
    const summaryRequestStartedAt = normalizeTimingPoint(inputTiming.summaryRequestStartedAt);
    const summaryFirstVisibleAt = normalizeTimingPoint(inputTiming.summaryFirstVisibleAt);
    const summaryCompletedAt = normalizeTimingPoint(inputTiming.summaryCompletedAt);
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
    };
  }

  function deriveImplicitTimingExcludedReason(timing = null) {
    if (!timing || typeof timing !== 'object') return '';
    const sessionStartedAt = normalizeTimingPoint(timing.sessionStartedAt);
    const subtitleProbeStartedAt = normalizeTimingPoint(timing.subtitleProbeStartedAt);
    const subtitleReadyAt = normalizeTimingPoint(timing.subtitleReadyAt);
    const summaryRequestStartedAt = normalizeTimingPoint(timing.summaryRequestStartedAt);
    const summaryFirstVisibleAt = normalizeTimingPoint(timing.summaryFirstVisibleAt);
    const summaryCompletedAt = normalizeTimingPoint(timing.summaryCompletedAt);
    const summaryFirstVisibleMs = normalizeTimingDuration(timing.summaryFirstVisibleMs);
    const openToSummaryFirstVisibleMs = normalizeTimingDuration(timing.openToSummaryFirstVisibleMs);
    if (
      (sessionStartedAt !== null && summaryRequestStartedAt !== null && summaryRequestStartedAt < sessionStartedAt) ||
      (sessionStartedAt !== null && summaryFirstVisibleAt !== null && summaryFirstVisibleAt < sessionStartedAt) ||
      (sessionStartedAt !== null && summaryCompletedAt !== null && summaryCompletedAt < sessionStartedAt) ||
      (summaryRequestStartedAt !== null && summaryFirstVisibleAt !== null && summaryFirstVisibleAt < summaryRequestStartedAt) ||
      (summaryRequestStartedAt !== null && summaryCompletedAt !== null && summaryCompletedAt < summaryRequestStartedAt) ||
      (summaryFirstVisibleAt !== null && summaryCompletedAt !== null && summaryCompletedAt < summaryFirstVisibleAt)
    ) {
      return 'time_order_invalid';
    }
    if (
      sessionStartedAt !== null &&
      subtitleProbeStartedAt !== null &&
      subtitleProbeStartedAt - sessionStartedAt > 15000
    ) {
      return 'session_anchor_drift';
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
      return 'session_anchor_drift';
    }
    return '';
  }

  function mergeSubtitleDiagRecord(existingRecord = null, nextRecord = {}) {
    const merged = {
      ...(isPlainObject(existingRecord) ? existingRecord : {}),
      ...(isPlainObject(nextRecord) ? nextRecord : {}),
    };
    const existingTiming = isPlainObject(existingRecord) && isPlainObject(existingRecord.timing)
      ? existingRecord.timing
      : null;
    const nextTiming = isPlainObject(nextRecord) && isPlainObject(nextRecord.timing)
      ? nextRecord.timing
      : null;
    if (existingTiming || nextTiming) {
      merged.timing = {
        ...(existingTiming || {}),
        ...(nextTiming || {}),
      };
    }
    return merged;
  }

  function nowId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function pathSuccessStatus(pathKey) {
    if (pathKey === 'qo0') return 'tracks';
    if (pathKey === 'gsc') return 'hit';
    return 'success';
  }

  function getWinningPathValues() {
    return ['A', 'B', 'C', 'Qo0', 'gSC', 'none'];
  }

  function pathKeyToWinningPath(pathKey) {
    if (pathKey === 'pathA') return 'A';
    if (pathKey === 'pathB') return 'B';
    if (pathKey === 'pathC') return 'C';
    if (pathKey === 'qo0') return 'Qo0';
    if (pathKey === 'gsc') return 'gSC';
    return 'none';
  }

  function isAttemptedAttemptState(state) {
    return ['started', 'success', 'failed', 'timeout'].includes(state);
  }

  function isFailureAttemptState(state) {
    return state === 'failed';
  }

  function deriveAttemptState(pathKey, status, explicitAttemptState) {
    const value = status || 'unknown';
    if (value === pathSuccessStatus(pathKey)) return 'success';
    if (value === 'timeout') return 'timeout';
    if (ATTEMPT_STATES.includes(explicitAttemptState)) return explicitAttemptState;
    if (value === 'unknown' || value === 'no-hit') return 'not_invoked';
    return 'failed';
  }

  function normalizeWinnerAlignedPathStatus(record) {
    if (!record || record.winningPath === 'none') return record;
    if (!(record.subtitleStatus === 'success' || record.finalDecision === 'success' || record.subtitleSuccess === true)) {
      return record;
    }
    if (record.winningPath === 'A') record.pathA = pathSuccessStatus('pathA');
    else if (record.winningPath === 'B') record.pathB = pathSuccessStatus('pathB');
    else if (record.winningPath === 'C') record.pathC = pathSuccessStatus('pathC');
    else if (record.winningPath === 'Qo0') record.qo0 = pathSuccessStatus('qo0');
    else if (record.winningPath === 'gSC') record.gsc = pathSuccessStatus('gsc');
    return record;
  }

  function deriveResolutionType(finalDecision, explicitResolutionType) {
    if (explicitResolutionType) return explicitResolutionType;
    if (finalDecision === 'success') return 'success';
    if (finalDecision === 'no-subtitle') return 'no_subtitle';
    return 'failed';
  }

  function deriveSubtitleState(input = {}) {
    if (input.subtitleState === 'probing' || input.subtitleState === 'tracks_ready' || input.subtitleState === 'no_subtitle' || input.subtitleState === 'failed') {
      return input.subtitleState;
    }
    if (input.finalDecision === 'pending') return 'probing';
    if (input.noSubtitle === true || input.finalDecision === 'no-subtitle') return 'no_subtitle';
    if (input.tracksConfirmed === true || input.qo0 === 'tracks') {
      return 'tracks_ready';
    }
    return 'failed';
  }

  function deriveSubtitleStatus(input = {}, subtitleState) {
    if (input.subtitleStatus === 'probing' || input.subtitleStatus === 'success' || input.subtitleStatus === 'no_subtitle' || input.subtitleStatus === 'failed') {
      return input.subtitleStatus;
    }
    if (subtitleState === 'probing') return 'probing';
    if (subtitleState === 'no_subtitle') return 'no_subtitle';
    if (input.subtitleSuccess === true || input.finalDecision === 'success') return 'success';
    return 'failed';
  }

  function hasSummaryArrivalEvidence(input = {}) {
    if (input.timingExcludedReason === 'stale_session') return false;
    const timing = isPlainObject(input.timing) ? input.timing : {};
    return (
      isValidTimingMetric(timing.summaryFirstVisibleAt) ||
      isValidTimingMetric(timing.openToSummaryFirstVisibleMs) ||
      isValidTimingMetric(timing.summaryFirstVisibleMs)
    );
  }

  function deriveSummaryStatus(input = {}, subtitleStatus) {
    if (input.noSubtitle === true || input.finalDecision === 'no-subtitle' || subtitleStatus === 'no_subtitle' || input.summaryStatus === 'skipped_no_subtitle') return 'skipped_no_subtitle';
    if (input.summaryStatus === 'success' || input.summarySuccess === true || hasSummaryArrivalEvidence(input)) return 'success';
    if (input.summaryStatus === 'pending' || input.summaryStatus === 'skipped_manual' || input.summaryStatus === 'skipped_no_subtitle' || input.summaryStatus === 'failed') {
      return input.summaryStatus;
    }
    if (input.finalDecision === 'pending' || subtitleStatus === 'probing') return 'pending';
    return 'failed';
  }

  function shouldCountSummarySuccess(record) {
    return Boolean(record && !record.noSubtitle && record.summaryStatus === 'success' && record.summarySuccess);
  }

  function shouldCountSummaryFailure(record) {
    return Boolean(record && !record.noSubtitle && record.summaryStatus === 'failed');
  }

  function deriveSubtitleSource(input = {}) {
    if (input.subtitleSource) return input.subtitleSource;
    if (getWinningPathValues().includes(input.winningPath)) return input.winningPath;
    if (getWinningPathValues().includes(input.finalSource)) return input.finalSource;
    return 'none';
  }

  function deriveSummarySource(input = {}, summaryStatus) {
    if (input.summarySource) return input.summarySource;
    if (summaryStatus === 'skipped_manual') return 'manual';
    if (summaryStatus === 'skipped_no_subtitle') return 'skipped';
    if (
      Object.prototype.hasOwnProperty.call(input, 'summarySuccess') ||
      Object.prototype.hasOwnProperty.call(input, 'subtitleSuccess') ||
      Object.prototype.hasOwnProperty.call(input, 'finalDecision')
    ) {
      return 'subtitle_pipeline';
    }
    return 'none';
  }

  function deriveSummaryLoadKind(input = {}, summarySource = '') {
    if (input.summaryLoadKind === 'cache') return 'cache';
    if (input.summaryLoadKind === 'fresh') return 'fresh';
    if (summarySource === 'cache') return 'cache';
    return '';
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
    };
  }

  function shouldCountPathStatus(status) {
    return Boolean(status) && status !== 'unknown';
  }

  function sanitizeSubtitleDiagRecord(input = {}) {
    const isLive = Boolean(input && (input.isLive === true || input.skipReason === 'live'));
    // Live samples must not pollute eligible / path fail stats.
    if (isLive) {
      input = Object.assign({}, input, {
        isLive: true,
        noSubtitle: true,
        finalDecision: (input.finalDecision === 'success') ? 'success' : 'no-subtitle',
        subtitleState: input.subtitleState === 'tracks_ready' ? input.subtitleState : 'no_subtitle',
        gsc: input.gsc === 'hit' ? 'hit' : 'unknown',
        pathA: input.pathA === 'success' ? 'success' : 'unknown',
        pathB: input.pathB === 'success' ? 'success' : 'unknown',
        pathC: input.pathC === 'success' ? 'success' : 'unknown',
        qo0: input.qo0 === 'tracks' ? 'tracks' : 'unknown',
        gscAttemptState: input.gsc === 'hit' ? (input.gscAttemptState || 'success') : 'not_invoked',
        pathAAttemptState: (input.pathA === 'success') ? (input.pathAAttemptState || 'success') : 'not_invoked',
        pathBAttemptState: (input.pathB === 'success') ? (input.pathBAttemptState || 'success') : 'not_invoked',
        pathCAttemptState: (input.pathC === 'success') ? (input.pathCAttemptState || 'success') : 'not_invoked',
        qo0AttemptState: (input.qo0 === 'tracks') ? (input.qo0AttemptState || 'success') : 'not_invoked',
      });
    }
    const subtitleState = deriveSubtitleState(input);
    const subtitleStatus = deriveSubtitleStatus(input, subtitleState);
    const summaryStatus = deriveSummaryStatus(input, subtitleStatus);
    const timing = sanitizeSubtitleDiagTiming(input.timing);
    const summarySource = deriveSummarySource(input, summaryStatus);
    const timingExcludedReason = input.timingExcludedReason || deriveImplicitTimingExcludedReason(timing);
    const record = {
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
    };
    normalizeWinnerAlignedPathStatus(record);
    record.pathAAttemptState = deriveAttemptState('pathA', record.pathA, input.pathAAttemptState);
    record.pathBAttemptState = deriveAttemptState('pathB', record.pathB, input.pathBAttemptState);
    record.pathCAttemptState = deriveAttemptState('pathC', record.pathC, input.pathCAttemptState);
    record.qo0AttemptState = deriveAttemptState('qo0', record.qo0, input.qo0AttemptState);
    record.gscAttemptState = deriveAttemptState('gsc', record.gsc, input.gscAttemptState);
    return record;
  }

  function bumpCounter(map, key, delta = 1) {
    if (!key) return;
    const next = (Number(map[key]) || 0) + delta;
    if (next <= 0) delete map[key];
    else map[key] = next;
  }

  function bumpSignedNumber(target, key, delta = 1) {
    target[key] = Math.max(0, (Number(target[key]) || 0) + delta);
  }

  function applyOutcomeStatsEntry(entry, record, delta = 1) {
    bumpSignedNumber(entry, 'total', delta);
    if (!record.noSubtitle) {
      bumpSignedNumber(entry, 'eligibleTotal', delta);
      if (record.subtitleSuccess) bumpSignedNumber(entry, 'subtitleSuccess', delta);
      else bumpSignedNumber(entry, 'subtitleFail', delta);
      if (shouldCountSummarySuccess(record)) bumpSignedNumber(entry, 'summarySuccess', delta);
      else if (shouldCountSummaryFailure(record)) bumpSignedNumber(entry, 'summaryFail', delta);
    }
    if (!record.noSubtitle && record.tracksConfirmed) {
      bumpSignedNumber(entry, 'tracksTotal', delta);
      if (record.subtitleSuccess) bumpSignedNumber(entry, 'tracksSubtitleSuccess', delta);
      else bumpSignedNumber(entry, 'tracksSubtitleFail', delta);
      if (shouldCountSummarySuccess(record)) bumpSignedNumber(entry, 'tracksSummarySuccess', delta);
      else if (shouldCountSummaryFailure(record)) bumpSignedNumber(entry, 'tracksSummaryFail', delta);
    }
    if (record.noSubtitle) bumpSignedNumber(entry, 'noSubtitleTotal', delta);
  }

  function ensurePathStats(aggregate, pathKey) {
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
      };
    }
    return aggregate.pathStats[pathKey];
  }

  function sanitizeStoredPathStatsEntry(entry = {}) {
    const safeEntry = entry || {};
    const next = {
      total: Number(safeEntry.attempted ?? safeEntry.total) || 0,
      attempted: Number(safeEntry.attempted ?? safeEntry.total) || 0,
      success: Number(safeEntry.success) || 0,
      fail: Number(safeEntry.fail) || 0,
      timeout: Number(safeEntry.timeout) || 0,
      skipped: Number(safeEntry.skipped) || 0,
      winner: Number(safeEntry.winner) || 0,
      byStatus: safeEntry.byStatus || {},
      byAttemptState: safeEntry.byAttemptState || {},
    };
    return next;
  }

  function sanitizeStoredOutcomeStatsEntry(entry = {}) {
    const total = Number(entry.total) || 0;
    const noSubtitleTotal = Number(entry.noSubtitleTotal) || 0;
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
    };
  }

  function sanitizeSubtitleDiagAggregate(aggregate) {
    const next = {
      ...createEmptySubtitleDiagAggregate(),
      ...(aggregate || {}),
      pathStats: {},
      winnerStats: aggregate && aggregate.winnerStats ? { ...aggregate.winnerStats } : {},
      resolutionStats: aggregate && aggregate.resolutionStats ? { ...aggregate.resolutionStats } : {},
      reasonStats: aggregate && aggregate.reasonStats ? { ...aggregate.reasonStats } : {},
      sceneStats: {},
      riskStats: aggregate && aggregate.riskStats ? { ...aggregate.riskStats } : {},
      versionStats: {},
    };
    delete next.retryStats;
    next.eligibleTotal = Number(aggregate && aggregate.eligibleTotal !== undefined ? aggregate.eligibleTotal : (next.total - next.noSubtitleTotal)) || 0;
    PATH_KEYS.forEach((pathKey) => {
      next.pathStats[pathKey] = sanitizeStoredPathStatsEntry(aggregate && aggregate.pathStats ? aggregate.pathStats[pathKey] : null);
    });
    Object.entries(aggregate && aggregate.sceneStats ? aggregate.sceneStats : {}).forEach(([key, value]) => {
      next.sceneStats[key] = sanitizeStoredOutcomeStatsEntry(value);
    });
    Object.entries(aggregate && aggregate.versionStats ? aggregate.versionStats : {}).forEach(([key, value]) => {
      next.versionStats[key] = sanitizeStoredOutcomeStatsEntry(value);
    });
    return next;
  }

  function applySubtitleDiagAggregateRecord(aggregate, recordInput, delta = 1) {
    const aggregateBase = sanitizeSubtitleDiagAggregate(aggregate ? cloneObject(aggregate) : createEmptySubtitleDiagAggregate());
    const record = sanitizeSubtitleDiagRecord(recordInput);
    aggregateBase.updatedAt = Date.now();

    applyOutcomeStatsEntry(aggregateBase, record, delta);

    const scene = record.entryType || 'other_to_watch';
    if (!aggregateBase.sceneStats[scene]) {
      aggregateBase.sceneStats[scene] = createOutcomeStatsEntry();
    }
    applyOutcomeStatsEntry(aggregateBase.sceneStats[scene], record, delta);

    const version = record.version || 'unknown';
    if (!aggregateBase.versionStats[version]) {
      aggregateBase.versionStats[version] = createOutcomeStatsEntry();
    }
    applyOutcomeStatsEntry(aggregateBase.versionStats[version], record, delta);

    PATH_KEYS.forEach((pathKey) => {
      const status = record[pathKey] || 'unknown';
      const attemptState = record[ATTEMPT_STATE_FIELD_MAP[pathKey]] || 'not_invoked';
      const pathStats = ensurePathStats(aggregateBase, pathKey);
      bumpCounter(pathStats.byStatus, status || 'unknown', delta);
      bumpCounter(pathStats.byAttemptState, attemptState, delta);
      if (isAttemptedAttemptState(attemptState)) {
        bumpSignedNumber(pathStats, 'attempted', delta);
        pathStats.total = pathStats.attempted;
      }
      if (attemptState === 'success') bumpSignedNumber(pathStats, 'success', delta);
      else if (attemptState === 'timeout') bumpSignedNumber(pathStats, 'timeout', delta);
      else if (isFailureAttemptState(attemptState)) bumpSignedNumber(pathStats, 'fail', delta);
      else if (attemptState === 'skipped_after_winner') bumpSignedNumber(pathStats, 'skipped', delta);
      if (record.winningPath === pathKeyToWinningPath(pathKey)) bumpSignedNumber(pathStats, 'winner', delta);
    });

    bumpCounter(aggregateBase.winnerStats, record.winningPath || 'none', delta);
    bumpCounter(aggregateBase.resolutionStats, record.resolutionType || deriveResolutionType(record.finalDecision), delta);

    ensureArray(record.failureReasons).forEach(reason => bumpCounter(aggregateBase.reasonStats, reason, delta));
    ensureArray(record.riskTags).forEach(tag => bumpCounter(aggregateBase.riskStats, tag, delta));

    return aggregateBase;
  }

  function updateSubtitleDiagAggregate(aggregate, recordInput) {
    return applySubtitleDiagAggregateRecord(aggregate, recordInput, 1);
  }

  function replaceSubtitleDiagAggregateRecord(aggregate, previousRecordInput, nextRecordInput) {
    let nextAggregate = sanitizeSubtitleDiagAggregate(aggregate ? cloneObject(aggregate) : createEmptySubtitleDiagAggregate());
    if (previousRecordInput) nextAggregate = applySubtitleDiagAggregateRecord(nextAggregate, previousRecordInput, -1);
    return applySubtitleDiagAggregateRecord(nextAggregate, nextRecordInput, 1);
  }

  function computeSubtitleDiagAggregateFromRecords(records = []) {
    return records.reduce((aggregate, record) => updateSubtitleDiagAggregate(aggregate, record), createEmptySubtitleDiagAggregate());
  }

  function mergeRecentSubtitleDiagRecords(records = [], nextRecord, limit) {
    const nextRecordId = sanitizeSubtitleDiagRecord(nextRecord).id;
    const existing = (records || [])
      .map(sanitizeSubtitleDiagRecord)
      .find((record) => record.id === nextRecordId) || null;
    const next = sanitizeSubtitleDiagRecord(mergeSubtitleDiagRecord(existing, nextRecord));
    const parsedLimit = Number(limit);
    const max = Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.max(1, Math.floor(parsedLimit))
      : normalizeDiagSampleLimit(limit);
    const merged = [next];
    const seen = new Set([next.id]);
    for (const record of records) {
      const sanitized = sanitizeSubtitleDiagRecord(record);
      if (seen.has(sanitized.id)) continue;
      seen.add(sanitized.id);
      merged.push(sanitized);
    }
    merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    return merged.slice(0, max);
  }

  function selectRecentEligibleSubtitleDiagRecords(records = [], limit = 100) {
    const parsedLimit = Number(limit);
    const max = Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.max(1, Math.floor(parsedLimit))
      : 100;
    return (records || [])
      .map(sanitizeSubtitleDiagRecord)
      .filter((record) => !record.noSubtitle)
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, max);
  }

  function isValidTimingMetric(value) {
    const num = Number(value);
    return Number.isFinite(num) && num > 0;
  }

  function createEmptyTimingMetricStats(minSamples) {
    return {
      count: 0,
      medianMs: null,
      averageMs: null,
      minMs: null,
      maxMs: null,
      hasEnoughSamples: false,
      insufficientReason: `sample_count_below_minimum`,
      minSamples,
    };
  }

  function computeTimingMetricStats(values = [], minSamples = 5) {
    const samples = values
      .map(Number)
      .filter((value) => Number.isFinite(value) && value > 0)
      .sort((a, b) => a - b);
    if (samples.length === 0) return createEmptyTimingMetricStats(minSamples);
    const middle = Math.floor(samples.length / 2);
    const medianMs = samples.length % 2 === 0
      ? (samples[middle - 1] + samples[middle]) / 2
      : samples[middle];
    const averageMs = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const hasEnoughSamples = samples.length >= minSamples;
    return {
      count: samples.length,
      medianMs,
      averageMs,
      minMs: samples[0],
      maxMs: samples[samples.length - 1],
      hasEnoughSamples,
      insufficientReason: hasEnoughSamples ? '' : 'sample_count_below_minimum',
      minSamples,
    };
  }

  function collectSharedSessionDriftRecordIds(records = []) {
    const sessionVideoIds = new Map();
    records.forEach((record) => {
      const sessionStartedAt = Number(record && record.timing && record.timing.sessionStartedAt) || 0;
      const videoId = record && record.videoId ? String(record.videoId) : '';
      if (!sessionStartedAt || !videoId) return;
      if (!sessionVideoIds.has(sessionStartedAt)) sessionVideoIds.set(sessionStartedAt, new Set());
      sessionVideoIds.get(sessionStartedAt).add(videoId);
    });
    const excluded = new Set();
    records.forEach((record) => {
      const sessionStartedAt = Number(record && record.timing && record.timing.sessionStartedAt) || 0;
      const videoIds = sessionStartedAt ? sessionVideoIds.get(sessionStartedAt) : null;
      if (videoIds && videoIds.size > 1) excluded.add(record.id);
    });
    return excluded;
  }

  function shouldSkipSummaryTimingAggregateSample(record = null) {
    if (!record || !record.timing) return false;
    if (record.summaryLoadKind === 'cache' || record.summarySource === 'cache') return true;
    const subtitleToSummaryStartMs = normalizeTimingDuration(record.timing.subtitleToSummaryStartMs);
    const summaryFirstVisibleMs = normalizeTimingDuration(record.timing.summaryFirstVisibleMs);
    const summaryRequestStartedAt = normalizeTimingPoint(record.timing.summaryRequestStartedAt);
    const summaryCompletedAt = normalizeTimingPoint(record.timing.summaryCompletedAt);
    const requestToDoneMs =
      summaryRequestStartedAt !== null &&
      summaryCompletedAt !== null &&
      summaryCompletedAt >= summaryRequestStartedAt
        ? summaryCompletedAt - summaryRequestStartedAt
        : null;
    return Boolean(
      subtitleToSummaryStartMs !== null &&
      subtitleToSummaryStartMs > 30000 &&
      summaryFirstVisibleMs !== null &&
      summaryFirstVisibleMs <= 5000 &&
      requestToDoneMs !== null &&
      requestToDoneMs <= 10000
    );
  }

  function computeSubtitleDiagTimingAggregateFromRecords(records = [], { limit = 100, minSamples = 5 } = {}) {
    const parsedLimit = Number(limit);
    const max = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.floor(parsedLimit) : 100;
    const parsedMinSamples = Number(minSamples);
    const minimum = Number.isFinite(parsedMinSamples) && parsedMinSamples > 0 ? Math.floor(parsedMinSamples) : 5;
    const recentBase = (records || [])
      .map(sanitizeSubtitleDiagRecord)
      .filter((record) => !record.timingExcludedReason)
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, max);
    const sharedSessionDriftRecordIds = collectSharedSessionDriftRecordIds(recentBase);
    const recent = recentBase.filter((record) => !sharedSessionDriftRecordIds.has(record.id));
    const subtitleValues = [];
    const summaryFirstVisibleValues = [];
    recent.forEach((record) => {
      if (record.subtitleSuccess && record.timing && isValidTimingMetric(record.timing.openToSubtitleMs)) {
        subtitleValues.push(record.timing.openToSubtitleMs);
      }
      if (
        record.summarySuccess &&
        record.timing &&
        isValidTimingMetric(record.timing.openToSummaryFirstVisibleMs) &&
        !shouldSkipSummaryTimingAggregateSample(record)
      ) {
        summaryFirstVisibleValues.push(record.timing.openToSummaryFirstVisibleMs);
      }
    });
    return {
      limit: max,
      minSamples: minimum,
      subtitle: computeTimingMetricStats(subtitleValues, minimum),
      summaryFirstVisible: computeTimingMetricStats(summaryFirstVisibleValues, minimum),
      updatedAt: Date.now(),
    };
  }

  function selectLatestSubtitleDiagRecord(records = [], videoId = '') {
    if (!videoId) return null;
    let latest = null;
    for (const record of records) {
      const sanitized = sanitizeSubtitleDiagRecord(record);
      if (sanitized.videoId !== videoId) continue;
      if (!latest || sanitized.timestamp > latest.timestamp) latest = sanitized;
    }
    return latest;
  }

  function buildSubtitleDiagHealth({ aggregate = null, recentAggregate = null, records = [] } = {}) {
    const safeAggregate = sanitizeSubtitleDiagAggregate(aggregate || createEmptySubtitleDiagAggregate());
    const safeRecords = (records || []).map(sanitizeSubtitleDiagRecord);
    const computedRecent = recentAggregate ? sanitizeSubtitleDiagAggregate(recentAggregate) : computeSubtitleDiagAggregateFromRecords(safeRecords);
    const issues = [];
    const hasNoData = safeAggregate.total === 0 && safeRecords.length === 0 && computedRecent.total === 0;
    if (safeAggregate.total > 0 && safeRecords.length === 0) issues.push('records_empty_with_nonzero_aggregate');
    if (!hasNoData && safeRecords.length === 0 && computedRecent.total === 0) issues.push('recent_zero_with_empty_records');
    if (computedRecent.total !== safeRecords.length) issues.push('recent_aggregate_record_mismatch');
    return {
      hasIssues: issues.length > 0,
      status: hasNoData ? 'no_data' : issues.length > 0 ? 'issues' : 'ok',
      issues,
      aggregateTotal: safeAggregate.total,
      recentTotal: computedRecent.total,
      recordCount: safeRecords.length,
      updatedAt: Date.now(),
    };
  }

  function canUseChromeLocalStorage() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }

  async function chromeLocalGet(key, fallbackValue) {
    if (!canUseChromeLocalStorage()) return fallbackValue;
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          resolve(fallbackValue);
          return;
        }
        resolve(result && result[key] !== undefined ? result[key] : fallbackValue);
      });
    });
  }

  async function chromeLocalSet(payload) {
    if (!canUseChromeLocalStorage()) return null;
    return new Promise((resolve) => {
      chrome.storage.local.set(payload, () => resolve(null));
    });
  }

  async function getSubtitleDiagSettings() {
    const stored = await chromeLocalGet(DIAG_SETTINGS_KEY, null);
    return {
      sampleLimit: normalizeDiagSampleLimit(stored && stored.sampleLimit),
      devModeEnabled: Boolean(stored && stored.devModeEnabled),
    };
  }

  async function saveSubtitleDiagSettings(settings = {}) {
    const current = await getSubtitleDiagSettings();
    const next = {
      ...current,
      ...(settings || {}),
      sampleLimit: normalizeDiagSampleLimit(settings.sampleLimit ?? current.sampleLimit),
      devModeEnabled: settings.devModeEnabled !== undefined ? Boolean(settings.devModeEnabled) : Boolean(current.devModeEnabled),
    };
    await chromeLocalSet({ [DIAG_SETTINGS_KEY]: next });
    return next;
  }

  async function getSubtitleDiagAggregate() {
    const stored = await chromeLocalGet(DIAG_AGGREGATE_KEY, null);
    if (!stored) return createEmptySubtitleDiagAggregate();
    return sanitizeSubtitleDiagAggregate(stored);
  }

  async function saveSubtitleDiagAggregate(aggregate) {
    const next = sanitizeSubtitleDiagAggregate({
      ...(aggregate || {}),
      updatedAt: Date.now(),
    });
    await chromeLocalSet({ [DIAG_AGGREGATE_KEY]: next });
    return next;
  }

  async function getStoredSubtitleDiagRecords() {
    const stored = await chromeLocalGet(DIAG_RECORDS_KEY, []);
    if (!Array.isArray(stored)) return [];
    return stored.map(sanitizeSubtitleDiagRecord).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }

  async function saveStoredSubtitleDiagRecords(records) {
    const sanitized = (records || []).map(sanitizeSubtitleDiagRecord);
    await chromeLocalSet({ [DIAG_RECORDS_KEY]: sanitized });
    return sanitized;
  }

  async function trimSubtitleDiagRecords(limit) {
    const max = normalizeDiagSampleLimit(limit);
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx = d.transaction(STORE_SUBTITLE_DIAGNOSTICS, 'readwrite');
        const store = tx.objectStore(STORE_SUBTITLE_DIAGNOSTICS);
        const index = store.index('timestamp');
        const req = index.getAll();
        req.onsuccess = () => {
          const all = req.result || [];
          if (all.length <= max) return;
          all.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          const stale = all.slice(max);
          stale.forEach((item) => store.delete(item.id));
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (e) { return null; }
  }

  async function recordSubtitleDiag(recordInput) {
    const settings = await getSubtitleDiagSettings();
    try {
      const currentRecords = await getStoredSubtitleDiagRecords();
      const existingRecord = currentRecords.find((record) => record && record.id === recordInput.id) || null;
      const record = sanitizeSubtitleDiagRecord(mergeSubtitleDiagRecord(existingRecord, recordInput));
      const nextRecords = mergeRecentSubtitleDiagRecords(currentRecords, record, settings.sampleLimit);
      await saveStoredSubtitleDiagRecords(nextRecords);
      try {
        const d = await initDB();
        await new Promise((resolve) => {
          const tx = d.transaction(STORE_SUBTITLE_DIAGNOSTICS, 'readwrite');
          tx.objectStore(STORE_SUBTITLE_DIAGNOSTICS).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        await trimSubtitleDiagRecords(settings.sampleLimit);
      } catch (e) {}
      const aggregate = await getSubtitleDiagAggregate();
      await saveSubtitleDiagAggregate(
        existingRecord
          ? replaceSubtitleDiagAggregateRecord(aggregate, existingRecord, record)
          : updateSubtitleDiagAggregate(aggregate, record)
      );
      return record;
    } catch (e) { return null; }
  }

  async function getSubtitleDiagRecords({ limit = null } = {}) {
    try {
      const settings = await getSubtitleDiagSettings();
      const all = await getStoredSubtitleDiagRecords();
      const max = normalizeDiagSampleLimit(limit || settings.sampleLimit);
      return all.slice(0, max);
    } catch (e) { return []; }
  }

  async function getRecentEligibleSubtitleDiagRecords({ limit = 100, scanLimit = null } = {}) {
    const records = await getSubtitleDiagRecords({ limit: scanLimit });
    return selectRecentEligibleSubtitleDiagRecords(records, limit);
  }

  async function getLatestSubtitleDiagRecord(videoId, { limit = null } = {}) {
    try {
      const records = await getSubtitleDiagRecords({ limit });
      return selectLatestSubtitleDiagRecord(records, videoId);
    } catch (e) {
      return null;
    }
  }

  async function getRecentSubtitleDiagAggregate({ limit = null } = {}) {
    const records = await getSubtitleDiagRecords({ limit });
    return computeSubtitleDiagAggregateFromRecords(records);
  }

  async function getRecentEligibleSubtitleDiagAggregate({ limit = 100, scanLimit = null } = {}) {
    const records = await getRecentEligibleSubtitleDiagRecords({ limit, scanLimit });
    return computeSubtitleDiagAggregateFromRecords(records);
  }

  async function getRecentSubtitleDiagTimingAggregate({ limit = 100, scanLimit = null, minSamples = 5 } = {}) {
    const records = await getSubtitleDiagRecords({ limit: scanLimit });
    return computeSubtitleDiagTimingAggregateFromRecords(records, { limit, minSamples });
  }

  async function clearSubtitleDiagData() {
    try {
      await saveStoredSubtitleDiagRecords([]);
      const d = await initDB();
      await new Promise((resolve) => {
        const tx = d.transaction(STORE_SUBTITLE_DIAGNOSTICS, 'readwrite');
        tx.objectStore(STORE_SUBTITLE_DIAGNOSTICS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      await saveSubtitleDiagAggregate(createEmptySubtitleDiagAggregate());
      return true;
    } catch (e) { return false; }
  }

  // ─── Meta 表操作 ─────────────────────────────────────────────────

  async function getMeta(key) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx  = d.transaction(STORE_META, 'readonly');
        const req = tx.objectStore(STORE_META).get(key);
        req.onsuccess = () => resolve(req.result ? req.result.value : null);
        req.onerror   = () => resolve(null);
      });
    } catch (e) { return null; }
  }

  async function setMeta(key, value) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx = d.transaction(STORE_META, 'readwrite');
        tx.objectStore(STORE_META).put({ id: key, value });
        tx.oncomplete = () => resolve();
        tx.onerror    = () => resolve();
      });
    } catch (e) { return null; }
  }

  async function getTotalSize() {
    const v = await getMeta('total_size');
    return v || 0;
  }

  async function updateTotalSize(delta) {
    const cur = await getTotalSize();
    await setMeta('total_size', Math.max(0, cur + delta));
  }

  async function getConfig() {
    const [maxSize, maxDays, enabled, modelPriority] = await Promise.all([
      getMeta('max_size'),
      getMeta('max_days'),
      getMeta('cache_enabled'),
      getMeta('model_priority'),
    ]);
    return {
      maxSize:       maxSize       ?? DEFAULT_MAX_SIZE,
      maxDays:       maxDays       ?? DEFAULT_MAX_DAYS,
      enabled:       enabled       ?? false,
      modelPriority: modelPriority ?? [],
    };
  }

  async function saveConfig(cfg) {
    const tasks = [];
    if (cfg.maxSize       !== undefined) tasks.push(setMeta('max_size',       cfg.maxSize));
    if (cfg.maxDays       !== undefined) tasks.push(setMeta('max_days',       cfg.maxDays));
    if (cfg.enabled       !== undefined) tasks.push(setMeta('cache_enabled',  cfg.enabled));
    if (cfg.modelPriority !== undefined) tasks.push(setMeta('model_priority', cfg.modelPriority));
    await Promise.all(tasks);
  }

  // ─── LRU 淘汰 ───────────────────────────────────────────────────

  async function removeExpired() {
    try {
      const d      = await initDB();
      const config = await getConfig();
      const cutoff = Date.now() - config.maxDays * 864e5;

      return new Promise((resolve) => {
        const tx    = d.transaction(STORE_SUMMARIES, 'readwrite');
        const store = tx.objectStore(STORE_SUMMARIES);
        const idx   = store.index('created_at');
        const range = IDBKeyRange.upperBound(cutoff);
        const req   = idx.openCursor(range);
        let freed = 0;

        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) { freed += cursor.value.size || 0; cursor.delete(); cursor.continue(); }
        };
        tx.oncomplete = async () => { if (freed) await updateTotalSize(-freed); resolve(freed); };
        tx.onerror    = () => resolve(0);
      });
    } catch (e) { return 0; }
  }

  async function evict(neededBytes) {
    try {
      const config      = await getConfig();
      const currentSize = await getTotalSize();
      if (currentSize + neededBytes <= config.maxSize) return;

      const d = await initDB();
      return new Promise((resolve) => {
        const tx    = d.transaction(STORE_SUMMARIES, 'readwrite');
        const store = tx.objectStore(STORE_SUMMARIES);
        const idx   = store.index('last_access');
        const req   = idx.openCursor(null, 'next'); // oldest first
        const toFree = (currentSize + neededBytes) - config.maxSize;
        let freed = 0;

        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor && freed < toFree) {
            freed += cursor.value.size || 0;
            cursor.delete();
            cursor.continue();
          }
        };
        tx.oncomplete = async () => { if (freed) await updateTotalSize(-freed); resolve(); };
        tx.onerror    = () => resolve();
      });
    } catch (e) { return; }
  }

  // ─── 核心 CRUD ───────────────────────────────────────────────────

  async function getCache(url, provider, summaryType) {
    try {
      const d   = await initDB();
      const key = generateKey(url, provider, summaryType);
      return new Promise((resolve) => {
        const tx    = d.transaction(STORE_SUMMARIES, 'readwrite');
        const store = tx.objectStore(STORE_SUMMARIES);
        const req   = store.get(key);
        req.onsuccess = () => {
          const entry = req.result;
          if (entry) { entry.last_access = Date.now(); store.put(entry); }
          resolve(entry || null);
        };
        req.onerror = () => resolve(null);
      });
    } catch (e) { return null; }
  }

  // 内部只读查询，不更新 last_access（供 setCache / importEntries 使用）
  async function getCacheByKey(key) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx  = d.transaction(STORE_SUMMARIES, 'readonly');
        const req = tx.objectStore(STORE_SUMMARIES).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror   = () => resolve(null);
      });
    } catch (e) { return null; }
  }

  async function getCacheAnyModel(url, excludeProvider, summaryType, promptHash, targetLanguage) {
    try {
      const config = await getConfig();
      const d      = await initDB();
      const vid    = extractYouTubeId(url);
      const clean  = url.split('#')[0].split('?')[0];
      const normalizedSummaryType = summaryType || 'youtube_summary';

      return new Promise((resolve) => {
        const tx  = d.transaction(STORE_SUMMARIES, 'readonly');
        const req = tx.objectStore(STORE_SUMMARIES).getAll();

        req.onsuccess = () => {
          let candidates = req.result.filter(e => {
            if (e.provider === excludeProvider) return false;
            if ((e.summary_type || 'youtube_summary') !== normalizedSummaryType) return false;
            if (!isLanguageCompatibleCacheEntry(e, normalizedSummaryType, targetLanguage)) return false;
            if (promptHash && e.prompt_hash && e.prompt_hash !== promptHash) return false;
            return vid ? e.key.startsWith(vid + '_') : e.key.startsWith(clean + '_');
          });

          if (!candidates.length) { resolve(null); return; }

          const priority = config.modelPriority || [];
          candidates.sort((a, b) => {
            const ai = priority.indexOf(a.provider);
            const bi = priority.indexOf(b.provider);
            return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
          });
          resolve(candidates[0]);
        };
        req.onerror = () => resolve(null);
      });
    } catch (e) { return null; }
  }

  async function setCache({
    url,
    provider,
    summary,
    title,
    promptHash,
    estimatedCost,
    estimatedTokens,
    videoId,
    channelName,
    language,
    summaryType,
    model,
    promptProfile,
    transcriptLength,
  }) {
    try {
      const config = await getConfig();
      if (!config.enabled) return null;

      await removeExpired();

      const key      = generateKey(url, provider, summaryType);
      const existing = await getCacheByKey(generateKey(url, provider, summaryType));
      const now      = Date.now();

      const entry = {
        key,
        title:          title      || '',
        url,
        platform:       detectPlatform(url),
        summary:        summary    || '',
        provider,
        video_id:         videoId         || extractYouTubeId(url) || '',
        channel_name:     channelName     || '',
        language:         language        || '',
        summary_type:     summaryType     || 'youtube_summary',
        model:            model           || '',
        prompt_profile:   promptProfile   || '',
        summary_length:   (summary || '').length,
        transcript_length: Number(transcriptLength) || 0,
        prompt_hash:    promptHash || '',
        created_at:       existing ? existing.created_at : now,
        last_access:      now,
        size:             0,
        schema_version:   2,
        estimated_cost:   estimatedCost   || 0,
        estimated_tokens: estimatedTokens || 0,
      };
      entry.size = estimateEntrySize(entry);

      const sizeDelta = entry.size - (existing ? existing.size || 0 : 0);
      await evict(sizeDelta > 0 ? sizeDelta : 0);

      const d = await initDB();
      return new Promise((resolve) => {
        const tx = d.transaction(STORE_SUMMARIES, 'readwrite');
        tx.objectStore(STORE_SUMMARIES).put(entry);
        tx.oncomplete = async () => { await updateTotalSize(sizeDelta); resolve(entry); };
        tx.onerror    = () => resolve(null);
      });
    } catch (e) { return null; }
  }

  async function deleteCache(key) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx    = d.transaction(STORE_SUMMARIES, 'readwrite');
        const store = tx.objectStore(STORE_SUMMARIES);
        const get   = store.get(key);
        get.onsuccess = () => {
          const entry = get.result;
          if (!entry) { resolve(); return; }
          store.delete(key);
          tx.oncomplete = async () => { await updateTotalSize(-(entry.size || 0)); resolve(); };
        };
        tx.onerror = () => resolve();
      });
    } catch (e) { return; }
  }

  async function clearByPlatform(platform) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx    = d.transaction(STORE_SUMMARIES, 'readwrite');
        const store = tx.objectStore(STORE_SUMMARIES);
        const idx   = store.index('platform');
        const req   = idx.openCursor(IDBKeyRange.only(platform));
        let freed = 0;

        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) { freed += cursor.value.size || 0; cursor.delete(); cursor.continue(); }
        };
        tx.oncomplete = async () => { await updateTotalSize(-freed); resolve(freed); };
        tx.onerror    = () => resolve(0);
      });
    } catch (e) { return 0; }
  }

  async function clearAll() {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const tx = d.transaction(STORE_SUMMARIES, 'readwrite');
        tx.objectStore(STORE_SUMMARIES).clear();
        tx.oncomplete = async () => { await setMeta('total_size', 0); resolve(); };
        tx.onerror    = () => resolve();
      });
    } catch (e) { return; }
  }

  // ─── 统计 ────────────────────────────────────────────────────────

  async function getStats() {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const req = d.transaction(STORE_SUMMARIES, 'readonly')
                     .objectStore(STORE_SUMMARIES).getAll();
        req.onsuccess = async () => {
          const all = req.result;
          const totalSize = await getTotalSize();
          const byPlatform = {};
          all.forEach(e => {
            const p = e.platform || 'other';
            if (!byPlatform[p]) byPlatform[p] = { count: 0, size: 0 };
            byPlatform[p].count++;
            byPlatform[p].size += e.size || 0;
          });
          resolve({ totalSize, totalCount: all.length, byPlatform, updatedAt: Date.now() });
        };
        req.onerror = () => resolve({ totalSize: 0, totalCount: 0, byPlatform: {}, updatedAt: Date.now() });
      });
    } catch (e) { return { totalSize: 0, totalCount: 0, byPlatform: {}, updatedAt: Date.now() }; }
  }

  // ─── 分页查询 ────────────────────────────────────────────────────

  async function getAllEntries({ page = 1, pageSize = 50, sortBy = 'created_at', sortDir = 'desc', platform = null, searchTitle = '', searchContent = '' } = {}) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const req = d.transaction(STORE_SUMMARIES, 'readonly')
                     .objectStore(STORE_SUMMARIES).getAll();
        req.onsuccess = () => {
          let all = req.result;
          if (platform)     all = all.filter(e => e.platform === platform);
          if (searchTitle)  all = all.filter(e => (e.title   || '').toLowerCase().includes(searchTitle.toLowerCase()));
          if (searchContent) all = all.filter(e => (e.summary || '').toLowerCase().includes(searchContent.toLowerCase()));

          all.sort((a, b) => {
            const av = a[sortBy] || 0, bv = b[sortBy] || 0;
            return sortDir === 'desc' ? bv - av : av - bv;
          });

          const total = all.length;
          const items = all.slice((page - 1) * pageSize, page * pageSize);
          resolve({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 });
        };
        req.onerror = () => resolve({ items: [], total: 0, page: 1, pageSize, totalPages: 1 });
      });
    } catch (e) { return { items: [], total: 0, page: 1, pageSize: 50, totalPages: 1 }; }
  }

  // ─── 导出 / 导入 ─────────────────────────────────────────────────

  async function exportEntries({ days = null, keys = null } = {}) {
    try {
      const d = await initDB();
      return new Promise((resolve) => {
        const req = d.transaction(STORE_SUMMARIES, 'readonly')
                     .objectStore(STORE_SUMMARIES).getAll();
        req.onsuccess = () => {
          let all = req.result;
          if (days) {
            const cutoff = Date.now() - days * 864e5;
            all = all.filter(e => e.created_at >= cutoff);
          }
          if (keys && keys.length) all = all.filter(e => keys.includes(e.key));
          resolve(all);
        };
        req.onerror = () => resolve([]);
      });
    } catch (e) { return []; }
  }

  async function importEntries(entries, onProgress) {
    let imported = 0, failed = 0;
    for (const entry of entries) {
      try {
        if (!entry.key || !entry.summary) { failed++; continue; }
        const existing = await getCacheByKey(entry.key);
        const sizeDelta = (entry.size || estimateEntrySize(entry)) - (existing ? existing.size || 0 : 0);
        const d = await initDB();
        await new Promise((resolve) => {
          const tx = d.transaction(STORE_SUMMARIES, 'readwrite');
          tx.objectStore(STORE_SUMMARIES).put({
            ...entry,
            schema_version: entry.schema_version || 2,
            size: entry.size || estimateEntrySize(entry),
          });
          tx.oncomplete = async () => { await updateTotalSize(sizeDelta); resolve(); };
          tx.onerror    = () => resolve();
        });
        imported++;
        if (onProgress) onProgress(imported, entries.length);
      } catch (e) { failed++; }
    }
    return { imported, failed };
  }

  // ─── 按优先级查缓存 ──────────────────────────────────────────────

  // 按 options 里"模型优先级"列表顺序查找，找到即返回；列表为空则返回任意匹配
  async function getCacheByPriority(url, promptHash, summaryType, targetLanguage) {
    try {
      const config = await getConfig();
      const priority = config.modelPriority || [];
      const normalizedSummaryType = summaryType || 'youtube_summary';
      for (const provider of priority) {
        const hit = await getCache(url, provider, normalizedSummaryType);
        if (hit && hit.summary && isLanguageCompatibleCacheEntry(hit, normalizedSummaryType, targetLanguage) && (!promptHash || !hit.prompt_hash || hit.prompt_hash === promptHash)) return hit;
      }
      // 优先级列表未命中，回退到任意模型（按优先级排序）
      return await getCacheAnyModel(url, null, normalizedSummaryType, promptHash, targetLanguage);
    } catch (e) { return null; }
  }

  // ─── UI 状态标志 ─────────────────────────────────────────────────

  async function isCacheEnabled()             { const cfg = await getConfig(); return cfg.enabled; }
  async function isCacheGuideShown()          { return !!(await getMeta('cache_guide_shown')); }
  async function markCacheGuideShown()        { await setMeta('cache_guide_shown', true); }
  async function isTrafficPopupShown(type)    { return !!(await getMeta(`traffic_popup_${type}`)); }
  async function markTrafficPopupShown(type)  { await setMeta(`traffic_popup_${type}`, true); }

  // ─── 导出 ────────────────────────────────────────────────────────

  const GlarityCache = {
    initDB,
    generateKey,
    isLiveStreamUrl,
    isYouTubeLivePage,
    detectPlatform,
    extractYouTubeId,
    hashPrompt,
    byteSize,
    estimateEntrySize,
    getConfig,
    saveConfig,
    getTotalSize,
    getCache,
    getCacheAnyModel,
    setCache,
    deleteCache,
    clearByPlatform,
    clearAll,
    getStats,
    getAllEntries,
    exportEntries,
    importEntries,
    getCacheByPriority,
    isCacheEnabled,
    isCacheGuideShown,
    markCacheGuideShown,
    isTrafficPopupShown,
    markTrafficPopupShown,
    getSubtitleDiagSettings,
    saveSubtitleDiagSettings,
    getSubtitleDiagAggregate,
    saveSubtitleDiagAggregate,
    recordSubtitleDiag,
    getSubtitleDiagRecords,
    getRecentEligibleSubtitleDiagRecords,
    getLatestSubtitleDiagRecord,
    getRecentSubtitleDiagAggregate,
    getRecentEligibleSubtitleDiagAggregate,
    getRecentSubtitleDiagTimingAggregate,
    getSubtitleDiagHealth: async function () {
      const [aggregate, records] = await Promise.all([
        getSubtitleDiagAggregate(),
        getSubtitleDiagRecords(),
      ]);
      return buildSubtitleDiagHealth({
        aggregate,
        recentAggregate: computeSubtitleDiagAggregateFromRecords(records),
        records,
      });
    },
    clearSubtitleDiagData,
  };

  GlarityCache.__test__ = {
    normalizeDiagSampleLimit,
    createEmptySubtitleDiagAggregate,
    mergeSubtitleDiagRecord,
    replaceSubtitleDiagAggregateRecord,
    sanitizeSubtitleDiagRecord,
    sanitizeSubtitleDiagAggregate,
    updateSubtitleDiagAggregate,
    computeSubtitleDiagAggregateFromRecords,
    computeSubtitleDiagTimingAggregateFromRecords,
    mergeRecentSubtitleDiagRecords,
    selectRecentEligibleSubtitleDiagRecords,
    buildSubtitleDiagHealth,
    selectLatestSubtitleDiagRecord,
    sanitizeSubtitleDiagTiming,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GlarityCache;
  } else {
    global.GlarityCache = GlarityCache;
  }

})(typeof self !== 'undefined' ? self : this);
