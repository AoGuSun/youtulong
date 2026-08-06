(function () {
  'use strict';

  const PANEL_ID = 'glarity-subtitle-diag-inline';
  const RETRY_NOTICE_ID = 'glarity-subtitle-retry-notice';
  const STYLE_ID = 'glarity-subtitle-diag-inline-style';
  const SETTINGS_TTL_MS = 1500;
  const SYNC_DELAY_MS = 600;
  const POLL_INTERVAL_MS = 1500;

  const ATTEMPT_LABELS = {
    not_invoked: '未参与',
    started: '进行中',
    success: '成功',
    failed: '失败',
    timeout: '超时',
    skipped_after_winner: '获胜后跳过',
  };

  const RESOLUTION_LABELS = {
    success: '成功',
    no_subtitle: '无字幕',
    failed: '失败',
    late_success_after_fail: '先失败后晚到成功',
  };
  const STANDARD_STATUS_LABELS = {
    probing: '进行中',
    pending: '进行中',
    success: '成功',
    no_subtitle: '无字幕',
    skipped_no_subtitle: '因无字幕跳过',
    failed: '失败',
  };

  const WINNER_LABELS = {
    A: 'Path A',
    B: 'Path B',
    C: 'Path C',
    Qo0: 'Qo0',
    gSC: 'gSC',
    none: '无',
  };

  const RISK_LABELS = {
    wrong_video: '疑似串视频覆盖',
    spa_timing: '疑似 SPA 时序问题',
    network_instability: '疑似网络/请求不稳定',
    early_fail: '疑似过早失败判定',
  };

  const PATHS = [
    ['Path A', 'pathA', 'pathAAttemptState'],
    ['Path B', 'pathB', 'pathBAttemptState'],
    ['Path C', 'pathC', 'pathCAttemptState'],
    ['Qo0', 'qo0', 'qo0AttemptState'],
    ['gSC', 'gsc', 'gscAttemptState'],
  ];

  let settingsCache = { value: false, checkedAt: 0 };
  let lastRenderKey = '';
  let copyFeedbackTimer = null;

  function isYoutubeHost() {
    try {
      return /(^|\.)youtube\.com$/i.test(window.location.hostname);
    } catch (_) {
      return false;
    }
  }

  function isYoutubeWatch() {
    try {
      const url = new URL(window.location.href);
      return isYoutubeHost() && url.pathname === '/watch' && !!url.searchParams.get('v');
    } catch (_) {
      return false;
    }
  }

  function getVideoId() {
    try {
      return new URL(window.location.href).searchParams.get('v') || '';
    } catch (_) {
      return '';
    }
  }

  function ensureStyle() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = [
      '#' + PANEL_ID + '{margin-top:12px;border:1px solid #ececec;border-radius:12px;background:#fff;overflow:hidden;font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#222;box-shadow:0 1px 2px rgba(0,0,0,.03);}',
      '#' + PANEL_ID + ' summary{cursor:pointer;list-style:none;padding:12px 14px;background:#fafafa;font-weight:600;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;}',
      '#' + PANEL_ID + ' summary::-webkit-details-marker{display:none;}',
      '#' + PANEL_ID + ' .gsdi-summary-title{justify-self:start;}',
      '#' + PANEL_ID + ' .gsdi-summary-status{justify-self:center;transform:translateX(8px);}',
      '#' + PANEL_ID + ' .gsdi-summary-actions{justify-self:end;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:1px solid #e6e6e6;border-radius:8px;background:#fff;color:#7a7a7a;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease,box-shadow .15s ease;}',
      '#' + PANEL_ID + ' .gsdi-summary-actions:hover{background:#f6f6f6;border-color:#d6d6d6;color:#444;}',
      '#' + PANEL_ID + ' .gsdi-summary-actions:focus-visible{outline:none;box-shadow:0 0 0 2px rgba(24,144,255,.18);border-color:#91caff;}',
      '#' + PANEL_ID + ' .gsdi-summary-actions[data-copy-state="copied"]{border-color:#b7eb8f;background:#f6ffed;color:#389e0d;}',
      '#' + PANEL_ID + ' .gsdi-summary-actions[data-copy-state="failed"]{border-color:#ffccc7;background:#fff2f0;color:#cf1322;}',
      '#' + PANEL_ID + ' .gsdi-copy-icon{width:16px;height:16px;display:block;stroke:currentColor;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.5;}',
      '#' + PANEL_ID + ' .gsdi-body{padding:12px 14px;border-top:1px solid #f0f0f0;display:flex;flex-direction:column;gap:12px;}',
      '#' + PANEL_ID + ' .gsdi-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;}',
      '#' + PANEL_ID + ' .gsdi-kv-item{border:1px solid #f3f3f3;border-radius:8px;padding:8px 10px;background:#fcfcfc;}',
      '#' + PANEL_ID + ' .gsdi-kv-label{font-size:12px;color:#888;margin-bottom:4px;}',
      '#' + PANEL_ID + ' .gsdi-kv-value{font-size:13px;color:#222;word-break:break-word;}',
      '#' + PANEL_ID + ' .gsdi-table{display:grid;grid-template-columns:minmax(72px,auto) minmax(110px,auto) 1fr;gap:6px 10px;align-items:center;}',
      '#' + PANEL_ID + ' .gsdi-head{font-size:12px;color:#888;font-weight:600;}',
      '#' + PANEL_ID + ' .gsdi-row{padding-top:6px;border-top:1px solid #f5f5f5;}',
      '#' + PANEL_ID + ' .gsdi-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#f5f5f5;color:#555;font-size:12px;}',
      '#' + PANEL_ID + ' .gsdi-pill.info{background:#e6f4ff;color:#1677ff;}',
      '#' + PANEL_ID + ' .gsdi-pill.ok{background:#f6ffed;color:#389e0d;}',
      '#' + PANEL_ID + ' .gsdi-pill.err{background:#fff2f0;color:#cf1322;}',
      '#' + PANEL_ID + ' .gsdi-pill.warn{background:#fffbe6;color:#d48806;}',
      '#' + PANEL_ID + ' .gsdi-inline{display:flex;flex-wrap:wrap;gap:8px;}',
      '#' + PANEL_ID + ' .gsdi-empty{font-size:12px;color:#8c8c8c;}',
      '#' + PANEL_ID + ' .gsdi-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}',
    ].join('');
  }

  function makeEl(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([key, value]) => {
        if (key === 'text') el.textContent = value;
        else if (key === 'className') el.className = value;
        else if (value != null) el.setAttribute(key, value);
      });
    }
    for (let i = 2; i < arguments.length; i += 1) {
      const child = arguments[i];
      if (child == null) continue;
      el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return el;
  }

  function formatWinner(value) {
    return WINNER_LABELS[value] || value || '无';
  }

  function formatResolution(value) {
    return RESOLUTION_LABELS[value] || value || '-';
  }

  function formatStandardStatus(value) {
    return STANDARD_STATUS_LABELS[value] || value || '-';
  }

  function buildOutcomeBadge(diag) {
    const subtitleStatus = diag && diag.subtitleStatus ? diag.subtitleStatus : '';
    const summaryStatus = diag && diag.summaryStatus ? diag.summaryStatus : '';
    const finalDecision = diag && diag.finalDecision ? diag.finalDecision : '';
    const noSubtitle = !!(diag && diag.noSubtitle);
    if (subtitleStatus === 'no_subtitle' || finalDecision === 'no-subtitle' || noSubtitle || summaryStatus === 'skipped_no_subtitle') return { text: '无字幕', type: 'warn' };
    if (summaryStatus === 'success') return { text: '摘要成功', type: 'ok' };
    if (subtitleStatus === 'success' && summaryStatus === 'failed') return { text: '字幕成功 / 摘要失败', type: 'err' };
    if (subtitleStatus === 'success') return { text: '字幕已就绪', type: 'info' };
    if (subtitleStatus === 'probing' || summaryStatus === 'pending') return { text: '进行中', type: 'warn' };
    if (subtitleStatus === 'failed') return { text: '字幕失败', type: 'err' };
    return { text: formatResolution(diag && (diag.resolutionType || diag.finalDecision)), type: 'warn' };
  }

  function formatAttempt(value) {
    return ATTEMPT_LABELS[value] || value || '-';
  }

  function formatRisks(riskTags) {
    const tags = Array.isArray(riskTags) ? riskTags.filter(Boolean) : [];
    return tags.length ? tags.map((tag) => RISK_LABELS[tag] || tag) : [];
  }

  function formatPanelDuration(durationMs) {
    const duration = Number(durationMs) || 0;
    if (!duration) return '-';
    const seconds = duration / 1000;
    const secondsText = seconds < 10 ? seconds.toFixed(1).replace(/\.0$/, '') : String(Math.round(seconds));
    return secondsText + 's';
  }

  function derivePanelTimingDuration(start, end, fallback) {
    const fallbackValue = Number(fallback) || 0;
    if (fallbackValue > 0) return fallbackValue;
    const startMs = Number(start) || 0;
    const endMs = Number(end) || 0;
    if (startMs > 0 && endMs >= startMs) return endMs - startMs;
    return 0;
  }

  function formatSummaryFetchDuration(diag) {
    const timing = diag && diag.timing && typeof diag.timing === 'object' ? diag.timing : null;
    if (!timing) return '-';
    const candidates = [
      derivePanelTimingDuration(timing.sessionStartedAt, timing.summaryFirstVisibleAt, timing.openToSummaryFirstVisibleMs),
      derivePanelTimingDuration(timing.summaryRequestStartedAt, timing.summaryFirstVisibleAt, timing.summaryFirstVisibleMs),
      derivePanelTimingDuration(timing.sessionStartedAt, timing.summaryCompletedAt, timing.openToSummaryDoneMs),
      derivePanelTimingDuration(timing.summaryRequestStartedAt, timing.summaryCompletedAt, timing.summaryDoneMs),
      Number(diag && diag.durationMs) || 0,
    ];
    for (const candidate of candidates) {
      const value = Number(candidate) || 0;
      if (value > 0) return formatPanelDuration(value);
    }
    return '-';
  }

  function formatFailureReasons(reasons) {
    const list = Array.isArray(reasons) ? reasons.filter(Boolean) : [];
    return list.length ? list.join(' / ') : '-';
  }

  function formatTrackSummary(diag) {
    if (!diag) return '-';
    const kind = diag.trackKindUsed || '-';
    const lang = diag.trackLanguageUsed || '-';
    return `${kind} / ${lang}`;
  }

  function formatBodySummary(diag) {
    if (!diag) return '-';
    const used = diag.bodyFormatUsed || '-';
    const tried = Array.isArray(diag.bodyFormatsTried) && diag.bodyFormatsTried.length
      ? diag.bodyFormatsTried.join(' -> ')
      : '-';
    return `${used}（${tried}）`;
  }

  function formatClientSummary(diag) {
    if (!diag) return '-';
    const used = diag.innerTubeClientUsed || '-';
    const tried = Array.isArray(diag.innerTubeClientsTried) && diag.innerTubeClientsTried.length
      ? diag.innerTubeClientsTried.join(' -> ')
      : '-';
    return `${used}（${tried}）`;
  }

  function formatDiagCopyValue(value) {
    if (value == null || value === '') return '-';
    if (Array.isArray(value)) return value.length ? value.join(' / ') : '-';
    if (typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch (_) {
        return String(value);
      }
    }
    return String(value);
  }

  function formatDiagCopyText(diag) {
    if (!diag) return '';
    const outcome = buildOutcomeBadge(diag);
    const timing = diag && diag.timing && typeof diag.timing === 'object' ? diag.timing : {};
    const timingKeys = Object.keys(timing).sort();
    const lines = [
      '【基本】',
      `videoId: ${formatDiagCopyValue(diag.videoId)}`,
      `recordId: ${formatDiagCopyValue(diag.id)}`,
      `timestamp: ${formatDiagCopyValue(diag.timestamp)}`,
      `updatedAt: ${formatDiagCopyValue(diag.updatedAt)}`,
      '',
      '【结果】',
      `outcome: ${outcome.text}`,
      `subtitleStatus: ${formatStandardStatus(diag.subtitleStatus)}`,
      `summaryStatus: ${formatStandardStatus(diag.summaryStatus)}`,
      `summaryType: ${formatDiagCopyValue(diag.summaryType)}`,
      `winningPath: ${formatWinner(diag.winningPath)}`,
      `finalDecision: ${formatDiagCopyValue(diag.finalDecision)}`,
      `resolutionType: ${formatDiagCopyValue(diag.resolutionType)}`,
      `durationMs: ${formatDiagCopyValue(diag.durationMs)}`,
      '',
      '【来源】',
      `subtitleSource: ${formatDiagCopyValue(diag.subtitleSource)}`,
      `summarySource: ${formatDiagCopyValue(diag.summarySource)}`,
      `promptHash: ${formatDiagCopyValue(diag.promptHash)}`,
      `bodySummary: ${formatBodySummary(diag)}`,
      `clientSummary: ${formatClientSummary(diag)}`,
      `trackSummary: ${formatTrackSummary(diag)}`,
      `htmlFallback: ${diag.htmlFallbackUsed ? (diag.htmlFallbackStage || '已使用') : '未使用'}`,
      '',
      '【路径】',
      ...PATHS.map(([label, statusKey, attemptKey]) => `${label}: status=${formatDiagCopyValue(diag[statusKey] || '-')} | attempt=${formatAttempt(diag[attemptKey] || 'not_invoked')}`),
      '',
      '【时序】',
      ...(timingKeys.length
        ? timingKeys.map((key) => `timing.${key}: ${formatDiagCopyValue(timing[key])}`)
        : ['timing: -']),
      '',
      '【风险与失败】',
      `riskTags: ${formatDiagCopyValue(formatRisks(diag.riskTags))}`,
      `failureReasons: ${formatFailureReasons(diag.failureReasons)}`,
    ];
    return lines.join('\n');
  }

  async function copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}

    let textarea = null;
    try {
      textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'readonly');
      textarea.style.position = 'fixed';
      textarea.style.top = '0';
      textarea.style.left = '-9999px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      return !!document.execCommand('copy');
    } catch (_) {
      return false;
    } finally {
      if (textarea) textarea.remove();
    }
  }

  function createCopyIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'gsdi-copy-icon');
    const back = document.createElementNS(ns, 'rect');
    back.setAttribute('x', '3');
    back.setAttribute('y', '5');
    back.setAttribute('width', '8');
    back.setAttribute('height', '8');
    back.setAttribute('rx', '1.75');
    const front = document.createElementNS(ns, 'rect');
    front.setAttribute('x', '6');
    front.setAttribute('y', '2');
    front.setAttribute('width', '8');
    front.setAttribute('height', '8');
    front.setAttribute('rx', '1.75');
    svg.appendChild(back);
    svg.appendChild(front);
    return svg;
  }

  function setCopyButtonState(button, state) {
    if (!button) return;
    const label = state === 'copied' ? '已复制' : state === 'failed' ? '复制失败' : '复制诊断';
    button.dataset.copyState = state;
    button.title = label;
    button.setAttribute('aria-label', label);
    if (copyFeedbackTimer) {
      window.clearTimeout(copyFeedbackTimer);
      copyFeedbackTimer = null;
    }
    if (state !== 'idle') {
      copyFeedbackTimer = window.setTimeout(() => {
        button.dataset.copyState = 'idle';
        button.title = '复制诊断';
        button.setAttribute('aria-label', '复制诊断');
      }, 1200);
    }
  }

  function createCopyButton(diag) {
    const button = makeEl('button', { className: 'gsdi-summary-actions', type: 'button', title: '复制诊断', 'aria-label': '复制诊断' });
    button.dataset.copyState = 'idle';
    button.appendChild(createCopyIcon());
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const copied = await copyTextToClipboard(formatDiagCopyText(diag));
      setCopyButtonState(button, copied ? 'copied' : 'failed');
    });
    return button;
  }

  function pill(text, type) {
    return makeEl('span', { className: 'gsdi-pill' + (type ? ' ' + type : ''), text: text });
  }

  function pillForAttempt(attemptState) {
    if (attemptState === 'success') return pill(formatAttempt(attemptState), 'ok');
    if (attemptState === 'failed' || attemptState === 'timeout') return pill(formatAttempt(attemptState), 'err');
    if (attemptState === 'skipped_after_winner') return pill(formatAttempt(attemptState), 'warn');
    return pill(formatAttempt(attemptState));
  }

  async function isDevModeEnabled() {
    if (Date.now() - settingsCache.checkedAt < SETTINGS_TTL_MS) return settingsCache.value;
    try {
      const settings = await window.GlarityCache.getSubtitleDiagSettings();
      settingsCache = { value: !!(settings && settings.devModeEnabled), checkedAt: Date.now() };
      return settingsCache.value;
    } catch (_) {
      settingsCache = { value: false, checkedAt: Date.now() };
      return false;
    }
  }

  function removePanel() {
    const panel = document.getElementById(PANEL_ID);
    if (panel) panel.remove();
    lastRenderKey = '';
  }

  function removeRetryNotice() {
    const notice = document.getElementById(RETRY_NOTICE_ID);
    if (notice) notice.remove();
  }

  function readLiveDiag(videoId) {
    if (!videoId) return null;
    try {
      return JSON.parse(localStorage.getItem('__glaritySubtitleDiag__:' + videoId) || 'null');
    } catch (_) {
      return null;
    }
  }

  function buildPathTable(diag) {
    const wrap = makeEl('div', { className: 'gsdi-table' });
    wrap.appendChild(makeEl('div', { className: 'gsdi-head', text: '路径' }));
    wrap.appendChild(makeEl('div', { className: 'gsdi-head', text: '状态' }));
    wrap.appendChild(makeEl('div', { className: 'gsdi-head', text: 'Attempt' }));

    PATHS.forEach(([label, statusKey, attemptKey]) => {
      wrap.appendChild(makeEl('div', { className: 'gsdi-row', text: label }));
      wrap.appendChild(makeEl('div', { className: 'gsdi-row gsdi-mono', text: diag[statusKey] || '-' }));
      const cell = makeEl('div', { className: 'gsdi-row' });
      cell.appendChild(pillForAttempt(diag[attemptKey] || 'not_invoked'));
      wrap.appendChild(cell);
    });

    return wrap;
  }

  function isPanelRendered(panel) {
    return Boolean(panel && panel.querySelector('summary') && panel.querySelector('.gsdi-body'));
  }

  function renderPanel(panel, diag) {
    const renderKey = [
      diag.id,
      diag.timestamp,
      diag.updatedAt || diag.timestamp,
      diag.subtitleStatus,
      diag.summaryStatus,
      diag.summaryType,
      diag.promptHash,
      diag.finalDecision,
      diag.resolutionType,
    ].join(':');
    if (panel.dataset.renderKey === renderKey && isPanelRendered(panel)) return;
    panel.dataset.renderKey = renderKey;
    panel.innerHTML = '';
    const outcome = buildOutcomeBadge(diag);
    const outcomePill = pill(outcome.text, outcome.type);
    outcomePill.classList.add('gsdi-summary-status');
    const copyButton = createCopyButton(diag);

    const summary = makeEl(
      'summary',
      null,
      makeEl('span', { className: 'gsdi-summary-title', text: '本次抓取诊断' }),
      outcomePill,
      copyButton
    );

    const body = makeEl('div', { className: 'gsdi-body' });
    const kv = makeEl('div', { className: 'gsdi-kv' },
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '当前视频' }),
        makeEl('div', { className: 'gsdi-kv-value gsdi-mono', text: diag.videoId || '-' })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '获胜路径' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatWinner(diag.winningPath) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '最终结果' }),
        makeEl('div', { className: 'gsdi-kv-value', text: outcome.text })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '字幕状态' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatStandardStatus(diag.subtitleStatus) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '摘要状态' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatStandardStatus(diag.summaryStatus) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '字幕来源' }),
        makeEl('div', { className: 'gsdi-kv-value gsdi-mono', text: diag.subtitleSource || '-' })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '摘要来源' }),
        makeEl('div', { className: 'gsdi-kv-value gsdi-mono', text: diag.summarySource || '-' })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '摘要类型' }),
        makeEl('div', { className: 'gsdi-kv-value gsdi-mono', text: diag.summaryType || '-' })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '本摘要获取时间' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatSummaryFetchDuration(diag) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '耗时' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatPanelDuration(diag.durationMs) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '正文格式' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatBodySummary(diag) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: 'InnerTube 客户端' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatClientSummary(diag) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: '轨道类型 / 语言' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatTrackSummary(diag) })
      ),
      makeEl('div', { className: 'gsdi-kv-item' },
        makeEl('div', { className: 'gsdi-kv-label', text: 'HTML 结构兜底' }),
        makeEl('div', { className: 'gsdi-kv-value', text: diag.htmlFallbackUsed ? (diag.htmlFallbackStage || '已使用') : '未使用' })
      )
    );
    body.appendChild(kv);
    body.appendChild(buildPathTable(diag));

    const risks = formatRisks(diag.riskTags);
    body.appendChild(
      makeEl('div', null,
        makeEl('div', { className: 'gsdi-kv-label', text: '风险标签' }),
        risks.length
          ? makeEl('div', { className: 'gsdi-inline' }, risks.map((risk) => pill(risk, 'warn')))
          : makeEl('div', { className: 'gsdi-empty', text: '暂无风险标签' })
      )
    );

    body.appendChild(
      makeEl('div', null,
        makeEl('div', { className: 'gsdi-kv-label', text: '失败原因' }),
        makeEl('div', { className: 'gsdi-kv-value', text: formatFailureReasons(diag.failureReasons) })
      )
    );

    panel.appendChild(summary);
    panel.appendChild(body);
  }

  async function syncInlineDiag() {
    if (!window.GlarityCache || typeof window.GlarityCache.getSubtitleDiagSettings !== 'function') return;
    if (!isYoutubeWatch()) {
      removePanel();
      removeRetryNotice();
      return;
    }

    const section = document.querySelector('section.glarity--custom__summary');
    if (!section || !section.parentNode) {
      removePanel();
      removeRetryNotice();
      return;
    }

    const videoId = getVideoId();
    if (!videoId) {
      removePanel();
      removeRetryNotice();
      return;
    }

    ensureStyle();
    const liveDiag = readLiveDiag(videoId);

    const enabled = await isDevModeEnabled();
    if (!enabled) {
      removePanel();
      return;
    }

    let diag = null;
    try {
      diag = await window.GlarityCache.getLatestSubtitleDiagRecord(videoId, { limit: 500 });
    } catch (_) {
      diag = null;
    }

    if (!diag && liveDiag) {
      diag = liveDiag;
    } else if (diag && liveDiag && (Number(liveDiag.updatedAt) || 0) > (Number(diag.updatedAt || diag.timestamp) || 0)) {
      diag = { ...diag, ...liveDiag };
    }

    if (!diag) {
      removePanel();
      return;
    }
    let panel = document.getElementById(PANEL_ID);
    if (!panel) {
      panel = document.createElement('details');
      panel.id = PANEL_ID;
      panel.open = false;
    }

    if (panel.previousElementSibling !== section || panel.parentNode !== section.parentNode) {
      panel.remove();
      section.parentNode.insertBefore(panel, section.nextSibling);
    }

    const renderKey = [
      videoId,
      diag.id,
      diag.timestamp,
      diag.updatedAt || diag.timestamp,
      diag.subtitleStatus,
      diag.summaryStatus,
      diag.winningPath,
      diag.resolutionType,
      diag.finalDecision,
    ].join(':');
    if (lastRenderKey !== renderKey || !panel.dataset.renderKey || !isPanelRendered(panel)) {
      lastRenderKey = renderKey;
      renderPanel(panel, diag);
    }
  }

  function scheduleSync(delay) {
    window.setTimeout(syncInlineDiag, typeof delay === 'number' ? delay : SYNC_DELAY_MS);
  }

  if (isYoutubeHost()) {
    window.addEventListener('yt-navigate-finish', function () { scheduleSync(SYNC_DELAY_MS); });
    window.addEventListener('yt-page-data-updated', function () { scheduleSync(SYNC_DELAY_MS); });
    window.addEventListener('popstate', function () { scheduleSync(SYNC_DELAY_MS); });
    window.addEventListener('hashchange', function () { scheduleSync(SYNC_DELAY_MS); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') scheduleSync(300);
    });

    window.setInterval(syncInlineDiag, POLL_INTERVAL_MS);
    scheduleSync(1200);
  }
})();
