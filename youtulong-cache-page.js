(function () {
  'use strict';

  let _tlState   = undefined; // undefined=未收到任何状态；null=无缓存；{...}=有缓存
  let _tlBtn     = null;
  let _bubble    = null;
  let _sectionOb = null;
  let _toolbarOb = null;
  const REGEN_HOLD_MS = 120000;
  let _pageSessionVideoId = '';
  let _pageSessionStartedAt = Date.now();

  // 按钮样式注入 shadow root；气泡样式注入 document.head
  const BTN_STYLE = `
#gc-tl-btn{display:none;align-items:center;justify-content:center;width:28px;height:28px;border:none;background:transparent;cursor:pointer;border-radius:50%;font-size:15px;line-height:1;padding:0;opacity:.85;transition:opacity .2s;}
#gc-tl-btn.gc-visible{display:inline-flex;}
#gc-tl-btn:hover{opacity:1;}
`;
  const BUBBLE_STYLE = `
.gc-bubble{position:fixed;z-index:2147483647;background:#fff;border:1px solid #e8e8e8;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.15);padding:14px 16px;min-width:220px;max-width:300px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:13px;color:#333;}
.gc-bubble-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;}
.gc-bubble-label{color:#888;font-size:12px;}
.gc-bubble-value{font-weight:500;}
.gc-bubble-regen{margin-top:10px;width:100%;padding:5px 0;border-radius:6px;border:1px solid #1890ff;background:#1890ff;color:#fff;cursor:pointer;font-size:13px;}
.gc-bubble-regen:hover{background:#40a9ff;}
.gc-bubble-x{position:absolute;top:8px;right:10px;cursor:pointer;font-size:16px;color:#aaa;border:none;background:none;padding:0;line-height:1;}
.gc-bubble-x:hover{color:#333;}
`;

  // ─── 价格表（元 / 1M tokens；USD 模型运行时乘汇率）────────────────
  const COST_TABLE = {
    'deepseek-v4-flash':     { i: 1.00,  o: 2.00  },
    'deepseek-v4-flash_thinking': { i: 1.00,  o: 2.00  },
    'deepseek-chat':         { i: 1.00,  o: 2.00  },
    'qwen-flash':            { i: 0.15,  o: 0.60  },
    'qwen3.5-flash':         { i: 0.70,  o: 2.00  },
    'qwen-turbo':            { i: 0.30,  o: 0.60  },
    'moonshot-v1-8k':        { i: 2.00,  o: 10.00 },
    'kimi-k2-0905-preview':  { i: 4.00,  o: 16.00 },
    'MiniMax-M2.5':          { i: 0.80,  o: 2.00  },
    'MiniMax-M2.7':          { i: 2.00,  o: 7.00  },
    'gpt-4.1-nano':          { usd: true, i: 0.10, o: 0.40 },
    'gpt-4.1-mini':          { usd: true, i: 0.40, o: 1.60 },
    'gemini-2.5-flash-lite': { usd: true, i: 0.10, o: 0.40 },
    'gemini-2.5-flash':      { usd: true, i: 0.30, o: 2.50 },
  };

  // gemini 在 storage 里的配置 key 是 'google'，其余 provider 同名
  const PROVIDER_CFG_KEY = { gemini: 'google' };

  function getTranscriptText() {
    try {
      const raw = localStorage.getItem('__subtitleContent__');
      if (!raw) return '';
      const data = JSON.parse(raw);
      if (!data || !data.events || !data.events.length) return '';
      return data.events.map(e => e.text || '').join(' ');
    } catch (_) { return ''; }
  }

  function getProviderModel(provider, cfgObj) {
    try {
      const cfgKey = PROVIDER_CFG_KEY[provider] || provider;
      return (cfgObj && cfgObj[cfgKey] && cfgObj[cfgKey].model) || '';
    } catch (_) { return ''; }
  }

  function getPromptProfile(storage) {
    return (
      storage.youtubePromptActiveSlot ||
      (storage.userConfig && storage.userConfig.youtubePromptActiveSlot) ||
      'custom1'
    );
  }

  function getPromptText(storage, promptProfile) {
    try {
      const profiles =
        storage.youtubePromptProfiles ||
        (storage.userConfig && storage.userConfig.youtubePromptProfiles);
      if (!profiles || !promptProfile || !profiles[promptProfile]) return '';
      return profiles[promptProfile].prompt || '';
    } catch (_) { return ''; }
  }

  let _cachePageRuntime = null;
  let _cachePageRuntimePromise = null;

  function getSourceCachePageRuntimeSync() {
    return _cachePageRuntime;
  }

  function loadSourceCachePageRuntime() {
    if (_cachePageRuntime) return Promise.resolve(_cachePageRuntime);
    if (_cachePageRuntimePromise) return _cachePageRuntimePromise;
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) {
      return Promise.resolve(null);
    }

    _cachePageRuntimePromise = import(chrome.runtime.getURL('src/cache/runtime.js'))
      .then((mod) => {
        _cachePageRuntime = mod || null;
        return _cachePageRuntime;
      })
      .catch(() => {
        _cachePageRuntime = null;
        return null;
      })
      .finally(() => {
        _cachePageRuntimePromise = null;
      });

    return _cachePageRuntimePromise;
  }

  function resolveLegacyPromptContext(storage) {
    const promptProfile = getPromptProfile(storage);
    const promptText = getPromptText(storage, promptProfile);
    return {
      promptProfile,
      promptText,
      promptHashSource: promptText || promptProfile || '',
      source: promptText ? 'legacy-profile' : 'legacy-empty',
    };
  }

  loadSourceCachePageRuntime();

  function getOutputLanguage(storage) {
    return (
      (storage.userConfig && storage.userConfig.language) ||
      (storage.configs && storage.configs.language) ||
      document.documentElement.lang ||
      navigator.language ||
      ''
    );
  }

  function getChannelName(root) {
    const scopes = [root, document].filter(Boolean);
    const selectors = [
      '#owner ytd-channel-name a',
      '#owner #channel-name a',
      'ytd-watch-metadata ytd-channel-name a',
      'ytd-video-owner-renderer ytd-channel-name a',
      '#channel-name a',
      'a[href^="/@"]'
    ];
    for (const scope of scopes) {
      for (const sel of selectors) {
        const el = scope.querySelector(sel);
        const text = el && (el.innerText || el.textContent || '').trim();
        if (text) return text;
      }
    }
    return '';
  }

  function calcCost(provider, cfgObj, modelPrices, usdRate, inputTokens, outputTokens) {
    try {
      const cfgKey = PROVIDER_CFG_KEY[provider] || provider;
      const model  = cfgObj && cfgObj[cfgKey] && cfgObj[cfgKey].model;
      if (!model) return 0;
      let inputPrice, outputPrice;
      if (modelPrices[model] && modelPrices[model].input !== undefined) {
        inputPrice  = modelPrices[model].input;
        outputPrice = modelPrices[model].output;
      } else {
        const def = COST_TABLE[model];
        if (!def) return 0;
        const rate  = (usdRate && usdRate > 0) ? usdRate : 7.3;
        inputPrice  = def.usd ? def.i * rate : def.i;
        outputPrice = def.usd ? def.o * rate : def.o;
      }
      const cost = (inputTokens / 1_000_000) * inputPrice + (outputTokens / 1_000_000) * outputPrice;
      return Math.round(cost * 100000) / 100000;
    } catch (_) { return 0; }
  }

  async function updateMonthlyCost(provider, cost) {
    if (!cost || cost <= 0) return;
    try {
      const key     = new Date().toISOString().slice(0, 7); // 'YYYY-MM'
      const storage = await new Promise(r => chrome.storage.local.get('monthlyCostData', r));
      const data    = storage.monthlyCostData || {};
      if (!data[key]) data[key] = { totalCost: 0, totalCount: 0, byProvider: {} };
      if (!data[key].byProvider[provider]) data[key].byProvider[provider] = { count: 0, cost: 0 };
      data[key].totalCost                    = Math.round((data[key].totalCost + cost) * 100000) / 100000;
      data[key].totalCount                  += 1;
      data[key].byProvider[provider].count  += 1;
      data[key].byProvider[provider].cost    = Math.round((data[key].byProvider[provider].cost + cost) * 100000) / 100000;
      // 只保留最近 3 个月
      const keys = Object.keys(data).sort();
      if (keys.length > 3) keys.slice(0, keys.length - 3).forEach(k => delete data[k]);
      chrome.storage.local.set({ monthlyCostData: data });
    } catch (_) {}
  }

  function getShadowRoot() {
    const host = document.querySelector('section.glarity--summary');
    return host ? host.shadowRoot : null;
  }

  function getCurrentSummaryText() {
    try {
      const sr = getShadowRoot();
      if (!sr) return '';
      if (sr.querySelector('[data-glarity-no-transcript], #gc-no-transcript-actions')) return '';
      const summarySelectors = [
        '.glarity--chat .markdown-body',
        '.glarity--chat p',
        '[class*="glarity--chat__content"]',
        '[class*="glarity"] .markdown-body',
      ];
      for (const selector of summarySelectors) {
        const nodes = sr.querySelectorAll(selector);
        for (const node of nodes) {
          const text = String((node && (node.innerText || node.textContent)) || '')
            .replace(/"""/g, '')
            .replace(/\s+/g, ' ')
            .trim();
          if (text) return text;
        }
      }
      return '';
    } catch (_) {
      return '';
    }
  }

  function getCurrentVideoId(cache, url = window.location.href) {
    try {
      if (cache && typeof cache.extractYouTubeId === 'function') {
        const fromCache = cache.extractYouTubeId(url);
        if (fromCache) return fromCache;
      }
      return new URL(url).searchParams.get('v') || '';
    } catch (_) {
      return '';
    }
  }

  function resetPageSessionForVideo(videoId = '') {
    _pageSessionVideoId = String(videoId || '');
    _pageSessionStartedAt = Date.now();
    try {
      window.__glarity_page_session_video_id = _pageSessionVideoId;
      window.__glarity_page_session_started_at = _pageSessionStartedAt;
      if (!_pageSessionVideoId || window.__glarity_summary_request_video_id !== _pageSessionVideoId) {
        window.__glarity_summary_request_video_id = '';
        window.__glarity_summary_stream_text_seen = false;
      }
    } catch (_) {}
    return _pageSessionStartedAt;
  }

  function getPageSessionStartedAt(videoId = '') {
    const normalizedVideoId = String(videoId || '');
    const currentVideoId = getCurrentVideoId(window.GlarityCache, window.location.href);
    const shouldReset = (
      normalizedVideoId !== _pageSessionVideoId &&
      (
        !_pageSessionVideoId ||
        !normalizedVideoId ||
        normalizedVideoId === currentVideoId
      )
    );
    if (shouldReset) {
      resetPageSessionForVideo(normalizedVideoId);
    } else if (!(Number(_pageSessionStartedAt) > 0)) {
      _pageSessionStartedAt = Date.now();
    }
    return _pageSessionStartedAt;
  }

  function getSubtitleDiagKey(videoId) {
    return `__glaritySubtitleDiag__:${videoId || ''}`;
  }

  function readSubtitleDiag(videoId) {
    if (!videoId) return null;
    try {
      return JSON.parse(localStorage.getItem(getSubtitleDiagKey(videoId)) || 'null');
    } catch (_) {
      return null;
    }
  }

  function createSubtitleDiagSeed(videoId, current = null) {
    const now = Date.now();
    const timing = current && current.timing && typeof current.timing === 'object'
      ? current.timing
      : null;
    const createdAt = Number(current && current.createdAt) || now;
    const pageSessionStartedAt = getPageSessionStartedAt(videoId);
    return {
      videoId,
      createdAt,
      timestamp: Number(current && current.timestamp) || createdAt,
      recordId: (current && current.recordId) || `${createdAt}_${Math.random().toString(36).slice(2, 10)}`,
      timingVersion: timing ? Math.max(1, Number(current && current.timingVersion) || 1) : 1,
      timing: timing || {
        sessionStartedAt: pageSessionStartedAt,
      },
      timingExcludedReason: (current && current.timingExcludedReason) || '',
    };
  }

  function patchSubtitleDiag(videoId, patch = {}) {
    if (!videoId) return null;
    const current = readSubtitleDiag(videoId);
    const pageSessionStartedAt = getPageSessionStartedAt(videoId);
    const next = {
      ...createSubtitleDiagSeed(videoId, current),
      ...(current || {}),
      ...(patch || {}),
      timing: {
        ...(((current && current.timing) && typeof current.timing === 'object') ? current.timing : { sessionStartedAt: pageSessionStartedAt }),
        ...((patch && patch.timing && typeof patch.timing === 'object') ? patch.timing : {}),
      },
      updatedAt: Date.now(),
    };
    localStorage.setItem(getSubtitleDiagKey(videoId), JSON.stringify(next));
    return next;
  }

  function resolveSummaryDiagPatch(diag, patch = {}) {
    if (
      patch.summaryStatus === 'pending' &&
      diag &&
      diag.summaryStatus === 'success' &&
      diag.summarySuccess === true
    ) {
      return {
        ...patch,
        summarySuccess: true,
        summaryStatus: 'success',
        summarySource: patch.summarySource || diag.summarySource || 'cache',
      };
    }
    return patch;
  }

  async function syncSubtitleDiagTiming(videoId, patch = {}) {
    if (!videoId) return null;
    const cache = window.GlarityCache;
    const resolvedPatch = resolveSummaryDiagPatch(readSubtitleDiag(videoId) || {}, patch);
    const diag = patchSubtitleDiag(videoId, resolvedPatch);
    if (!diag || !cache || typeof cache.recordSubtitleDiag !== 'function') return diag;
    const recordId = diag.recordId || '';
    if (!recordId) return diag;
    try {
      await cache.recordSubtitleDiag({
        id: recordId,
        videoId,
        url: window.location.href,
        timestamp: Date.now(),
        summarySuccess: resolvedPatch.summarySuccess !== undefined ? !!resolvedPatch.summarySuccess : !!diag.summarySuccess,
        summaryStatus: resolvedPatch.summaryStatus || diag.summaryStatus || 'pending',
        summarySource: resolvedPatch.summarySource || diag.summarySource || 'subtitle_pipeline',
        summaryLoadKind: resolvedPatch.summaryLoadKind || diag.summaryLoadKind || '',
        subtitleState: diag.subtitleState || '',
        subtitleStatus: diag.subtitleStatus || '',
        subtitleSuccess: diag.subtitleSuccess,
        tracksConfirmed: diag.tracksConfirmed,
        noSubtitle: diag.noSubtitle,
        isLive: diag.isLive === true || diag.skipReason === 'live',
        skipReason: diag.skipReason || (diag.isLive ? 'live' : ''),
        winningPath: diag.winningPath || '',
        finalDecision: diag.finalDecision || '',
        finalSource: diag.finalSource || '',
        resolutionType: diag.resolutionType || '',
        pathA: diag.pathA || 'unknown',
        pathB: diag.pathB || 'unknown',
        pathC: diag.pathC || 'unknown',
        qo0: diag.qo0 || 'unknown',
        gsc: diag.gsc || 'unknown',
        pathAAttemptState: diag.pathAAttemptState || 'not_invoked',
        pathBAttemptState: diag.pathBAttemptState || 'not_invoked',
        pathCAttemptState: diag.pathCAttemptState || 'not_invoked',
        qo0AttemptState: diag.qo0AttemptState || 'not_invoked',
        gscAttemptState: diag.gscAttemptState || 'not_invoked',
        timingVersion: Number(diag.timingVersion) || 1,
        timing: diag.timing || null,
        timingExcludedReason: diag.timingExcludedReason || '',
      });
    } catch (_) {}
    return diag;
  }

  function hasNoSubtitleDiag(diag) {
    return Boolean(
      diag &&
      (
        diag.noSubtitle ||
        diag.isLive === true ||
        diag.skipReason === 'live' ||
        diag.finalDecision === 'no-subtitle' ||
        diag.subtitleStatus === 'no_subtitle' ||
        diag.summaryStatus === 'skipped_no_subtitle'
      )
    );
  }

  function hasPreviousSessionSummary(diag, timing = {}) {
    if (!diag || diag.summarySuccess !== true || diag.summaryStatus !== 'success') return false;
    if (diag.summaryLoadKind === 'cache' || diag.summarySource === 'cache') return true;

    const pageSessionStartedAt = getPageSessionStartedAt(diag.videoId || '');
    const summaryRequestStartedAt = Number(timing.summaryRequestStartedAt) || 0;
    const summaryFirstVisibleAt = Number(timing.summaryFirstVisibleAt) || 0;
    const summaryCompletedAt = Number(timing.summaryCompletedAt) || 0;

    return Boolean(
      (summaryRequestStartedAt > 0 && summaryRequestStartedAt < pageSessionStartedAt) ||
      (summaryFirstVisibleAt > 0 && summaryFirstVisibleAt < pageSessionStartedAt) ||
      (summaryCompletedAt > 0 && summaryCompletedAt < pageSessionStartedAt) ||
      (summaryRequestStartedAt > 0 && summaryFirstVisibleAt > 0 && summaryFirstVisibleAt < summaryRequestStartedAt) ||
      (summaryRequestStartedAt > 0 && summaryCompletedAt > 0 && summaryCompletedAt < summaryRequestStartedAt) ||
      (summaryFirstVisibleAt > 0 && summaryCompletedAt > 0 && summaryCompletedAt < summaryFirstVisibleAt)
    );
  }

  function hasCurrentRequestStreamTextSeen(videoId) {
    if (!videoId) return false;
    try {
      return Boolean(
        window.__glarity_summary_request_video_id &&
        window.__glarity_summary_request_video_id === videoId &&
        window.__glarity_summary_stream_text_seen
      );
    } catch (_) {
      return false;
    }
  }

  async function syncVisibleSummarySuccess() {
    const cache = window.GlarityCache;
    if (!cache) return null;
    const videoId = getCurrentVideoId(cache, window.location.href);
    if (!videoId || isStaleSummarySession(videoId)) return null;

    const diag = readSubtitleDiag(videoId) || {};
    if (hasNoSubtitleDiag(diag)) return diag;

    const summaryText = normalizeSummaryText(getCurrentSummaryText());
    if (!summaryText) return null;

    const timing = diag.timing && typeof diag.timing === 'object' ? diag.timing : {};
    const pageSessionStartedAt = getPageSessionStartedAt(videoId);
    const hasRequestStarted = Number(timing.summaryRequestStartedAt) >= pageSessionStartedAt;
    const hasCurrentRequestStreamText = hasCurrentRequestStreamTextSeen(videoId);
    const shouldTreatVisibleSummaryAsCache = !hasRequestStarted || !hasCurrentRequestStreamText || hasPreviousSessionSummary(diag, timing);
    const hasCacheSummaryTag = diag.summaryLoadKind === 'cache' || diag.summarySource === 'cache';
    const hasCurrentSessionSuccess = (
      diag.summarySuccess === true &&
      diag.summaryStatus === 'success' &&
      Number(timing.summaryFirstVisibleAt) >= pageSessionStartedAt
    );
    if (hasCurrentSessionSuccess && (!shouldTreatVisibleSummaryAsCache || hasCacheSummaryTag)) return diag;

    const patch = {
      summarySuccess: true,
      summaryStatus: 'success',
      summarySource: shouldTreatVisibleSummaryAsCache ? 'cache' : 'subtitle_pipeline',
      timing: {
        sessionStartedAt: pageSessionStartedAt,
      },
    };
    if (shouldTreatVisibleSummaryAsCache) {
      patch.summaryLoadKind = 'cache';
    }
    if (!(Number(timing.summaryFirstVisibleAt) >= pageSessionStartedAt)) {
      patch.timing = {
        ...patch.timing,
        summaryFirstVisibleAt: Date.now(),
      };
    }
    return syncSubtitleDiagTiming(videoId, patch);
  }

  function isStaleSummarySession(videoId) {
    if (!videoId) return false;
    const currentVideoId = getCurrentVideoId(window.GlarityCache, window.location.href);
    return !!(currentVideoId && currentVideoId !== videoId);
  }

  function normalizeSummaryText(text) {
    return String(text || '')
      .replace(/"""/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function markRegenActive() {
    try {
      const until = Date.now() + REGEN_HOLD_MS;
      const alreadyActive = isRegenActive();
      if (!alreadyActive || !window.__glarity_regen_session_id) {
        window.__glarity_regen_session_id = `regen_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      }
      if (!alreadyActive || !window.__glarity_regen_prev_text) {
        window.__glarity_regen_prev_text = getCurrentSummaryText();
      }
      if (!alreadyActive) {
        window.__glarity_regen_stream_started = false;
      }
      window._glarity_regen = true;
      window.__glarity_regen_until = until;
      if (window.__glarity_regen_timer) clearTimeout(window.__glarity_regen_timer);
      window.__glarity_regen_timer = setTimeout(() => {
        window._glarity_regen = false;
        window.__glarity_regen_session_id = '';
        window.__glarity_regen_until = 0;
        window.__glarity_regen_prev_text = '';
        window.__glarity_regen_stream_started = false;
        window.__glarity_regen_timer = null;
      }, REGEN_HOLD_MS);
    } catch (_) {}
  }

  function clearRegenActive() {
    try {
      window._glarity_regen = false;
      window.__glarity_regen_session_id = '';
      window.__glarity_regen_until = 0;
      window.__glarity_regen_prev_text = '';
      window.__glarity_regen_stream_started = false;
      if (window.__glarity_regen_timer) {
        clearTimeout(window.__glarity_regen_timer);
        window.__glarity_regen_timer = null;
      }
    } catch (_) {}
  }

  function isRegenActive() {
    try {
      return !!(
        window._glarity_regen ||
        (window.__glarity_regen_until && Date.now() < window.__glarity_regen_until)
      );
    } catch (_) { return false; }
  }

  function shouldRenderNewSummaryText(text) {
    try {
      const current = String(text || '').trim();
      if (!isRegenActive()) return current;
      if (!current) return '';

      if (window.__glarity_regen_stream_started) return current;

      const prev = normalizeSummaryText(window.__glarity_regen_prev_text || '');
      const normalizedCurrent = normalizeSummaryText(current);
      if (prev && normalizedCurrent && normalizedCurrent === prev) return '';

      window.__glarity_regen_stream_started = true;
      return current;
    } catch (_) {
      return String(text || '').trim();
    }
  }

  function shouldUseSharedSummaryResult(text) {
    try {
      const input = String(text || '').trim();
      const regenActive = isRegenActive();
      const output = shouldRenderNewSummaryText(text);
      const outputText = String(output || '').trim();
      return output;
    } catch (_) {
      return String(text || '').trim();
    }
  }

  function getSessionSafeSummaryContent(summaryContent) {
    try {
      if (!isRegenActive()) return summaryContent;
      if (!summaryContent || !summaryContent.data) return summaryContent;
      if (window.__glarity_regen_stream_started) return summaryContent;
      return {
        ...summaryContent,
        data: {
          ...summaryContent.data,
          content: '',
        },
      };
    } catch (_) {
      return summaryContent;
    }
  }

  function shouldAcceptSummaryMessage(payload) {
    try {
      const regenActive = isRegenActive();
      if (!payload || !payload.text) {
        return true;
      }
      if (!regenActive) {
        return true;
      }

      const current = normalizeSummaryText(payload.text || '');
      if (!current) {
        return false;
      }

      // 重新生成期间，后台缓存快路径返回的旧摘要消息直接丢弃
      if (payload.messageId === 'cache' || payload.conversationId === 'cache') {
        return false;
      }

      if (window.__glarity_regen_stream_started) {
        return true;
      }

      const prev = normalizeSummaryText(window.__glarity_regen_prev_text || '');
      if (prev && current === prev) {
        return false;
      }

      window.__glarity_regen_stream_started = true;
      return true;
    } catch (_) {
      return true;
    }
  }

  function clearSummaryDisplay() {
    try {
      const sr = getShadowRoot();
      if (!sr) return;
      sr.querySelectorAll('.glarity--content').forEach(el => el.remove());
      sr.querySelectorAll('.glarity--content__manual').forEach(el => el.remove());
    } catch (_) {}
  }

  window.__glarityMarkRegenActive = markRegenActive;
  window.__glarityClearRegenActive = clearRegenActive;
  window.__glarityIsRegenActive = isRegenActive;
  window.__glarityShouldRenderNewSummaryText = shouldRenderNewSummaryText;
  window.__glarityShouldUseSharedSummaryResult = shouldUseSharedSummaryResult;
  window.__glarityGetSessionSafeSummaryContent = getSessionSafeSummaryContent;
  window.__glarityShouldAcceptSummaryMessage = shouldAcceptSummaryMessage;
  window.__glarityClearSummaryDisplay = clearSummaryDisplay;

  function injectBubbleStyle() {
    if (document.getElementById('gc-bubble-style')) return;
    const s = document.createElement('style');
    s.id = 'gc-bubble-style';
    s.textContent = BUBBLE_STYLE;
    document.head.appendChild(s);
  }

  function injectBtnStyle(sr) {
    if (sr.querySelector('#gc-btn-style')) return;
    const s = document.createElement('style');
    s.id = 'gc-btn-style';
    s.textContent = BTN_STYLE;
    sr.appendChild(s);
  }

  function icon(status) {
    return status === 'green' ? '\uD83D\uDFE2' : status === 'blue' ? '\uD83D\uDD35' : '\u2B55';
  }

  function fmtDate(ts) {
    if (!ts) return '-';
    return new Date(ts).toLocaleDateString('zh-CN');
  }

  function fmtSize(n) {
    if (!n) return '-';
    return n < 1024 ? n + 'B' : (n / 1024).toFixed(1) + 'KB';
  }

  function fmtCost(entry) {
    if (!entry || !entry.estimated_cost) return null;
    const cost    = entry.estimated_cost;
    const tok     = entry.estimated_tokens;
    const costStr = cost < 0.001
      ? '<¥0.001'
      : `~¥${cost < 0.01 ? cost.toFixed(4) : cost.toFixed(3)}`;
    const tokStr  = tok
      ? ` (${tok >= 1000 ? (tok / 1000).toFixed(1) + 'k' : tok} tok)`
      : '';
    return costStr + tokStr;
  }

  /* ─── 注入交通灯按钮 ─── */
  function tryInjectTrafficLight() {
    const sr = getShadowRoot();
    if (!sr) return false;

    // 已注入且仍在 shadow root 里
    if (_tlBtn && sr.contains(_tlBtn)) return true;

    const slot = sr.querySelector('#gc-tl-slot');
    if (!slot) return false;

    injectBtnStyle(sr);

    _tlBtn = document.createElement('button');
    _tlBtn.id = 'gc-tl-btn';
    _tlBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleBubble(); });
    slot.appendChild(_tlBtn);

    if (_toolbarOb) { _toolbarOb.disconnect(); _toolbarOb = null; }
    if (_tlState !== undefined) {
      updateLight(_tlState);
    } else {
      initLightState();
    }
    return true;
  }

  /* ─── 初始缓存状态检查 ─── */
  function initLightState() {
    try {
      const url = window.location.href;
      if (!url) return;
      chrome.runtime.sendMessage({ type: 'GLARITY_CACHE_QUERY', url });
    } catch (_) {}
  }

  /* ─── 更新交通灯显示 ─── */
  function updateLight(state) {
    _tlState = state;
    if (!_tlBtn) return;
    if (!state) {
      _tlBtn.classList.remove('gc-visible');
      _tlBtn.textContent = '';
      closeBubble();
    } else {
      _tlBtn.classList.add('gc-visible');
      _tlBtn.textContent = icon(state.status);
      _tlBtn.title = {
        green:  '\u7F13\u5B58\u547D\u4E2D\uFF08\u5F53\u524D\u6A21\u578B + Prompt\uFF09',
        blue:   '\u7F13\u5B58\u547D\u4E2D\uFF08Prompt \u5DF2\u53D8\uFF09',
        circle: '\u5176\u4ED6\u6A21\u578B\u7F13\u5B58\u547D\u4E2D',
      }[state.status] || '';
    }
  }

  /* ─── 气泡 ─── */
  function toggleBubble() {
    if (_bubble && document.body.contains(_bubble)) { closeBubble(); return; }
    if (_tlState) showBubble();
  }

  function closeBubble() {
    if (_bubble) { _bubble.remove(); _bubble = null; }
  }

  function showBubble() {
    if (!_tlState || !_tlBtn) return;
    closeBubble();
    const { status, entry } = _tlState;

    const el = document.createElement('div');
    el.className = 'gc-bubble';

    const xBtn = document.createElement('button');
    xBtn.className = 'gc-bubble-x'; xBtn.textContent = '\u00D7';
    xBtn.addEventListener('click', (e) => { e.stopPropagation(); closeBubble(); });
    el.appendChild(xBtn);

    const rows = [
      ['\u6A21\u578B',     (entry && entry.provider) || '-'],
      ['\u751F\u6210\u65E5\u671F', fmtDate(entry && entry.created_at)],
      ['\u5B57\u6570',     entry && entry.summary ? entry.summary.length + ' \u5B57' : '-'],
      ['\u5927\u5C0F',     fmtSize(entry && entry.size)],
    ];
    const costStr = fmtCost(entry);
    if (costStr) rows.push(['\u82B1\u8D39', costStr]);
    for (const [label, value] of rows) {
      const row = document.createElement('div');
      row.className = 'gc-bubble-row';
      const lb = document.createElement('span'); lb.className = 'gc-bubble-label'; lb.textContent = label;
      const vl = document.createElement('span'); vl.className = 'gc-bubble-value'; vl.textContent = value;
      row.appendChild(lb); row.appendChild(vl);
      el.appendChild(row);
    }

    if (status === 'blue' || status === 'circle') {
      const btn = document.createElement('button');
      btn.className = 'gc-bubble-regen';
      btn.textContent = status === 'blue'
        ? '\u7528\u5F53\u524D Prompt \u91CD\u65B0\u751F\u6210'
        : '\u7528\u5F53\u524D\u6A21\u578B\u91CD\u65B0\u751F\u6210';
      btn.addEventListener('click', () => { closeBubble(); triggerRefreshBtn(); });
      el.appendChild(btn);
    }

    const r = _tlBtn.getBoundingClientRect();
    el.style.top  = (r.bottom + 8) + 'px';
    el.style.left = Math.max(8, r.left - 60) + 'px';
    document.body.appendChild(el);
    _bubble = el;

    setTimeout(() => {
      document.addEventListener('click', closeBubble, { once: true });
    }, 0);
  }

  /* ─── 触发重新生成 ─── */
  function triggerRefreshBtn() {
    markRegenActive();  // 标记：手动刷新期间禁止旧缓存自动回填
    clearSummaryDisplay();
    try { chrome.runtime.sendMessage({ type: 'GLARITY_CACHE_REGEN' }); } catch (e) {}
    const sr = getShadowRoot();
    if (!sr) return;
    // 找 card head 里的刷新按钮（排除自己注入的交通灯）
    const btns = sr.querySelectorAll('.ant-card-head button:not(#gc-tl-btn)');
    if (btns.length > 0) btns[0].click();
  }

  /* ─── 检测"无字幕"状态并注入操作按钮 ─── */
  async function checkAndInjectCacheButton(sr) {
    const noTranscriptEl = sr.querySelector('[data-glarity-no-transcript]');
    if (!noTranscriptEl) return;

    // 已注入则跳过
    if (sr.querySelector('#gc-no-transcript-actions')) return;

    const cache = window.GlarityCache;
    if (!cache) return;

    const url = window.location.href;
    if (!url || (((cache.isYouTubeLivePage && cache.isYouTubeLivePage(url, document)) || (cache.isLiveStreamUrl && cache.isLiveStreamUrl(url))))) return;

    // 读字幕可用性标志（inject.js 在页面 context 写入）
    // '0' = 无字幕 | '1' = 字幕存在但加载失败 | 'disabled' = 作者禁用 | 'captcha' = YouTube 限流 | 'limited' = 当前设备或网络受限 | 'error' = 三路全失败 | null = 尚未确定
    const captionFlag = localStorage.getItem('__glarityCaptionAvailable__');

    const wrap = document.createElement('div');
    wrap.id = 'gc-no-transcript-actions';
    wrap.style.cssText = 'margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;';

    const btnStyle = 'padding:4px 12px;border-radius:4px;font-size:13px;cursor:pointer;';

    // 错误状态提示文字
    const hintMap = {
      disabled: '该视频作者已禁用字幕',
      captcha:  'YouTube 限流，请稍后再试',
      limited:  'YouTube 限制了当前设备或网络的字幕请求，请清除 YouTube 页面缓存或更换代理节点后重试',
      error:    '字幕加载失败，请刷新页面重试',
    };
    if (hintMap[captionFlag]) {
      const hint = document.createElement('div');
      hint.style.cssText = 'width:100%;font-size:12px;color:#fa8c16;margin-bottom:4px;';
      hint.textContent = hintMap[captionFlag];
      wrap.appendChild(hint);
    }

    // Case: 字幕存在但加载失败 / 网络异常 / 限流 → 显示"重试"
    if (captionFlag === '1' || captionFlag === 'error' || captionFlag === 'captcha' || captionFlag === 'limited') {
      const retryBtn = document.createElement('button');
      retryBtn.textContent = '重试字幕';
      retryBtn.style.cssText = btnStyle + 'border:1px solid #1890ff;background:#fff;color:#1890ff;';
      retryBtn.addEventListener('click', () => {
        localStorage.removeItem('__subtitleContent__');
        localStorage.removeItem('__glarityCaptionAvailable__');
        triggerRefreshBtn();
      });
      wrap.appendChild(retryBtn);
    }

    // Case 1 & 2：都提供"元数据摘要"（Case 1 唯一选项，Case 2 降级选项）
    const metaBtn = document.createElement('button');
    metaBtn.id = 'gc-meta-summary-btn';
    metaBtn.textContent = captionFlag === '1' ? '元数据摘要' : '用元数据生成摘要';
    metaBtn.style.cssText = btnStyle + 'border:1px solid #52c41a;background:#fff;color:#52c41a;';
    metaBtn.addEventListener('click', () => {
      const videoId = new URLSearchParams(location.search).get('v');
      if (!videoId) return;
      // 写哨兵字幕，让 content-script.js 认为有字幕，触发 videoPrompt 请求
      // background.js 识别哨兵后切换为元数据专用 prompt
      localStorage.setItem('__subtitleContent__', JSON.stringify({
        videoId,
        events: [{ tStartMs: 0, dDurationMs: 1000, text: '__GLARITY_META_ONLY__' }],
        timestamp: Date.now(),
      }));
      wrap.remove();
      triggerRefreshBtn();
    });
    wrap.appendChild(metaBtn);

    // "加载缓存摘要"仍保留（如果有缓存的话）
    try {
      const storage = await new Promise(resolve => chrome.storage.local.get([
        'youtubePromptActiveSlot',
        'youtubePromptProfiles',
        'userConfig',
      ], resolve));
      const runtime = await loadSourceCachePageRuntime();
      const promptContext = runtime && runtime.resolveYouTubePromptContext
        ? runtime.resolveYouTubePromptContext(storage)
        : resolveLegacyPromptContext(storage);
      const entry = runtime && runtime.resolvePromptAwareCacheEntry
        ? await runtime.resolvePromptAwareCacheEntry({ url, storage, cache })
        : await cache.getCacheByPriority(
            url,
            cache.hashPrompt('', promptContext.promptHashSource),
            'youtube_summary',
          );
      if (entry && entry.summary) {
        const cacheBtn = document.createElement('button');
        cacheBtn.textContent = '加载缓存摘要';
        cacheBtn.style.cssText = btnStyle + 'border:1px solid #aaa;background:#fff;color:#666;';
        cacheBtn.addEventListener('click', () => {
          window._glarity_load_cache = true;
          wrap.remove();
          triggerRefreshBtn();
        });
        wrap.appendChild(cacheBtn);
      }
    } catch (_) {}

    noTranscriptEl.parentNode.insertBefore(wrap, noTranscriptEl.nextSibling);
  }

  /* ─── 拦截 chrome.runtime.connect，监听流式完成 ─── */
  function interceptConnect() {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.connect) return;
    const origConnect = chrome.runtime.connect.bind(chrome.runtime);

    chrome.runtime.connect = function (cfg) {
      const port = origConnect(cfg);
      if (!cfg || cfg.name !== 'requestGpt') return port;

      const origPost = port.postMessage.bind(port);
      let _provider = null; // null = unknown, resolved from storage in onStreamDone
      const _requestVideoId = getCurrentVideoId(window.GlarityCache, window.location.href);
      const _requestSessionStartedAt = getPageSessionStartedAt(_requestVideoId);
      let _summaryFirstVisibleMarked = false;
      let _summaryCompleted = false;
      let _summaryHasText = false;

      async function completeSummarySession(success, extra = {}) {
        if (_summaryCompleted) return;
        _summaryCompleted = true;
        if (isStaleSummarySession(_requestVideoId)) {
          await syncSubtitleDiagTiming(_requestVideoId, {
            summarySuccess: false,
            summaryStatus: 'failed',
            timingExcludedReason: 'stale_session',
            timing: {
              summaryCompletedAt: Date.now(),
            },
          });
          return;
        }
        const effectiveSuccess = !!success || _summaryHasText;
        const completedAt = Date.now();
        const timingPatch = {
          sessionStartedAt: _requestSessionStartedAt,
          summaryCompletedAt: completedAt,
        };
        if (_summaryHasText && !_summaryFirstVisibleMarked) {
          timingPatch.summaryFirstVisibleAt = completedAt;
          _summaryFirstVisibleMarked = true;
        }
        await syncSubtitleDiagTiming(_requestVideoId, {
          summarySuccess: effectiveSuccess,
          summaryStatus: effectiveSuccess ? 'success' : 'failed',
          timingExcludedReason: extra.timingExcludedReason || '',
          timing: timingPatch,
        });
      }

      port.postMessage = function (msg) {
        if (msg && msg.type) {
          const p = TYPE_MAP[msg.type];
          if (p) _provider = p;
        }
        window.__glarity_summary_request_video_id = _requestVideoId || '';
        window.__glarity_summary_stream_text_seen = false;
        const currentDiag = readSubtitleDiag(_requestVideoId) || {};
        const preserveResolvedSummary = Boolean(
          !hasNoSubtitleDiag(currentDiag) &&
          normalizeSummaryText(getCurrentSummaryText())
        );
        const requestTimingPatch = {
          sessionStartedAt: _requestSessionStartedAt,
          summaryRequestStartedAt: Date.now(),
        };
        if (preserveResolvedSummary) {
          if (!(Number((currentDiag.timing || {}).summaryFirstVisibleAt) >= _requestSessionStartedAt)) {
            requestTimingPatch.summaryFirstVisibleAt = Date.now();
          }
          void syncSubtitleDiagTiming(_requestVideoId, {
            summarySuccess: true,
            summaryStatus: 'success',
            summarySource: 'cache',
            summaryLoadKind: 'cache',
            timingExcludedReason: '',
            timing: requestTimingPatch,
          });
        } else if (hasNoSubtitleDiag(currentDiag)) {
          void syncSubtitleDiagTiming(_requestVideoId, {
            summarySuccess: false,
            summaryStatus: currentDiag.summaryStatus || 'skipped_no_subtitle',
            summarySource: currentDiag.summarySource || 'skipped',
            timingExcludedReason: '',
            timing: requestTimingPatch,
          });
        } else {
          void syncSubtitleDiagTiming(_requestVideoId, {
            summarySuccess: false,
            summaryStatus: 'pending',
            timingExcludedReason: '',
            timing: requestTimingPatch,
          });
        }
        if (msg && typeof msg === 'object' && isRegenActive()) {
          msg = {
            ...msg,
            __glaritySkipCache: true,
            __glarityRegenSessionId: window.__glarity_regen_session_id || '',
          };
        }
        return origPost(msg);
      };

      port.onMessage.addListener((message = {}) => {
        const type = message.type;
        const liveText = normalizeSummaryText(message.text || '');
        if (liveText) {
          window.__glarity_summary_request_video_id = _requestVideoId || '';
          window.__glarity_summary_stream_text_seen = true;
          _summaryHasText = true;
          if (!_summaryFirstVisibleMarked) {
            _summaryFirstVisibleMarked = true;
            void syncSubtitleDiagTiming(_requestVideoId, {
              summarySuccess: true,
              summaryStatus: 'success',
              summarySource: 'subtitle_pipeline',
              timing: {
                sessionStartedAt: _requestSessionStartedAt,
                summaryFirstVisibleAt: Date.now(),
              },
            });
          }
        }
        if (message.error || type === 'error') {
          void completeSummarySession(false);
          return;
        }
        if (message.event === 'DONE') {
          void completeSummarySession(_summaryHasText);
        }
        if (type === 'success') {
          void completeSummarySession(true);
          setTimeout(() => onStreamDone(_provider), 600);
        }
      });

      return port;
    };
  }

  const TYPE_MAP = {
    REQUEST_OPENAI_CHAT_STREAM:  'openai',
    REQUEST_GLARITY_CHAT_STREAM: 'glarity',
    REQUEST_AZURE_CHAT_STREAM:   'azure',
    REQUEST_GEMINI_STREAM:       'gemini',
    REQUEST_CHAT_GPT_STREAM:     'chatgpt',
    REQUEST_CLAUDE_WEB_STREAM:   'claudeWeb',
  };
  function providerFromType(t) { return TYPE_MAP[t] || 'glarity'; }

  /* ─── 流式完成后写缓存 ─── */
  async function onStreamDone(provider) {
    try {
      const cache = window.GlarityCache;
      if (!cache) return;

      const url = window.location.href;
      if (!url) return;
      if (((cache.isYouTubeLivePage && cache.isYouTubeLivePage(url, document)) || (cache.isLiveStreamUrl && cache.isLiveStreamUrl(url)))) return;
      const videoId = cache.extractYouTubeId ? cache.extractYouTubeId(url) : '';
      if (videoId) return;

      // 统一读取 storage（provider 解析 + 费用计算共用，减少 storage 请求次数）
      const storage = await new Promise(r => chrome.storage.local.get([
        'configs',
        'modelPrices',
        'usdRate',
        'userConfig',
        'youtubePromptActiveSlot',
        'youtubePromptProfiles',
      ], r));
      const cfgObj  = storage.configs && storage.configs.configs;

      if (!provider) {
        provider = (cfgObj && cfgObj.provider) || 'glarity';
      }

      const sr   = getShadowRoot();
      const root = sr || document;

      const summarySelectors = [
        '.glarity--chat .markdown-body',
        '.glarity--chat p',
        '[class*="glarity--chat__content"]',
        '[class*="glarity"] .markdown-body',
        '[class*="glarity"] p',
      ];
      let summaryText = '';
      for (const sel of summarySelectors) {
        const el = root.querySelector(sel);
        if (el && el.innerText && el.innerText.length > 30) {
          summaryText = el.innerText.trim();
          break;
        }
      }
      if (!summaryText) return;

      const titleEl = root.querySelector('.glarity--header__title');
      const title   = (titleEl && titleEl.innerText.trim()) || document.title;
      const channelName = getChannelName(root);
      const model = getProviderModel(provider, cfgObj);
      const runtime = await loadSourceCachePageRuntime();
      const promptContext = runtime && runtime.resolveYouTubePromptContext
        ? runtime.resolveYouTubePromptContext(storage)
        : resolveLegacyPromptContext(storage);
      const promptProfile = promptContext.promptProfile;
      const promptText = promptContext.promptText;
      const language = getOutputLanguage(storage);

      // 费用估算：字幕文本 → 输入 token，摘要文本 → 输出 token
      const transcriptText  = getTranscriptText();
      const inputTokens     = Math.ceil((transcriptText.length + 500) / 4); // +500 覆盖 prompt 开销
      const outputTokens    = Math.ceil(summaryText.length / 4);
      const estimatedTokens = inputTokens + outputTokens;
      const estimatedCost   = calcCost(provider, cfgObj, storage.modelPrices || {}, storage.usdRate, inputTokens, outputTokens);

      const promptHash = cache.hashPrompt('', promptContext.promptHashSource);
      await cache.setCache({
        url,
        provider,
        summary: summaryText,
        title,
        promptHash,
        estimatedCost,
        estimatedTokens,
        videoId,
        channelName,
        language,
        summaryType: 'youtube_summary',
        model,
        promptProfile,
        transcriptLength: transcriptText.length,
      });
      await updateMonthlyCost(provider, estimatedCost);
      await refreshLight(url, provider, promptHash, cache);
    } catch (_) {}
    finally { clearRegenActive(); }
  }

  /* ─── 查缓存状态 → 更新交通灯 ─── */
  async function refreshLight(url, provider, promptHash, cache) {
    try {
      if (!cache) cache = window.GlarityCache;
      if (!cache || !url) return;
      if (((cache.isYouTubeLivePage && cache.isYouTubeLivePage(url, document)) || (cache.isLiveStreamUrl && cache.isLiveStreamUrl(url)))) { updateLight(null); return; }

      const entry = await cache.getCache(url, provider, 'youtube_summary');
      if (!entry) {
        const other = await cache.getCacheAnyModel(url, provider, 'youtube_summary');
        updateLight(other ? { status: 'circle', entry: other } : null);
        return;
      }
      const match = !entry.prompt_hash || !promptHash || entry.prompt_hash === promptHash;
      updateLight({ status: match ? 'green' : 'blue', entry });
    } catch (_) {}
  }

  /* ─── 监听 background 推送 ─── */
  function listenBgMessages() {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage) return;
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === 'GLARITY_CACHE_STATE') updateLight(msg.state || null);
    });
  }

  /* ─── 分两阶段观察：先等 section 出现，再等 toolbar 出现 ─── */
  function watchForToolbar() {
    if (tryInjectTrafficLight()) {
      void syncVisibleSummarySuccess();
      return;
    }

    // 阶段1：等 section.glarity--summary 出现在 document
    _sectionOb = new MutationObserver(() => {
      const sr = getShadowRoot();
      if (!sr) return;
      _sectionOb.disconnect();
      _sectionOb = null;
      watchShadowRoot(sr);
    });
    _sectionOb.observe(document.body, { childList: true, subtree: true });
  }

  function watchShadowRoot(sr) {
    if (tryInjectTrafficLight()) {
      void syncVisibleSummarySuccess();
      return;
    }

    void syncVisibleSummarySuccess();

    // 阶段2：在 shadow root 里等 toolbar 出现，同时检测无字幕状态
    _toolbarOb = new MutationObserver(() => {
      tryInjectTrafficLight();
      checkAndInjectCacheButton(sr);
      syncVisibleSummarySuccess();
    });
    _toolbarOb.observe(sr, { childList: true, subtree: true });
  }

  /* ─── 容器高度对齐视频播放器 ─── */
  let _resizeOb = null;
  let _panelOb = null;
  let _heightInitOb = null;
  let _rightRailOb = null;
  let _rightRailController = null;
  let _rightRailRuntimeHelpers = null;
  // After Description/Comments close, ignore lone panel_video_overlap briefly
  // so free-rail expand does not immediately re-minimize (odd/even race).
  let _ignorePanelVideoOverlapUntil = 0;
  const PANEL_VIDEO_OVERLAP_IGNORE_MS = 600;
  const RIGHT_RAIL_OCCUPANCY_EVENT = 'glarity:right-rail-occupancy';
  const RIGHT_RAIL_OCCUPIED_CLASS = 'glarity--right-rail-occupied';
  const HEIGHT_LIMITED_CLASS = 'glarity--height-limited';
  const DEFAULT_LIMITED_HEIGHT_PX = 320;
  const PANEL_HEIGHT_DIAG_KEY = '__glarityPanelHeightDiag__';
  const PANEL_HEIGHT_DIAG_LIMIT = 20;

  function readPanelBox(selector) {
    const el = document.querySelector(selector);
    if (!el) return { found: false, offsetHeight: 0, rectHeight: 0 };
    const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return {
      found: true,
      offsetHeight: Number(el.offsetHeight) || 0,
      rectHeight: rect ? Math.round((Number(rect.height) || 0) * 100) / 100 : 0,
    };
  }

  function recordPanelHeightDiag(event, details = {}) {
    try {
      const parsedEntries = JSON.parse(sessionStorage.getItem(PANEL_HEIGHT_DIAG_KEY) || '[]');
      const entries = Array.isArray(parsedEntries) ? parsedEntries : [];
      const record = {
        event,
        at: Date.now(),
        url: location.href,
        videoId: getCurrentVideoId(window.GlarityCache, window.location.href),
        initObserverActive: !!_heightInitOb,
        panelObserverActive: !!_panelOb,
        resizeObserverActive: !!_resizeOb,
        player: readPanelBox('#movie_player'),
        card: readPanelBox('.glarity--custom__summary.glarity--chatgpt--youtube'),
        container: readPanelBox('.glarity--custom__summary.glarity--chatgpt--youtube .glarity--container'),
        details,
      };
      entries.push(record);
      const bounded = entries.slice(-PANEL_HEIGHT_DIAG_LIMIT);
      sessionStorage.setItem(PANEL_HEIGHT_DIAG_KEY, JSON.stringify(bounded));
    } catch (_) {}
  }

  function stopHeightInitObserver() {
    if (!_heightInitOb) return;
    _heightInitOb.disconnect();
    _heightInitOb = null;
    recordPanelHeightDiag('init-stopped');
  }

  function clearPanelHeight(card) {
    if (!card) return;

    card.style.height = '';
    card.style.maxHeight = '';

    const stretchBox = card.querySelector('#GlarityStretchableBox');
    const innerCard = card.querySelector('.glarity---card');
    const container = card.querySelector('.glarity--container');

    if (stretchBox) stretchBox.style.height = '';
    if (innerCard)  innerCard.style.height  = '';
    if (container) {
      container.style.height = '';
      container.style.maxHeight = '';
      container.style.overflowY = '';
    }
  }

  function syncPanelHeight() {
    const player = document.querySelector('#movie_player');
    const card   = document.querySelector('.glarity--custom__summary.glarity--chatgpt--youtube');
    if (!player || !card) return;

    // 停止旧的观察器（SPA 切换时重新挂载）
    if (_resizeOb) { _resizeOb.disconnect(); _resizeOb = null; }
    if (_panelOb) { _panelOb.disconnect(); _panelOb = null; }

    function applyHeight() {
      const stretchBox = card.querySelector('#GlarityStretchableBox');
      const innerCard  = card.querySelector('.glarity---card');
      const container  = card.querySelector('.glarity--container');
      const runtime = getSourceCachePageRuntimeSync();

      // Occupied float placement owns geometry; do not re-lock document-flow heights.
      if (card.classList.contains('glarity--right-rail-float')) {
        if (runtime && runtime.clearPanelHeight) runtime.clearPanelHeight(card);
        else clearPanelHeight(card);
        recordPanelHeightDiag('height-cleared', { reason: 'right-rail-float' });
        return;
      }

      if (card.classList.contains('glarity--minimized')) {
        if (runtime && runtime.clearPanelHeight) runtime.clearPanelHeight(card);
        else clearPanelHeight(card);
        recordPanelHeightDiag('height-cleared', { reason: 'minimized' });
        return;
      }

      if (runtime && runtime.applyPanelHeight) {
        runtime.applyPanelHeight(player, card, {
          getComputedStyleImpl: (node) => getComputedStyle(node),
        });
        recordPanelHeightDiag('height-applied', { source: 'runtime' });
        return;
      }

      if (!stretchBox || !innerCard || !container) return;

      const playerH = player.offsetHeight;
      if (!playerH) return;
      const headerH = card.querySelector('.glarity--header')?.offsetHeight || 55;
      const limited = card.classList.contains(HEIGHT_LIMITED_CLASS);
      const targetH = limited ? Math.min(DEFAULT_LIMITED_HEIGHT_PX, playerH) : playerH;

      // 外层占位容器
      card.style.height    = targetH + 'px';
      card.style.maxHeight = targetH + 'px';

      // 中间层：#GlarityStretchableBox 和 .glarity---card（视觉边框来源）
      if (stretchBox) stretchBox.style.height = targetH + 'px';
      if (innerCard)  innerCard.style.height  = targetH + 'px';

      // 从 container 实际位置往下算，填满到 innerCard 底边
      const cardPadB      = innerCard ? (parseInt(getComputedStyle(innerCard).paddingBottom) || 0) : 0;
      const innerCardRect = innerCard ? innerCard.getBoundingClientRect() : null;
      const containerRect = container.getBoundingClientRect();
      const topOffset     = innerCardRect ? (containerRect.top - innerCardRect.top) : headerH;
      const contentH      = (innerCard ? innerCard.offsetHeight : targetH) - topOffset - cardPadB;
      container.style.height    = contentH + 'px';
      container.style.maxHeight = contentH + 'px';
      container.style.overflowY = 'auto';
      recordPanelHeightDiag('height-applied', { source: 'fallback', playerH, contentH });
    }

    _resizeOb = new ResizeObserver(applyHeight);
    _resizeOb.observe(player);
    _panelOb = new MutationObserver(applyHeight);
    _panelOb.observe(card, {
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
      subtree: true,
    });
    recordPanelHeightDiag('sync-attached');
    applyHeight(); // 立即执行一次
  }

  function initSyncPanelHeight() {
    recordPanelHeightDiag('init-start');

    if (!/youtube\.com\/watch/.test(location.href)) {
      stopHeightInitObserver();
      return;
    }

    stopHeightInitObserver();

    function trySync() {
      const player = document.querySelector('#movie_player');
      const card   = document.querySelector('.glarity--custom__summary.glarity--chatgpt--youtube');
      if (player && card) {
        stopHeightInitObserver();
        syncPanelHeight();
      }
    }

    trySync();

    const player = document.querySelector('#movie_player');
    const card   = document.querySelector('.glarity--custom__summary.glarity--chatgpt--youtube');
    if (player && card) return;

    if (!(document.documentElement || document.body)) {
      setTimeout(initSyncPanelHeight, 300);
      return;
    }

    _heightInitOb = new MutationObserver(trySync);
    _heightInitOb.observe(document.documentElement || document.body, { childList: true, subtree: true });
    recordPanelHeightDiag('waiting-late-mount');
  }


  function isRightRailAutoMinimizeEnabled() {
    try {
      if (window.__glarityRightRailAutoMinimizeEnabled === false) return false;
    } catch (_) {}
    return true;
  }

  function isClassicRightRailWidthEnabled() {
    try {
      if (window.__glarityClassicRightRailWidthEnabled === false) return false;
    } catch (_) {}
    return true;
  }

  function isHideNativeSummaryEnabled() {
    try {
      // Opt-in only: keep native side-rail (Description/Comments/Ask) by default
      // for coexistence with youtulong. Set true to reclaim classic chrome-less layout.
      if (window.__glarityHideNativeSummaryEnabled === true) return true;
    } catch (_) {}
    return false;
  }

  const CLASSIC_RIGHT_RAIL_HTML_CLASS = 'glarity--classic-right-rail';
  const CLASSIC_RIGHT_RAIL_STYLE_ID = 'glarity-classic-right-rail-style';

  function resolveClassicSidebarWidthPxLocal() {
    const runtime = getSourceCachePageRuntimeSync();
    const vw = window.innerWidth || 0;
    // Tiered classic secondary (Plan B: mid laptop recede; >=1680 same as Plan A). No flat 380–420 override.
    if (runtime && typeof runtime.resolveClassicSidebarWidthPx === 'function') {
      try {
        const resolved = runtime.resolveClassicSidebarWidthPx(vw);
        if (resolved != null) return resolved;
      } catch (_) {}
    }
    if (vw > 0 && vw < 900) return null;
    if (vw <= 0) return 410;
    let ratio = 0.25;
    let minPx = 380;
    let maxPx = 475;
    if (vw < 1280) { ratio = 0.28; minPx = 365; maxPx = 420; }
    else if (vw < 1440) { ratio = 0.26; minPx = 380; maxPx = 435; }
    else if (vw < 1680) { ratio = 0.25; minPx = 380; maxPx = 475; }
    else if (vw < 1920) { ratio = 0.25; minPx = 420; maxPx = 530; }
    else if (vw < 2220) { ratio = 0.24; minPx = 440; maxPx = 560; }
    else if (vw < 2560) { ratio = 0.23; minPx = 460; maxPx = 580; }
    else if (vw < 3200) { ratio = 0.22; minPx = 480; maxPx = 600; }
    else { ratio = 0.21; minPx = 500; maxPx = 640; }
    const preferred = Math.round(vw * ratio);
    return Math.min(maxPx, Math.max(minPx, preferred));
  }

  function clearClassicRightRailLayout() {
    try {
      document.documentElement && document.documentElement.classList &&
        document.documentElement.classList.remove(CLASSIC_RIGHT_RAIL_HTML_CLASS);
    } catch (_) {}
    try {
      document.documentElement && document.documentElement.classList &&
        document.documentElement.classList.remove('glarity--hide-native-summary');
    } catch (_) {}
    try {
      const style = document.getElementById(CLASSIC_RIGHT_RAIL_STYLE_ID);
      if (style && style.parentNode) style.parentNode.removeChild(style);
    } catch (_) {}
    try {
      const flexy = document.querySelector('ytd-watch-flexy');
      if (flexy && flexy.style) {
        flexy.style.removeProperty('--ytd-watch-flexy-sidebar-width');
        flexy.style.removeProperty('--ytd-watch-flexy-sidebar-min-width');
      }
      const secondary = document.querySelector('#secondary');
      if (secondary && secondary.style) {
        secondary.style.removeProperty('min-width');
        secondary.style.removeProperty('width');
        secondary.style.removeProperty('flex');
        secondary.style.removeProperty('max-width');
      }
    } catch (_) {}
  }

  function applyClassicRightRailLayout() {
    if (!isClassicRightRailWidthEnabled()) {
      clearClassicRightRailLayout();
      return;
    }
    if (!/youtube\.com\/watch/.test(location.href)) {
      clearClassicRightRailLayout();
      return;
    }
    const widthPx = resolveClassicSidebarWidthPxLocal();
    if (!widthPx) {
      clearClassicRightRailLayout();
      return;
    }
    try {
      document.documentElement && document.documentElement.classList &&
        document.documentElement.classList.add(CLASSIC_RIGHT_RAIL_HTML_CLASS);
    } catch (_) {}
    try {
      let style = document.getElementById(CLASSIC_RIGHT_RAIL_STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = CLASSIC_RIGHT_RAIL_STYLE_ID;
        (document.documentElement || document.head || document.body).appendChild(style);
      }
      const minPx = Math.min(320, widthPx);
      const hideNative = isHideNativeSummaryEnabled();
      // Layout restore + optional native-summary/side-rail suppression for pre-native classic proportions.
      style.textContent =
        'html.glarity--classic-right-rail ytd-watch-flexy{' +
        `--ytd-watch-flexy-sidebar-width:${widthPx}px!important;` +
        `--ytd-watch-flexy-sidebar-min-width:${minPx}px!important;` +
        '}' +
        'html.glarity--classic-right-rail ytd-watch-flexy #secondary{' +
        `min-width:${widthPx}px!important;` +
        `width:${widthPx}px!important;` +
        `flex:0 0 ${widthPx}px!important;` +
        'max-width:none!important;' +
        '}' +
        'html.glarity--classic-right-rail ytd-watch-flexy #secondary-inner{' +
        'width:100%!important;' +
        `min-width:${Math.max(320, widthPx - 16)}px!important;` +
        '}' +
        'html.glarity--classic-right-rail section.glarity--custom__summary.glarity--chatgpt--youtube:not(.glarity--minimized){' +
        'width:100%!important;max-width:100%!important;' +
        '}' +
        (hideNative ? (
          // Hide modern side-rail strip (Description/Ask icons etc.) that came with native summary layout.
          'html.glarity--classic-right-rail.glarity--hide-native-summary yt-side-rail-view-model,' +
          'html.glarity--classic-right-rail.glarity--hide-native-summary #fixed-side-menu{' +
          'display:none!important;width:0!important;min-width:0!important;max-width:0!important;' +
          'margin:0!important;padding:0!important;overflow:hidden!important;pointer-events:none!important;' +
          '}' +
          // Hide native AI summary entry + feedback controls.
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'toggle-button-view-model:has(button[aria-label="Ask"]),'
          +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'toggle-button-view-model:has(button[aria-label*="summary" i]),'
          +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'button[aria-label="Ask"],'
          +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'button[aria-label*="Like this summary" i],'
          +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'button[aria-label*="Dislike this summary" i],'
          +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'button[aria-label*="摘要"],' +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'button[aria-label*="总结"]{' +
          'display:none!important;width:0!important;height:0!important;overflow:hidden!important;' +
          'pointer-events:none!important;opacity:0!important;' +
          '}' +
          // Prevent native summary/description engagement drawers from claiming the rail.
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'ytd-engagement-panel-section-list-renderer[target-id*="summary" i],'
          +
          'html.glarity--classic-right-rail.glarity--hide-native-summary ' +
          'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-structured-description"]{' +
          'display:none!important;width:0!important;height:0!important;max-width:0!important;' +
          'max-height:0!important;overflow:hidden!important;pointer-events:none!important;' +
          '}'
        ) : '');
      try {
        if (hideNative) document.documentElement.classList.add('glarity--hide-native-summary');
        else document.documentElement.classList.remove('glarity--hide-native-summary');
      } catch (_) {}
    } catch (_) {}
    try {
      const flexy = document.querySelector('ytd-watch-flexy');
      if (flexy && flexy.style) {
        flexy.style.setProperty('--ytd-watch-flexy-sidebar-width', widthPx + 'px');
        flexy.style.setProperty('--ytd-watch-flexy-sidebar-min-width', Math.min(320, widthPx) + 'px');
      }
    } catch (_) {}
  }

  function isRightRailFloatEnabled() {
    try {
      if (window.__glarityRightRailFloatEnabled === false) return false;
    } catch (_) {}
    return true;
  }

  const RIGHT_RAIL_FLOAT_CLASS = 'glarity--right-rail-float';

  function clearRightRailFloatPlacement(card) {
    const target = card || getSummaryCard();
    try {
      if (target && target.classList) target.classList.remove(RIGHT_RAIL_FLOAT_CLASS);
    } catch (_) {}
    try {
      if (target && target.style) {
        target.style.removeProperty('position');
        target.style.removeProperty('left');
        target.style.removeProperty('top');
        target.style.removeProperty('right');
        target.style.removeProperty('bottom');
        target.style.removeProperty('width');
        target.style.removeProperty('height');
        target.style.removeProperty('max-width');
        target.style.removeProperty('max-height');
        target.style.removeProperty('min-width');
        target.style.removeProperty('min-height');
        target.style.removeProperty('z-index');
      }
    } catch (_) {}
  }

  function applyRightRailFloatPlacement(card, payload = {}) {
    if (!isRightRailFloatEnabled()) {
      clearRightRailFloatPlacement(card);
      return false;
    }
    const target = card || getSummaryCard();
    if (!target || !target.classList) return false;
    try { target.classList.add(RIGHT_RAIL_FLOAT_CLASS); } catch (_) {}
    // Inline fallback beats older position:relative !important fights in some builds.
    try {
      if (target.style) {
        target.style.setProperty('position', 'fixed', 'important');
        target.style.setProperty('left', 'auto', 'important');
        target.style.setProperty('top', 'auto', 'important');
        target.style.setProperty('right', '16px', 'important');
        target.style.setProperty('bottom', '16px', 'important');
        target.style.setProperty('z-index', '2147483000', 'important');
        if (payload.expanded === false) {
          target.style.setProperty('width', '36px', 'important');
          target.style.setProperty('height', '36px', 'important');
          target.style.setProperty('max-width', '36px', 'important');
          target.style.setProperty('max-height', '36px', 'important');
        } else {
          const vw = window.innerWidth || 1280;
          const widthPx = Math.min(400, Math.max(vw < 900 ? 300 : 320, Math.round(vw * 0.28)));
          const heightPx = Math.min(320, Math.max(200, (window.innerHeight || 655) - 32));
          target.style.setProperty('width', widthPx + 'px', 'important');
          target.style.setProperty('max-width', '400px', 'important');
          target.style.setProperty('min-width', (vw < 900 ? 300 : 320) + 'px', 'important');
          target.style.setProperty('height', heightPx + 'px', 'important');
          target.style.setProperty('max-height', heightPx + 'px', 'important');
        }
      }
    } catch (_) {}
    return true;
  }

  function getSummaryCard() {
    return document.querySelector('.glarity--custom__summary.glarity--chatgpt--youtube') ||
      document.querySelector('section.glarity--custom__summary');
  }

  function isLargeRightRailRectLegacy(rect) {
    if (!rect || rect.width < 160 || rect.height < 160) return false;
    if (rect.left < window.innerWidth * 0.3) return false;
    if (rect.bottom < 60 || rect.top > window.innerHeight) return false;
    return true;
  }

  function engagementVisibilityOpenStateLegacy(visibility) {
    const vis = String(visibility || '').trim().toUpperCase();
    if (!vis) return null;
    if (vis.includes('HIDDEN') || vis.includes('COLLAPSED') || vis === '2' || vis === '3') return false;
    if (vis.includes('EXPANDED') || vis === '1' || vis === 'TRUE' || vis === 'OPEN') return true;
    return null;
  }

  function legacyDetectRightRailOccupancy(doc, href) {
    const reasons = [];
    if (!doc || !doc.querySelector) return { occupied: false, reasons };

    function visible(el, minW = 160, minH = 160) {
      if (!el) return false;
      try {
        const rect = el.getBoundingClientRect();
        if (!rect || rect.width < minW || rect.height < minH) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      } catch (_) {
        return !!el;
      }
      return true;
    }

    const playlistCandidates = [
      doc.querySelector('ytd-playlist-panel-renderer#playlist'),
      doc.querySelector('#secondary ytd-playlist-panel-renderer'),
      doc.querySelector('ytd-playlist-panel-renderer'),
    ].filter(Boolean);
    for (const playlist of playlistCandidates) {
      if (!playlist || !visible(playlist, 180, 180)) continue;
      if (playlist.hasAttribute && (playlist.hasAttribute('hidden') || playlist.getAttribute('collapsed') === 'true')) continue;
      try {
        const rect = playlist.getBoundingClientRect();
        if (!rect || rect.width < 180 || rect.height < 180) continue;
        if (rect.bottom < 80 || rect.top > window.innerHeight) continue;
      } catch (_) { continue; }
      reasons.push('playlist');
      break;
    }

    // Live chat host in secondary (#chat-container > ytd-live-chat-frame#chat).
    if (reasons.length === 0) {
      const liveChatCandidates = [
        doc.querySelector('ytd-live-chat-frame#chat'),
        doc.querySelector('#chat-container ytd-live-chat-frame'),
        doc.querySelector('#secondary ytd-live-chat-frame'),
        doc.querySelector('#secondary-inner ytd-live-chat-frame'),
        doc.querySelector('ytd-live-chat-frame'),
        doc.querySelector('#chat-container'),
      ].filter(Boolean);
      for (const node of liveChatCandidates) {
        if (!node || (node.hasAttribute && node.hasAttribute('hidden'))) continue;
        try {
          if (node.getAttribute && node.getAttribute('collapsed') === 'true') continue;
        } catch (_) {}
        if (!visible(node, 160, 160)) continue;
        try {
          const rect = node.getBoundingClientRect();
          if (!isLargeRightRailRectLegacy(rect)) continue;
        } catch (_) { continue; }
        reasons.push('live_chat');
        break;
      }
    }

    // Live stream strategy: default-minimize even without chat.
    if (reasons.length === 0) {
      try {
        const runtime = getSourceCachePageRuntimeSync && getSourceCachePageRuntimeSync();
        let live = false;
        if (runtime && typeof runtime.isYouTubeLiveNow === 'function') {
          live = !!runtime.isYouTubeLiveNow(doc || document, {
            href: href || (typeof location !== 'undefined' ? location.href : ''),
            getComputedStyleImpl: (node) => {
              try { return window.getComputedStyle(node); } catch (_) { return null; }
            },
            requireStrongSignal: true,
          });
        } else {
          const cache = window.GlarityCache;
          if (cache && typeof cache.isYouTubeLivePage === 'function') {
            live = !!cache.isYouTubeLivePage(href || location.href, doc || document);
          } else if (doc && doc.querySelector) {
            // Strict visible live chrome only (no bare hidden .ytp-live leftovers).
            const liveSels = [
              '#movie_player .ytp-time-display.notranslate.ytp-live button',
              '#movie_player .ytp-time-display.ytp-live button',
              '#movie_player .ytp-live-badge',
              'button.ytp-live-badge',
            ];
            live = false;
            for (let si = 0; si < liveSels.length && !live; si++) {
              const nodes = doc.querySelectorAll(liveSels[si]) || [];
              for (let ni = 0; ni < nodes.length; ni++) {
                const el = nodes[ni];
                if (!el) continue;
                const cls = String(el.className || (el.getAttribute && el.getAttribute('class')) || '');
                const parent = el.closest && el.closest('.ytp-time-display.ytp-live, .ytp-live, .ytp-live-badge');
                const parentCls = parent ? String(parent.className || '') : '';
                if (!/ytp-live/i.test(cls + ' ' + parentCls)) continue;
                try {
                  const rect = el.getBoundingClientRect && el.getBoundingClientRect();
                  if (rect && (rect.width <= 0 || rect.height <= 0)) continue;
                  const style = window.getComputedStyle ? window.getComputedStyle(el) : null;
                  if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) continue;
                } catch (_) {}
                live = true;
                break;
              }
            }
          }
        }
        if (live) reasons.push('live_stream');
      } catch (_) {}
    }

    // ANY large on-screen engagement panel on the right rail
    // comments / description / AI summary / chapters / transcript / etc.
    const engPanels = Array.from(
      doc.querySelectorAll('ytd-engagement-panel-section-list-renderer')
    );
    for (const panel of engPanels) {
      const vis = String(
        panel.getAttribute('visibility') ||
        panel.getAttribute('engagement-panel-visibility') ||
        panel.getAttribute('panel-visibility') ||
        ''
      );
      const openState = engagementVisibilityOpenStateLegacy(vis);
      if (openState === false) continue;
      if (panel.hasAttribute('hidden')) continue;
      if (!visible(panel, 160, 160)) continue;
      try {
        const rect = panel.getBoundingClientRect();
        if (!isLargeRightRailRectLegacy(rect)) continue;
      } catch (_) {
        continue;
      }
      const tid = String(
        (panel.getAttribute('target-id') || '') + ' ' + (panel.getAttribute('data-target-id') || '')
      ).toLowerCase();
      reasons.push(
        /(summary|structured-description)/i.test(tid)
          ? 'native_summary'
          : /(comment)/i.test(tid)
            ? 'comments_panel'
            : 'engagement_panel'
      );
      break;
    }

    // Comments moved into right rail: ytd-comments becomes a large right box.
    if (reasons.length === 0) {
      const commentNodes = [
        doc.querySelector('#secondary ytd-comments'),
        doc.querySelector('#secondary #comments'),
        doc.querySelector('#panels ytd-comments'),
        doc.querySelector('ytd-comments'),
        doc.querySelector('#comments'),
      ].filter(Boolean);
      for (const node of commentNodes) {
        if (!node || (node.hasAttribute && node.hasAttribute('hidden'))) continue;
        if (!visible(node, 160, 160)) continue;
        try {
          const rect = node.getBoundingClientRect();
          if (!isLargeRightRailRectLegacy(rect)) continue;
        } catch (_) { continue; }
        reasons.push('comments_panel');
        break;
      }
    }

    // "Comments are open in a panel" / Restore comments under the player.
    if (reasons.length === 0) {
      try {
        const buttons = Array.from(doc.querySelectorAll('button, yt-button-shape button'));
        for (const button of buttons) {
          const label = String(
            (button.getAttribute && (button.getAttribute('aria-label') || button.getAttribute('title'))) ||
            button.textContent ||
            ''
          ).toLowerCase();
          if (!/(restore comments|恢复评论|コメントを戻す)/i.test(label)) continue;
          if (visible(button, 20, 10)) {
            reasons.push('comments_panel');
            break;
          }
        }
      } catch (_) {}
    }
    if (reasons.length === 0) {
      try {
        const below = doc.querySelector('#below, #primary-inner, ytd-watch-metadata, #comments');
        if (below) {
          const sample = String(below.innerText || below.textContent || '').slice(0, 800).toLowerCase();
          if (
            sample.includes('comments are open in a panel') ||
            sample.includes('restore comments') ||
            sample.includes('评论已在面板中打开') ||
            sample.includes('恢复评论')
          ) {
            reasons.push('comments_panel');
          }
        }
      } catch (_) {}
    }

    // Side-rail toggle pressed state (Description / Comments / Ask).
    // Modern YouTube can open drawers without panel-open attributes.
    if (reasons.length === 0) {
      try {
        const hosts = Array.from(doc.querySelectorAll(
          'toggle-button-view-model, yt-icon-button, button, [role="button"]'
        ));
        for (const host of hosts) {
          if (!host) continue;
          const btn = (host.matches && host.matches('button, [role="button"]'))
            ? host
            : ((host.querySelector && host.querySelector('button, [role="button"]')) || host);
          const aria = String(
            (btn.getAttribute && (btn.getAttribute('aria-label') || btn.getAttribute('title'))) ||
            btn.textContent ||
            ''
          ).trim().toLowerCase();
          if (!(aria === 'description' || aria === 'comments' || aria === 'ask' ||
                aria === '描述' || aria === '评论' || aria === '提问')) {
            if (!/(^|\b)(description|comments|ask)(\b|$)/i.test(aria) || /like|dislike|summary/i.test(aria)) {
              continue;
            }
          }
          const pressed = String((btn.getAttribute && btn.getAttribute('aria-pressed')) || '').toLowerCase();
          const expanded = String((btn.getAttribute && btn.getAttribute('aria-expanded')) || '').toLowerCase();
          if (pressed === 'true' || expanded === 'true') {
            reasons.push('side_rail_toggle');
            break;
          }
        }
      } catch (_) {}
    }

    // ytd-watch-flexy panel-id / panel-open signals for description/comments drawers.
    if (reasons.length === 0) {
      try {
        const flexy = doc.querySelector('ytd-watch-flexy');
        if (flexy && flexy.getAttribute) {
          const panelId = String(
            flexy.getAttribute('panel-id') ||
            flexy.getAttribute('engagement-panel') ||
            flexy.getAttribute('data-panel-id') ||
            ''
          ).toLowerCase();
          if (panelId && /(comment|description|summary|structured-description|transcript|chapter|macro-markers|playlist)/i.test(panelId)) {
            reasons.push('watch_flexy_panel');
          } else if (
            flexy.hasAttribute('panel-open') ||
            flexy.hasAttribute('panels-open') ||
            flexy.hasAttribute('has-panel') ||
            flexy.getAttribute('panel') === 'true'
          ) {
            reasons.push('watch_flexy_panel');
          }
        }
      } catch (_) {}
    }

    // Last resort: large non-youtulong drawer in secondary/panels.
    if (reasons.length === 0) {
      try {
        const secondary = doc.querySelector('#secondary, #panels, ytd-watch-flexy #columns');
        if (secondary) {
          const kids = Array.from(secondary.querySelectorAll(
            'ytd-engagement-panel-section-list-renderer, ytd-playlist-panel-renderer, ytd-live-chat-frame, #chat-container, ytd-comments, #comments, ytd-structured-description-content-renderer'
          ));
          for (const kid of kids) {
            if (kid.closest && kid.closest('section.glarity--custom__summary')) continue;
            if (!visible(kid, 160, 160)) continue;
            const rect = kid.getBoundingClientRect();
            if (isLargeRightRailRectLegacy(rect)) {
              reasons.push('right_rail_drawer');
              break;
            }
          }
        }
      } catch (_) {}
    }

    // If youtulong already overlaps the player, treat as occupied conflict.
    if (reasons.length === 0) {
      try {
        const card = doc.querySelector('section.glarity--custom__summary.glarity--chatgpt--youtube, section.glarity--custom__summary');
        const player = doc.querySelector('#movie_player, ytd-player, #player');
        if (card && player && !(card.classList && card.classList.contains('glarity--minimized'))) {
          const cr = card.getBoundingClientRect();
          const pr = player.getBoundingClientRect();
          if (cr && pr && cr.width >= 80 && cr.height >= 80) {
            const overlapX = Math.max(0, Math.min(cr.right, pr.right) - Math.max(cr.left, pr.left));
            const overlapY = Math.max(0, Math.min(cr.bottom, pr.bottom) - Math.max(cr.top, pr.top));
            const overlapArea = overlapX * overlapY;
            const cardArea = cr.width * cr.height;
            const cx = cr.left + cr.width / 2;
            const cy = cr.top + cr.height / 2;
            if (
              (overlapArea > cardArea * 0.25 && overlapArea > 12000) ||
              (cx >= pr.left && cx <= pr.right && cy >= pr.top && cy <= pr.bottom && cr.width > 120)
            ) {
              reasons.push('panel_video_overlap');
            }
          }
        }
      } catch (_) {}
    }

    return { occupied: reasons.length > 0, reasons };
  }

  function markIgnorePanelVideoOverlap(ms) {
    const duration = Number(ms);
    const wait = Number.isFinite(duration) && duration >= 0 ? duration : PANEL_VIDEO_OVERLAP_IGNORE_MS;
    _ignorePanelVideoOverlapUntil = Date.now() + wait;
  }

  function filterRightRailOccupancySnapshot(snap) {
    const base = snap && typeof snap === 'object' ? snap : { occupied: false, reasons: [] };
    const reasons = Array.isArray(base.reasons) ? base.reasons.slice() : [];
    // Closing Description/Comments can expand youtulong before secondary layout settles.
    // A lone panel_video_overlap during the cooldown is treated as free.
    if (
      Date.now() < _ignorePanelVideoOverlapUntil &&
      reasons.length === 1 &&
      reasons[0] === 'panel_video_overlap'
    ) {
      return { occupied: false, reasons: [] };
    }
    return {
      occupied: !!(base.occupied && reasons.length > 0),
      reasons,
    };
  }

  function detectRightRailOccupancyNow(doc, href) {
    let snap = null;
    const runtime = getSourceCachePageRuntimeSync();
    if (runtime && typeof runtime.detectRightRailOccupancy === 'function') {
      try {
        snap = runtime.detectRightRailOccupancy(doc || document, href || location.href, {
          getComputedStyleImpl: (node) => getComputedStyle(node),
        });
      } catch (_) {}
    }
    if (!snap) snap = legacyDetectRightRailOccupancy(doc || document, href || location.href);
    return filterRightRailOccupancySnapshot(snap);
  }

  function publishRightRailOccupancy(detail) {
    const payload = Object.assign({
      occupied: false,
      mode: 'expanded_full',
      reasons: [],
      expanded: true,
      limited: false,
      float: false,
    }, detail || {});

    // Fix-4 invariants: free + minimized_auto (or free limited) is illegal and
    // causes odd/even free+collapsed end states. Manual minimize may stay free+min.
    if (!payload.occupied) {
      if (payload.mode === 'minimized_auto' || payload.mode === 'expanded_limited') {
        payload.mode = 'expanded_full';
      }
      if (payload.mode === 'minimized_manual') {
        payload.expanded = false;
        payload.limited = false;
      } else {
        payload.mode = payload.mode || 'expanded_full';
        payload.expanded = true;
        payload.limited = false;
      }
    } else if (typeof payload.expanded !== 'boolean') {
      // expanded is the source of truth for shell minimize/expand when occupied.
      payload.expanded = payload.mode === 'expanded_full' || payload.mode === 'expanded_limited';
      payload.limited = payload.mode === 'expanded_limited';
    }

    // Occupied rails leave broken #secondary flow; use viewport fixed placement.
    payload.float = !!(payload.occupied && isRightRailFloatEnabled());

    const card = getSummaryCard();
    if (card && card.classList) {
      if (payload.occupied) card.classList.add(RIGHT_RAIL_OCCUPIED_CLASS);
      else card.classList.remove(RIGHT_RAIL_OCCUPIED_CLASS);

      if (payload.limited) card.classList.add(HEIGHT_LIMITED_CLASS);
      else card.classList.remove(HEIGHT_LIMITED_CLASS);

      // Honor expanded flag for both free and occupied rails.
      // Do NOT force-expand merely because the rail is free (manual minimize must stick).
      if (payload.expanded === false) {
        card.classList.add('glarity--minimized');
      } else {
        card.classList.remove('glarity--minimized');
      }

      try {
        if (payload.float) applyRightRailFloatPlacement(card, payload);
        else clearRightRailFloatPlacement(card);
      } catch (_) {}
    } else if (!payload.float) {
      try { clearRightRailFloatPlacement(); } catch (_) {}
    }

    // Always publish a concrete object for consumers/debug (even when card missing).
    try {
      window.__glarityRightRailOccupancy__ = payload;
    } catch (_) {}

    try {
      window.dispatchEvent(new CustomEvent(RIGHT_RAIL_OCCUPANCY_EVENT, { detail: payload }));
    } catch (_) {}

    // Free rail: restore classic secondary width. Occupied rail: clear restore.
    try {
      if (payload.occupied) clearClassicRightRailLayout();
      else applyClassicRightRailLayout();
    } catch (_) {}

    // Height follows class changes; skip flow height lock while floating.
    if (!payload.float) {
      try { initSyncPanelHeight(); } catch (_) {}
      // When expanding on a free rail, re-run full-height sync after React restores content.
      if (payload.expanded !== false && !payload.occupied) {
        try { setTimeout(initSyncPanelHeight, 50); setTimeout(initSyncPanelHeight, 200); } catch (_) {}
      }
    } else {
      // Clear any previous flow heights so fixed CSS/inline can win.
      try {
        const c = card || getSummaryCard();
        if (c) {
          const runtime = getSourceCachePageRuntimeSync();
          if (runtime && runtime.clearPanelHeight) runtime.clearPanelHeight(c);
          else clearPanelHeight(c);
        }
      } catch (_) {}
    }
  }

  function ensureRightRailController(runtime) {
    if (_rightRailController) return _rightRailController;
    if (!isRightRailAutoMinimizeEnabled()) return null;

    const helpers = runtime || _rightRailRuntimeHelpers;
    if (helpers && typeof helpers.createRightRailOccupancyController === 'function') {
      _rightRailController = helpers.createRightRailOccupancyController({
        onChange: (next) => publishRightRailOccupancy(next),
      });
      return _rightRailController;
    }

    // Lightweight fallback controller when source runtime is unavailable.
    let occupied = false;
    let mode = 'expanded_full';
    _rightRailController = {
      evaluate(doc, href) {
        const snap = detectRightRailOccupancyNow(doc, href);
        if (snap.occupied && !occupied) {
          occupied = true;
          mode = 'minimized_auto';
        } else if (!snap.occupied && occupied) {
          // Rail just became free: restore only auto-minimized panels.
          occupied = false;
          if (mode !== 'minimized_manual') mode = 'expanded_full';
        } else if (snap.occupied) {
          occupied = true;
          // Keep expanded_limited / minimized_manual while still occupied.
          if (mode === 'expanded_full') mode = 'minimized_auto';
        } else {
          // Still free: preserve manual minimize only; never stick auto-min/limited.
          occupied = false;
          if (mode === 'minimized_manual') {
            // keep
          } else {
            mode = 'expanded_full';
          }
        }
        publishRightRailOccupancy({
          occupied,
          mode,
          reasons: snap.reasons || [],
          expanded: mode === 'expanded_full' || mode === 'expanded_limited',
          limited: mode === 'expanded_limited',
        });
        return { occupied, mode };
      },
      evaluateDebounced(doc, href) {
        return this.evaluate(doc, href);
      },
      userExpand() {
        if (occupied) mode = 'expanded_limited';
        else mode = 'expanded_full';
        publishRightRailOccupancy({
          occupied,
          mode,
          reasons: (window.__glarityRightRailOccupancy__ && window.__glarityRightRailOccupancy__.reasons) || [],
          expanded: true,
          limited: mode === 'expanded_limited',
        });
        return { occupied, mode };
      },
      userMinimize() {
        mode = occupied ? 'minimized_manual' : 'minimized_manual';
        publishRightRailOccupancy({
          occupied,
          mode,
          reasons: (window.__glarityRightRailOccupancy__ && window.__glarityRightRailOccupancy__.reasons) || [],
          expanded: false,
          limited: false,
        });
        return { occupied, mode };
      },
      reset() {
        occupied = false;
        mode = 'expanded_full';
        publishRightRailOccupancy({
          occupied: false,
          mode: 'expanded_full',
          reasons: [],
          expanded: true,
          limited: false,
        });
        return { occupied, mode };
      },
      dispose() {},
    };
    return _rightRailController;
  }

  
  function isLiveChatHostNode(node) {
    if (!node || node.nodeType !== 1) return false;
    try {
      const tag = String(node.tagName || '').toLowerCase();
      const id = String(node.id || '').toLowerCase();
      if (tag === 'ytd-live-chat-frame') return true;
      if (id === 'chat' || id === 'chat-container') return true;
    } catch (_) {}
    return false;
  }

  // Live chat message spam is under the frame/container; host open/close is not.
  function isLiveChatInteriorOnlyMutations(mutations) {
    if (!mutations || !mutations.length) return false;
    try {
      for (const m of mutations) {
        const t = m.target;
        if (!t || t.nodeType !== 1) return false;
        if (isLiveChatHostNode(t)) return false;
        let inside = false;
        try {
          if (t.closest && t.closest('ytd-live-chat-frame, #chat-container')) inside = true;
        } catch (_) {}
        if (!inside) return false;
        if (m.addedNodes && m.addedNodes.length) {
          for (const n of m.addedNodes) {
            if (isLiveChatHostNode(n)) return false;
          }
        }
        if (m.removedNodes && m.removedNodes.length) {
          for (const n of m.removedNodes) {
            if (isLiveChatHostNode(n)) return false;
          }
        }
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function looksLikeRightRailOpening(mutations) {
    try {
      for (const m of mutations || []) {
        const t = m.target;
        // Live chat host open/close (not interior message spam).
        if (isLiveChatHostNode(t)) {
          if (m.type === 'attributes') {
            const name = m.attributeName || '';
            if (name === 'hidden' || name === 'collapsed' || name === 'class' || name === 'style') {
              try {
                const hidden = t.hasAttribute && t.hasAttribute('hidden');
                const collapsed = String((t.getAttribute && t.getAttribute('collapsed')) || '').toLowerCase() === 'true';
                if (hidden || collapsed) return 'recheck';
                const rect = t.getBoundingClientRect && t.getBoundingClientRect();
                if (rect && rect.width >= 160 && rect.height >= 160) return true;
              } catch (_) {}
              return 'recheck';
            }
          }
        }
        if (m.type === 'attributes' && t && t.getAttribute) {
          const name = m.attributeName || '';
          if (name === 'aria-pressed' || name === 'aria-expanded') {
            const val = String(t.getAttribute(name) || '').toLowerCase();
            const label = String(
              t.getAttribute('aria-label') || t.getAttribute('title') || t.textContent || ''
            ).toLowerCase();
            if ((val === 'true' || val === 'false') && /(description|comments|ask|描述|评论|提问)/i.test(label)) {
              return val === 'true' ? true : 'recheck';
            }
          }
          if (name === 'visibility' || name === 'hidden' || name === 'collapsed' || name === 'target-id' || name === 'data-target-id') {
            const vis = String(t.getAttribute('visibility') || '');
            const tid = String((t.getAttribute('target-id') || '') + ' ' + (t.getAttribute('data-target-id') || '')).toLowerCase();
            if (vis.includes('HIDDEN') || vis.includes('COLLAPSED') || name === 'hidden' || name === 'collapsed') {
              return 'recheck';
            }
            if (
              vis.includes('EXPANDED') ||
              vis === '1' ||
              /(description|summary|structured-description|transcript|chapter|comment)/i.test(tid) ||
              name === 'panel-id' ||
              name === 'panel-open' ||
              name === 'panels-open' ||
              name === 'has-panel'
            ) {
              try {
                const rect = t.getBoundingClientRect && t.getBoundingClientRect();
                if (rect && rect.width >= 160 && rect.height >= 160 && rect.left >= window.innerWidth * 0.3) {
                  return true;
                }
              } catch (_) {}
              // attribute flipped to expanded even before layout settles
              if (vis.includes('EXPANDED') || vis === '1' || name === 'panel-id' || name === 'panel-open' || name === 'panels-open' || name === 'has-panel') return true;
            }
          }
        }
        if (m.addedNodes && m.addedNodes.length) {
          for (const n of m.addedNodes) {
            if (!n || n.nodeType !== 1) continue;
            const tag = (n.tagName || '').toLowerCase();
            if (isLiveChatHostNode(n) || tag === 'ytd-live-chat-frame') {
              try {
                const rect = n.getBoundingClientRect && n.getBoundingClientRect();
                if (rect && rect.width >= 160 && rect.height >= 160) return true;
              } catch (_) {}
              return true;
            }
            if (!tag.includes('engagement-panel') && !tag.includes('playlist-panel')) continue;
            try {
              const rect = n.getBoundingClientRect && n.getBoundingClientRect();
              if (rect && rect.width >= 160 && rect.height >= 160 && rect.left >= window.innerWidth * 0.3) {
                const style = window.getComputedStyle(n);
                if (style && style.display !== 'none' && style.visibility !== 'hidden') return true;
              }
            } catch (_) {}
          }
        }
        if (m.removedNodes && m.removedNodes.length) {
          for (const n of m.removedNodes) {
            if (!n || n.nodeType !== 1) continue;
            if (isLiveChatHostNode(n)) return 'recheck';
          }
        }
      }
    } catch (_) {}
    return false;
  }

  function preemptMinimizeForOpeningRail() {
    // Never force-minimize without a confirmed occupancy signal.
    // Always drive through the controller so DOM/controller stay in sync
    // (do not bypass with a direct publish of minimized_auto).
    const snap = detectRightRailOccupancyNow(document, location.href);
    if (!snap.occupied) return;
    const runtime = getSourceCachePageRuntimeSync();
    if (runtime) _rightRailRuntimeHelpers = runtime;
    const controller = ensureRightRailController(runtime);
    if (controller && typeof controller.evaluate === 'function') {
      try {
        controller.evaluate(document, location.href, { force: true });
        return;
      } catch (_) {}
    }
    // Fallback only when controller is unavailable.
    publishRightRailOccupancy({
      occupied: true,
      mode: 'minimized_auto',
      expanded: false,
      limited: false,
      reasons: snap.reasons || ['engagement_panel'],
    });
  }

function evaluateRightRailOccupancyNow(force) {
    if (!/youtube\.com\/watch/.test(location.href)) { try { clearClassicRightRailLayout(); } catch (_) {} try { clearRightRailFloatPlacement(); } catch (_) {} return; }
    if (!isRightRailAutoMinimizeEnabled()) return;

    const runtime = getSourceCachePageRuntimeSync();
    if (runtime) _rightRailRuntimeHelpers = runtime;
    const controller = ensureRightRailController(runtime);

    // Always drive state through the controller so free-path re-evals do not
    // clobber manual minimize (minimized_manual). Only occupied→free restores expand.
    if (controller && typeof controller.evaluate === 'function') {
      try {
        controller.evaluate(document, location.href, { force: true });
        return;
      } catch (_) {}
    }

    // Last-resort fallback if controller is missing.
    const snap = detectRightRailOccupancyNow(document, location.href);
    const prev = window.__glarityRightRailOccupancy__ || {};
    if (snap.occupied) {
      publishRightRailOccupancy({
        occupied: true,
        mode: 'minimized_auto',
        expanded: false,
        limited: false,
        reasons: snap.reasons || [],
      });
      return;
    }
    if (prev.occupied) {
      publishRightRailOccupancy({
        occupied: false,
        mode: 'expanded_full',
        expanded: true,
        limited: false,
        reasons: [],
      });
      return;
    }
    if (prev.mode === 'minimized_manual' || prev.expanded === false) {
      publishRightRailOccupancy({
        occupied: false,
        mode: 'minimized_manual',
        expanded: false,
        limited: false,
        reasons: [],
      });
      return;
    }
    publishRightRailOccupancy({
      occupied: false,
      mode: 'expanded_full',
      expanded: true,
      limited: false,
      reasons: [],
    });
  }

  
  function onPlaylistCloseRecheck(event) {
    try {
      const t = event && event.target;
      if (!t || !t.closest) return;
      const hit = t.closest('button, yt-icon-button, .yt-spec-button-shape-next, [aria-label]');
      if (!hit) return;
      const label = String((hit.getAttribute && (hit.getAttribute('aria-label') || hit.getAttribute('title'))) || hit.textContent || '').toLowerCase();
      if (!/(close|关闭|dismiss|hide|playlist)/i.test(label) && !hit.closest('ytd-playlist-panel-renderer')) return;
      setTimeout(() => evaluateRightRailOccupancyNow(true), 0);
      setTimeout(() => evaluateRightRailOccupancyNow(true), 120);
      setTimeout(() => evaluateRightRailOccupancyNow(true), 350);
    } catch (_) {}
  }

  function onPotentialNativeSummaryClick(event) {
    try {
      const t = event && event.target;
      if (!t || !t.closest) return;
      const hit = t.closest(
        'button, a, yt-button-shape, tp-yt-paper-button, ytd-button-renderer, [role="button"]'
      );
      if (!hit) return;
      const label = (
        (hit.getAttribute && (hit.getAttribute('aria-label') || hit.getAttribute('title'))) ||
        (hit.textContent || '')
      ).toLowerCase();
      // Side-rail + native summary entry points (include Ask so close path gets cooldown).
      if (!/(summary|summar|摘要|要点|总结|description|描述|comment|评论|\bask\b|提问|key point|ai summary|video summary|chapters|章节|transcript)/i.test(label)) return;

      const btn = (hit.matches && hit.matches('button, [role="button"]'))
        ? hit
        : ((hit.querySelector && hit.querySelector('button, [role="button"]')) || hit);
      const pressed = String((btn.getAttribute && btn.getAttribute('aria-pressed')) || '').toLowerCase();
      const expandedAttr = String((btn.getAttribute && btn.getAttribute('aria-expanded')) || '').toLowerCase();
      const currentlyOpen = pressed === 'true' || expandedAttr === 'true';

      if (currentlyOpen) {
        // Closing Description/Comments/Ask: never preempt-minimize / never userMinimize.
        // Only recheck occupancy; ignore brief post-close panel_video_overlap.
        markIgnorePanelVideoOverlap(PANEL_VIDEO_OVERLAP_IGNORE_MS);
        setTimeout(() => evaluateRightRailOccupancyNow(true), 0);
        setTimeout(() => evaluateRightRailOccupancyNow(true), 120);
        setTimeout(() => evaluateRightRailOccupancyNow(true), 350);
        setTimeout(() => evaluateRightRailOccupancyNow(true), 600);
        return;
      }

      // Opening: preempt via controller only (never minimized_manual).
      preemptMinimizeForOpeningRail();
      setTimeout(() => evaluateRightRailOccupancyNow(true), 0);
      setTimeout(() => evaluateRightRailOccupancyNow(true), 80);
    } catch (_) {}
  }

  function onRightRailRecheck() {
    setTimeout(() => evaluateRightRailOccupancyNow(true), 0);
    setTimeout(() => evaluateRightRailOccupancyNow(true), 120);
  }

  function onRightRailUserToggle(event) {
    // Only explicit youtulong UI (resize/minimize icon) may set minimized_manual.
    // Occupancy-driven React i1 sync must NOT dispatch here (or must lack source).
    if (!isRightRailAutoMinimizeEnabled()) return;
    const detail = (event && event.detail) || {};
    if (detail.source !== 'youtulong-ui') return;
    if (detail.reason === 'occupancy' || detail.reason === 'native-side-rail') return;
    const runtime = getSourceCachePageRuntimeSync();
    if (runtime) _rightRailRuntimeHelpers = runtime;
    const controller = ensureRightRailController(runtime);
    if (!controller) return;
    const expanded = !!detail.expanded;
    if (expanded && controller.userExpand) controller.userExpand();
    else if (!expanded && controller.userMinimize) controller.userMinimize();
  }

  function initRightRailOccupancyWatcher() {
    try {
      window.removeEventListener('glarity:right-rail-user-toggle', onRightRailUserToggle);
      window.addEventListener('glarity:right-rail-user-toggle', onRightRailUserToggle);
      document.removeEventListener('click', onPotentialNativeSummaryClick, true);
      document.addEventListener('click', onPotentialNativeSummaryClick, true);
      document.removeEventListener('click', onPlaylistCloseRecheck, true);
      document.addEventListener('click', onPlaylistCloseRecheck, true);
      window.removeEventListener('glarity:right-rail-occupancy-recheck', onRightRailRecheck);
      window.addEventListener('glarity:right-rail-occupancy-recheck', onRightRailRecheck);
    } catch (_) {}

    if (!/youtube\.com\/watch/.test(location.href)) return;
    if (!isRightRailAutoMinimizeEnabled()) return;

    // Prefer source helpers when available.
    loadSourceCachePageRuntime().then((runtime) => {
      if (runtime) _rightRailRuntimeHelpers = runtime;
      ensureRightRailController(runtime);
      evaluateRightRailOccupancyNow();
    });

    evaluateRightRailOccupancyNow();

    if (_rightRailOb) {
      try { _rightRailOb.disconnect(); } catch (_) {}
      _rightRailOb = null;
    }

    const root = document.documentElement || document.body;
    if (!root || typeof MutationObserver === 'undefined') return;

    let debounceTimer = null;
    _rightRailOb = new MutationObserver((mutations) => {
      // Fix-3: never force re-eval just because youtulong class/DOM changed
      // (self-trigger expand↔min race). Only YouTube rail signals matter.
      // Live chat message spam is interior-only; skip those re-evals to avoid thrash.
      let railOpening = false;
      let forceRecheck = false;
      try {
        if (isLiveChatInteriorOnlyMutations(mutations)) return;
      } catch (_) {}
      try {
        const openSignal = looksLikeRightRailOpening(mutations);
        railOpening = openSignal === true;
        forceRecheck = openSignal === 'recheck' || openSignal === true;
        // Side-rail toggle / live-chat close: recheck; ignore brief panel_video_overlap.
        if (openSignal === 'recheck') {
          try { markIgnorePanelVideoOverlap(PANEL_VIDEO_OVERLAP_IGNORE_MS); } catch (_) {}
        }
      } catch (_) {}

      // Collapse immediately only when occupancy is confirmed (not merely because panel nodes exist).
      if (railOpening) {
        try { preemptMinimizeForOpeningRail(); } catch (_) {}
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      const delay = forceRecheck ? 0 : 50;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        evaluateRightRailOccupancyNow(forceRecheck);
      }, delay);
    });
    _rightRailOb.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['visibility', 'target-id', 'hidden', 'class', 'engagement-panel', 'panel-open', 'panels-open', 'panel-id', 'has-panel', 'collapsed', 'engagement-panel-visibility', 'panel-visibility', 'aria-pressed', 'aria-expanded'],
    });
  }

  // SPA 导航时重新触发
  window.addEventListener('yt-navigate-finish', () => {
    const currentVideoId = getCurrentVideoId(window.GlarityCache, window.location.href);
    resetPageSessionForVideo(currentVideoId);
    setTimeout(initSyncPanelHeight, 500); // 稍等面板注入完成
    setTimeout(() => {
      try {
        if (_rightRailController && _rightRailController.reset) _rightRailController.reset();
      } catch (_) {}
      initRightRailOccupancyWatcher();
      evaluateRightRailOccupancyNow();
    }, 550);
  });

  /* ─── 入口 ─── */
  function main() {
    resetPageSessionForVideo(getCurrentVideoId(window.GlarityCache, window.location.href));
    injectBubbleStyle();
    interceptConnect();
    listenBgMessages();

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        watchForToolbar();
        initSyncPanelHeight();
        initRightRailOccupancyWatcher();
      });
    } else {
      watchForToolbar();
      initSyncPanelHeight();
      initRightRailOccupancyWatcher();
    }
  }

  main();
})();
