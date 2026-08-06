(function () {
  'use strict';

  const LIMIT_OPTIONS = [100, 200, 500];
  const RECENT_ELIGIBLE_UI_LIMIT = 100;
  const RECENT_SUMMARY_SUCCESS_UI_LIMIT = 30;
  const RECENT_TIMING_30_UI_LIMIT = 30;
  const RECENT_TIMING_100_UI_LIMIT = 100;
  const PATH_ORDER = [
    ['pathA', 'Path A /api/timedtext'],
    ['pathC', 'Path C youtubei/player'],
    ['qo0', 'Qo0 字幕轨道判断'],
    ['gsc', 'gSC 本地字幕命中'],
  ];
  const SCENE_ORDER = [
    'home_to_watch',
    'search_to_watch',
    'channel_to_watch',
    'watch_to_watch',
    'direct_watch',
    'other_to_watch',
  ];
  const SCENE_LABELS = {
    home_to_watch: '首页 → 视频页',
    search_to_watch: '搜索页 → 视频页',
    channel_to_watch: '频道页 → 视频页',
    watch_to_watch: '侧边推荐视频',
    direct_watch: '直接打开视频页',
    other_to_watch: '其他页面 → 视频页',
  };
  const RISK_LABELS = {
    wrong_video: '疑似串视频覆盖',
    spa_timing: '疑似 SPA 时序问题',
    network_instability: '疑似网络/请求不稳定',
    early_fail: '疑似过早失败判定',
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
    skipped_manual: '手动未生成',
    skipped_no_subtitle: '因无字幕跳过',
    failed: '失败',
  };
  const HEALTH_ISSUE_LABELS = {
    records_empty_with_nonzero_aggregate: '累计统计已有数据，但最近样本记录为空',
    recent_zero_with_empty_records: '最近样本记录为空，最近样本统计为 0',
    recent_aggregate_record_mismatch: '最近样本统计与样本记录条数不一致',
  };

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
        else if (key === 'class') el.className = value;
        else if (key === 'text') el.textContent = value;
        else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
        else if (value !== false && value != null) el.setAttribute(key, value === true ? '' : value);
      }
    }
    for (const child of children.flat()) {
      if (child == null) continue;
      el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return el;
  }

  function injectStyle() {
    if (document.getElementById('glarity-subtitle-diag-style')) return;
    const style = document.createElement('style');
    style.id = 'glarity-subtitle-diag-style';
    style.textContent = `
      .gsd-panel{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:14px;color:#1f1f1f;display:flex;flex-direction:column;gap:16px;}
      .gsd-section{border:1px solid #e8e8e8;border-radius:10px;background:#fff;overflow:hidden;}
      .gsd-header{padding:12px 16px;background:#fafafa;border-bottom:1px solid #f0f0f0;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:12px;}
      .gsd-header-title{display:inline-flex;align-items:center;gap:8px;min-width:0;}
      .gsd-body{padding:16px;display:flex;flex-direction:column;gap:16px;}
      .gsd-note{font-size:12px;color:#888;}
      .gsd-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;}
      .gsd-card{border:1px solid #f0f0f0;border-radius:10px;padding:14px 16px;background:linear-gradient(180deg,#fff 0%,#fafcff 100%);}
      .gsd-card-label{font-size:12px;color:#666;margin-bottom:6px;}
      .gsd-card-value{font-size:24px;line-height:1.1;font-weight:700;color:#1677ff;}
      .gsd-card-value.neutral{color:#1f1f1f;}
      .gsd-card-sub{margin-top:6px;font-size:12px;color:#888;}
      .gsd-grid-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;}
      .gsd-table-wrap{overflow:auto;border:1px solid #f0f0f0;border-radius:8px;}
      .gsd-table{width:100%;border-collapse:collapse;font-size:13px;background:#fff;}
      .gsd-table th{background:#fafafa;text-align:left;font-weight:600;padding:10px 12px;border-bottom:1px solid #f0f0f0;white-space:nowrap;}
      .gsd-table td{padding:9px 12px;border-bottom:1px solid #f5f5f5;vertical-align:top;}
      .gsd-table tr:last-child td{border-bottom:none;}
      .gsd-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:12px;background:#f5f5f5;color:#555;}
      .gsd-pill.ok{background:#f6ffed;color:#389e0d;}
      .gsd-pill.err{background:#fff2f0;color:#cf1322;}
      .gsd-pill.warn{background:#fffbe6;color:#d48806;}
      .gsd-inline{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
      .gsd-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;}
      .gsd-btn{border:1px solid #d9d9d9;background:#fff;color:#333;border-radius:8px;padding:6px 14px;font-size:13px;cursor:pointer;transition:all .2s;}
      .gsd-btn.compact{padding:4px 10px;font-size:12px;border-radius:7px;}
      .gsd-btn:hover{border-color:#1677ff;color:#1677ff;}
      .gsd-btn.primary{background:#1677ff;border-color:#1677ff;color:#fff;}
      .gsd-btn.primary:hover{background:#4096ff;border-color:#4096ff;color:#fff;}
      .gsd-btn.danger{border-color:#ff4d4f;color:#cf1322;}
      .gsd-btn.danger:hover{background:#fff1f0;}
      .gsd-select{height:32px;border:1px solid #d9d9d9;border-radius:8px;padding:0 10px;background:#fff;font-size:13px;}
      .gsd-muted{color:#8c8c8c;}
      .gsd-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;}
      .gsd-kv-item{border:1px dashed #e8e8e8;border-radius:8px;padding:10px 12px;background:#fcfcfc;}
      .gsd-kv-label{font-size:12px;color:#888;margin-bottom:6px;}
      .gsd-kv-value{font-size:14px;color:#222;word-break:break-word;}
      .gsd-details{border:1px solid #f0f0f0;border-radius:10px;background:#fff;}
      .gsd-details summary{cursor:pointer;list-style:none;padding:12px 16px;font-weight:600;background:#fafafa;display:flex;align-items:center;justify-content:space-between;}
      .gsd-details summary::-webkit-details-marker{display:none;}
      .gsd-details-body{padding:16px;display:flex;flex-direction:column;gap:16px;border-top:1px solid #f0f0f0;}
      .gsd-empty{padding:18px;border:1px dashed #d9d9d9;border-radius:8px;color:#888;background:#fafafa;font-size:13px;}
      .gsd-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;}
      .glarity--dark .gsd-panel{color:#f5f7fa;}
      .glarity--dark .gsd-section{background:#151515;border-color:rgba(255,255,255,.14);}
      .glarity--dark .gsd-header{background:#1b1b1b;border-bottom-color:rgba(255,255,255,.12);}
      .glarity--dark .gsd-note,.glarity--dark .gsd-card-label,.glarity--dark .gsd-card-sub,.glarity--dark .gsd-muted,.glarity--dark .gsd-kv-label{color:#9aa4af;}
      .glarity--dark .gsd-card{background:#181818;border-color:rgba(255,255,255,.12);}
      .glarity--dark .gsd-card-value.neutral{color:#e8e8e8;}
      .glarity--dark .gsd-table-wrap{border-color:rgba(255,255,255,.12);}
      .glarity--dark .gsd-table{background:#151515;color:#e8e8e8;}
      .glarity--dark .gsd-table th{background:#1b1b1b;border-bottom-color:rgba(255,255,255,.12);}
      .glarity--dark .gsd-table td{border-bottom-color:rgba(255,255,255,.08);}
      .glarity--dark .gsd-details{background:#151515;border-color:rgba(255,255,255,.14);}
      .glarity--dark .gsd-details summary{background:#1b1b1b;color:#f5f7fa;}
      .glarity--dark .gsd-details-body{border-top-color:rgba(255,255,255,.12);}
      .glarity--dark .gsd-kv-item{background:#181818;border-color:rgba(255,255,255,.14);}
      .glarity--dark .gsd-kv-value{color:#e8e8e8;}
      .glarity--dark .gsd-empty{background:#181818;border-color:rgba(255,255,255,.16);color:#9aa4af;}
      .glarity--dark .gsd-btn{background:#1b1b1b;color:#e8e8e8;border-color:rgba(255,255,255,.18);}
      .glarity--dark .gsd-btn:hover{border-color:#4096ff;color:#9ac1fa;}
      .glarity--dark .gsd-btn.danger{color:#ff8f8f;border-color:rgba(255,143,143,.45);}
      .glarity--dark .gsd-btn.danger:hover{background:rgba(255,77,79,.12);}
      .glarity--dark .gsd-select{background:#1b1b1b;color:#f5f7fa;border-color:rgba(255,255,255,.18);}
      @media (max-width: 1120px){
        .gsd-overview{grid-template-columns:repeat(2,minmax(0,1fr));}
      }
      @media (max-width: 680px){
        .gsd-overview{grid-template-columns:1fr;}
      }
    `;
    document.head.appendChild(style);
  }

  function pct(num, den) {
    if (!den) return '0%';
    return ((num / den) * 100).toFixed(1) + '%';
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('zh-CN');
  }

  function fmtSeconds(ms) {
    const value = Number(ms);
    if (!Number.isFinite(value) || value < 0) return '—';
    return `${(value / 1000).toFixed(1)}s`;
  }

  function fmtDate(ts) {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('zh-CN', { hour12: false });
  }

  function fmtRatioPart(count, total) {
    if (!total) return fmtNum(count || 0);
    return `${fmtNum(count || 0)} / ${fmtNum(total || 0)}`;
  }

  function pill(text, type) {
    return h('span', { class: 'gsd-pill' + (type ? ' ' + type : '') }, text);
  }

  async function clearSubtitleDiagStats(cache, render) {
    const ok = window.confirm('确认清空字幕抓取诊断数据吗？此操作会清除累计统计和最近样本记录。');
    if (!ok) return;
    await cache.clearSubtitleDiagData();
    await render();
  }

  function createClearStatsButton(onClear, compact) {
    const clearBtn = h('button', { class: 'gsd-btn danger' + (compact ? ' compact' : '') }, '清空统计');
    clearBtn.addEventListener('click', onClear);
    return clearBtn;
  }

  function formatStandardStatus(value) {
    return STANDARD_STATUS_LABELS[value] || value || '-';
  }

  function formatPromptHash(value) {
    return value || '-';
  }

  function buildRecordStatusPills(record) {
    const subtitleStatus = record.subtitleStatus || '';
    const summaryStatus = record.summaryStatus || '';
    const items = [];
    const subtitleType = subtitleStatus === 'success' ? 'ok' : (subtitleStatus === 'failed' ? 'err' : 'warn');
    const summaryType = summaryStatus === 'success' ? 'ok' : (summaryStatus === 'failed' ? 'err' : 'warn');
    items.push(pill(`字幕：${formatStandardStatus(subtitleStatus)}`, subtitleType));
    items.push(pill(`摘要：${formatStandardStatus(summaryStatus)}`, summaryType));
    return h('div', { class: 'gsd-inline' }, items);
  }

  function makeTable(headers, rows) {
    return h(
      'div',
      { class: 'gsd-table-wrap' },
      h(
        'table',
        { class: 'gsd-table' },
        h('thead', null, h('tr', null, headers.map((header) => h('th', null, header)))),
        h(
          'tbody',
          null,
          rows.length
            ? rows.map((row) => h('tr', null, row.map((cell) => h('td', null, cell))))
            : [h('tr', null, h('td', { colspan: String(headers.length), class: 'gsd-muted' }, '暂无数据'))]
        )
      )
    );
  }

  async function loadData(cache) {
    const settings = await cache.getSubtitleDiagSettings();
    const sampleLimit = settings.sampleLimit || 200;
    const [aggregate, recentAggregate, recentEligibleAggregate, recentSummaryEligibleAggregate, recent30TimingAggregate, recent100TimingAggregate, records, health] = await Promise.all([
      cache.getSubtitleDiagAggregate(),
      cache.getRecentSubtitleDiagAggregate({ limit: sampleLimit }),
      cache.getRecentEligibleSubtitleDiagAggregate({ limit: RECENT_ELIGIBLE_UI_LIMIT, scanLimit: sampleLimit }),
      cache.getRecentEligibleSubtitleDiagAggregate({ limit: RECENT_SUMMARY_SUCCESS_UI_LIMIT, scanLimit: sampleLimit }),
      cache.getRecentSubtitleDiagTimingAggregate({ limit: RECENT_TIMING_30_UI_LIMIT, scanLimit: sampleLimit }),
      cache.getRecentSubtitleDiagTimingAggregate({ limit: RECENT_TIMING_100_UI_LIMIT, scanLimit: sampleLimit }),
      cache.getSubtitleDiagRecords({ limit: sampleLimit }),
      cache.getSubtitleDiagHealth ? cache.getSubtitleDiagHealth() : Promise.resolve(null),
    ]);
    return {
      settings: { sampleLimit, devModeEnabled: !!settings.devModeEnabled },
      aggregate,
      recentAggregate,
      recentEligibleAggregate,
      recentSummaryEligibleAggregate,
      recent30TimingAggregate,
      recent100TimingAggregate,
      records,
      health,
    };
  }

  function getEligibleTotal(entry) {
    if (!entry) return 0;
    if (entry.eligibleTotal !== undefined) return Number(entry.eligibleTotal) || 0;
    return Math.max(0, (Number(entry.total) || 0) - (Number(entry.noSubtitleTotal) || 0));
  }

  function getSummaryResolvedTotal(entry) {
    if (!entry) return 0;
    return (Number(entry.summarySuccess) || 0) + (Number(entry.summaryFail) || 0);
  }

  function buildTimingSpeedCard(label, metric) {
    const safeMetric = metric || {};
    const mainValue = safeMetric.hasEnoughSamples ? fmtSeconds(safeMetric.medianMs) : '—';
    const metaText = safeMetric.hasEnoughSamples
      ? `均值 ${fmtSeconds(safeMetric.averageMs)} · ${fmtNum(safeMetric.count)}条`
      : '样本不足 5 条';
    return h(
      'div',
      { class: 'gsd-card' },
      h('div', { class: 'gsd-card-label' }, label),
      h('div', { class: 'gsd-card-value' }, mainValue),
      h('div', { class: 'gsd-card-sub' }, '中位'),
      h('div', { class: 'gsd-note' }, metaText)
    );
  }

  function buildOverviewSection(recentEligibleAggregate, recentSummaryEligibleAggregate, health, recent30TimingAggregate, recent100TimingAggregate, onClearStats) {
    const recentEligibleTotal = getEligibleTotal(recentEligibleAggregate);
    const recentSummaryResolvedTotal = getSummaryResolvedTotal(recentSummaryEligibleAggregate);
    const recentSummary100ResolvedTotal = getSummaryResolvedTotal(recentEligibleAggregate);
    const healthBadge = health
      ? health.status === 'no_data'
        ? pill('暂无数据', 'warn')
        : pill(health.hasIssues ? '存在异常' : '状态正常', health.hasIssues ? 'err' : 'ok')
      : null;
    const healthIssueText = health && health.hasIssues
      ? (health.issues || []).map((issue) => HEALTH_ISSUE_LABELS[issue] || issue).join('；')
      : '';
    const cards = [
      ['最近30条摘要成功率', pct(recentSummaryEligibleAggregate.summarySuccess, recentSummaryResolvedTotal), `${fmtNum(recentSummaryEligibleAggregate.summarySuccess)} / ${fmtNum(recentSummaryResolvedTotal)}（最近 ${RECENT_SUMMARY_SUCCESS_UI_LIMIT} 条）`],
      ['摘要成功率', pct(recentEligibleAggregate.summarySuccess, recentSummary100ResolvedTotal), `${fmtNum(recentEligibleAggregate.summarySuccess)} / ${fmtNum(recentSummary100ResolvedTotal)}（最近 ${RECENT_ELIGIBLE_UI_LIMIT} 条）`],
      ['最近样本数', fmtNum(recentEligibleAggregate.total), `最近 ${RECENT_ELIGIBLE_UI_LIMIT} 个有字幕样本窗口`],
      ['字幕抓取率', pct(recentEligibleAggregate.subtitleSuccess, recentEligibleTotal), `最近${RECENT_ELIGIBLE_UI_LIMIT}条有字幕的视频`],
    ];
    const timingCards = [
      buildTimingSpeedCard('最近30字幕到达速度', recent30TimingAggregate && recent30TimingAggregate.subtitle),
      buildTimingSpeedCard('最近100字幕到达速度', recent100TimingAggregate && recent100TimingAggregate.subtitle),
      buildTimingSpeedCard('最近30摘要抵达速度', recent30TimingAggregate && recent30TimingAggregate.summaryFirstVisible),
      buildTimingSpeedCard('最近100摘要抵达速度', recent100TimingAggregate && recent100TimingAggregate.summaryFirstVisible),
    ];
    return h(
      'div',
      { class: 'gsd-section' },
      h('div', { class: 'gsd-header' }, h('div', { class: 'gsd-header-title' }, '总览', healthBadge), createClearStatsButton(onClearStats, true)),
      h(
        'div',
        { class: 'gsd-body' },
        h(
          'div',
          { class: 'gsd-overview' },
          cards.map(([label, value, sub]) =>
            h(
              'div',
              { class: 'gsd-card' },
              h('div', { class: 'gsd-card-label' }, label),
              h('div', { class: `gsd-card-value${label === '最近样本数' || label === '字幕抓取率' ? ' neutral' : ''}` }, value),
              h('div', { class: 'gsd-card-sub' }, sub)
            )
          ).concat(timingCards)
        ),
        healthIssueText ? h('div', { class: 'gsd-note' }, `自检提示：${healthIssueText}`) : null
      )
    );
  }

  function buildPathRows(stats) {
    return PATH_ORDER.map(([key, label]) => {
      const entry = (stats && stats[key]) || {};
      return [
        label,
        fmtNum(entry.attempted || 0),
        fmtNum(entry.success || 0),
        fmtNum(entry.fail || 0),
        fmtNum(entry.skipped || 0),
      ];
    });
  }

  function buildPathSection(recentEligibleAggregate) {
    return h(
      'div',
      { class: 'gsd-section' },
      h('div', { class: 'gsd-header' }, '路径统计', h('span', { class: 'gsd-note' }, `最近 ${RECENT_ELIGIBLE_UI_LIMIT} 个有字幕样本`)),
      h(
        'div',
        { class: 'gsd-body' },
        h('div', { class: 'gsd-note' }, '反映赛马机制下的实际参与表现，不等于独立能力排行'),
        makeTable(['路径', '参与次数', '竞速获胜', '失败次数', '被跳过次数'], buildPathRows(recentEligibleAggregate.pathStats))
      )
    );
  }

  function buildSceneSection(aggregate) {
    const rows = SCENE_ORDER.map((key) => {
      const entry = (aggregate.sceneStats && aggregate.sceneStats[key]) || {};
      const eligibleTotal = getEligibleTotal(entry);
      return [
        SCENE_LABELS[key] || key,
        fmtNum(entry.total || 0),
        fmtNum(eligibleTotal),
        fmtNum(entry.subtitleSuccess || 0),
        fmtNum(entry.subtitleFail || 0),
        pct(entry.subtitleSuccess || 0, eligibleTotal),
      ];
    });
    return h(
      'div',
      { class: 'gsd-section' },
      h('div', { class: 'gsd-header' }, '场景统计'),
      h('div', { class: 'gsd-body' }, makeTable(['场景', '总数', '可统计样本', '字幕成功', '字幕失败', '字幕成功率'], rows))
    );
  }

  function formatTrackSummary(record) {
    const lang = record.trackLanguageUsed || '-';
    const kind = record.trackKindUsed || '-';
    return `${kind} / ${lang}`;
  }

  function formatBodySummary(record) {
    const used = record.bodyFormatUsed || '-';
    const tried = Array.isArray(record.bodyFormatsTried) && record.bodyFormatsTried.length
      ? record.bodyFormatsTried.join(' -> ')
      : '-';
    return { used, tried };
  }

  function formatClientSummary(record) {
    const used = record.innerTubeClientUsed || '-';
    const tried = Array.isArray(record.innerTubeClientsTried) && record.innerTubeClientsTried.length
      ? record.innerTubeClientsTried.join(' -> ')
      : '-';
    return { used, tried };
  }

  function buildTimingSummary(record) {
    if (!record.timing) {
      return h('div', { class: 'gsd-muted' }, '速度分段：-');
    }
    const parts = [];
    if (record.timing.openToSubtitleMs != null) parts.push(`打开→字幕 ${fmtSeconds(record.timing.openToSubtitleMs)}`);
    if (record.timing.subtitleProbeMs != null) parts.push(`探测 ${fmtSeconds(record.timing.subtitleProbeMs)}`);
    if (record.timing.subtitleToSummaryStartMs != null) parts.push(`字幕→请求 ${fmtSeconds(record.timing.subtitleToSummaryStartMs)}`);
    if (record.timing.summaryFirstVisibleMs != null) parts.push(`请求→首达 ${fmtSeconds(record.timing.summaryFirstVisibleMs)}`);
    if (record.timing.openToSummaryFirstVisibleMs != null) parts.push(`打开→摘要 ${fmtSeconds(record.timing.openToSummaryFirstVisibleMs)}`);
    if (record.timing.openToSummaryDoneMs != null) parts.push(`打开→完成 ${fmtSeconds(record.timing.openToSummaryDoneMs)}`);
    return h('div', { class: 'gsd-muted' }, `速度分段：${parts.join(' / ') || '-'}`);
  }

  function buildRecordsSection(records) {
    const rows = records.map((record) => [
      h('div', { class: 'gsd-mono' }, fmtDate(record.timestamp)),
      h('div', { class: 'gsd-mono' }, record.videoId || '-'),
      SCENE_LABELS[record.entryType] || record.entryType || '-',
      h(
        'div',
        null,
        buildRecordStatusPills(record),
        record.summaryLoadKind === 'cache' ? h('div', { class: 'gsd-muted' }, '旧摘要') : null
      ),
      h(
        'div',
        null,
        h('div', { class: 'gsd-mono' }, `字幕来源：${record.subtitleSource || '-'}`),
        h('div', { class: 'gsd-muted' }, `摘要来源：${record.summarySource || '-'}`),
        h('div', { class: 'gsd-muted' }, `摘要类型：${record.summaryType || '-'}`),
        h('div', { class: 'gsd-muted gsd-mono' }, `Prompt Hash：${formatPromptHash(record.promptHash)}`)
      ),
      h(
        'div',
        null,
        h('div', { class: 'gsd-mono' }, `${record.durationMs || 0} ms`),
        h('div', { class: 'gsd-muted' }, `A:${record.pathAAttemptState || 'not_invoked'} / B:${record.pathBAttemptState || 'not_invoked'} / C:${record.pathCAttemptState || 'not_invoked'}`),
        h('div', { class: 'gsd-muted' }, `正文格式：${formatBodySummary(record).used} / 轨道：${formatTrackSummary(record)}`),
        h('div', { class: 'gsd-muted' }, `InnerTube：${formatClientSummary(record).used} / HTML兜底：${record.htmlFallbackUsed ? (record.htmlFallbackStage || '已使用') : '未使用'}`),
        buildTimingSummary(record),
        record.timingExcludedReason ? h('div', { class: 'gsd-muted' }, `计时排除：${record.timingExcludedReason}`) : null
      ),
      h(
        'div',
        null,
        h('div', { class: 'gsd-muted' }, `尝试格式：${formatBodySummary(record).tried}`),
        h('div', { class: 'gsd-muted' }, `尝试客户端：${formatClientSummary(record).tried}`),
        (record.failureReasons || []).length ? h('div', null, (record.failureReasons || []).join('、')) : h('div', { class: 'gsd-muted' }, '-'),
        (record.riskTags || []).length
          ? h('div', { class: 'gsd-muted' }, (record.riskTags || []).map((tag) => RISK_LABELS[tag] || tag).join('、'))
          : null
      ),
    ]);
    return makeTable(['时间', 'videoId', '场景', '字幕 / 摘要状态', '来源 / 作用域', '耗时 / 主路径状态', '失败原因 / 风险'], rows);
  }

  function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function init(container) {
    injectStyle();
    container.innerHTML = '';
    container.className = 'gsd-panel';
    const cache = window.GlarityCache;
    if (!cache) {
      container.appendChild(h('div', { class: 'gsd-empty' }, '字幕抓取诊断模块未加载，请刷新设置页重试。'));
      return;
    }

    const statusEl = h('div', { class: 'gsd-note' }, '正在读取诊断数据...');
    container.appendChild(statusEl);

    async function render() {
      statusEl.textContent = '正在刷新诊断数据...';
      const { settings, aggregate, recentAggregate, recentEligibleAggregate, recentSummaryEligibleAggregate, recent30TimingAggregate, recent100TimingAggregate, records, health } = await loadData(cache);
      container.innerHTML = '';

      const versionEntries = Object.entries(aggregate.versionStats || {}).sort((a, b) => b[0].localeCompare(a[0]));
      const versionSummary = versionEntries.length
        ? versionEntries.map(([version, stat]) => `${version}（${fmtNum(stat.total)}）`).join('，')
        : '暂无样本';

      const sampleLimitSelect = h(
        'select',
        { class: 'gsd-select', id: 'gsd-sample-limit' },
        LIMIT_OPTIONS.map((value) => h('option', { value: String(value) }, String(value)))
      );
      sampleLimitSelect.value = String(settings.sampleLimit || 200);
      sampleLimitSelect.addEventListener('change', async () => {
        await cache.saveSubtitleDiagSettings({ sampleLimit: Number(sampleLimitSelect.value) });
        await render();
      });

      const devModeCheckbox = h('input', { type: 'checkbox', id: 'gsd-dev-mode' });
      devModeCheckbox.checked = !!settings.devModeEnabled;
      devModeCheckbox.addEventListener('change', async () => {
        await cache.saveSubtitleDiagSettings({ devModeEnabled: devModeCheckbox.checked });
        await render();
      });

      const exportBtn = h('button', { class: 'gsd-btn primary' }, '导出诊断数据');
      exportBtn.addEventListener('click', async () => {
        const latest = await loadData(cache);
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
        const filename = `youtulong_subtitle_diag_2.0_${stamp}.json`;
        downloadJson(filename, {
          exportedAt: now.toISOString(),
          version: '2.0',
          settings: latest.settings,
          health: latest.health,
          aggregate: latest.aggregate,
          recentAggregate: latest.recentAggregate,
          recentEligibleAggregate: latest.recentEligibleAggregate,
          recentSummaryEligibleAggregate: latest.recentSummaryEligibleAggregate,
          recent30TimingAggregate: latest.recent30TimingAggregate,
          recent100TimingAggregate: latest.recent100TimingAggregate,
          records: latest.records,
        });
      });

      const refreshBtn = h('button', { class: 'gsd-btn' }, '刷新数据');
      refreshBtn.addEventListener('click', render);

      const clearBtn = createClearStatsButton(() => clearSubtitleDiagStats(cache, render));

      const advanced = h(
        'details',
        { class: 'gsd-details' },
        h('summary', null, '高级设置与导出', h('span', { class: 'gsd-note' }, '默认折叠，适合调试与分享给 AI 分析')),
        h(
          'div',
          { class: 'gsd-details-body' },
          h(
            'div',
            { class: 'gsd-kv' },
            h('div', { class: 'gsd-kv-item' }, h('div', { class: 'gsd-kv-label' }, '当前样本保留数量'), h('div', { class: 'gsd-kv-value' }, fmtNum(settings.sampleLimit || 200))),
            h('div', { class: 'gsd-kv-item' }, h('div', { class: 'gsd-kv-label' }, '版本维度'), h('div', { class: 'gsd-kv-value' }, versionSummary)),
            h('div', { class: 'gsd-kv-item' }, h('div', { class: 'gsd-kv-label' }, '开发模式'), h('div', { class: 'gsd-kv-value' }, settings.devModeEnabled ? '已开启' : '已关闭')),
            h('div', { class: 'gsd-kv-item' }, h('div', { class: 'gsd-kv-label' }, '主区块最近窗口'), h('div', { class: 'gsd-kv-value' }, `最近 ${RECENT_ELIGIBLE_UI_LIMIT} 个有字幕样本`))
          ),
          h(
            'div',
            { class: 'gsd-inline' },
            h('label', { class: 'gsd-note', for: 'gsd-sample-limit' }, '诊断样本保留数量'),
            sampleLimitSelect,
            h('span', { class: 'gsd-note' }, `默认 200；支持 100 / 200 / 500。主区块固定从最近记录中抽取最多 ${RECENT_ELIGIBLE_UI_LIMIT} 个有字幕样本。`)
          ),
          h(
            'div',
            { class: 'gsd-inline' },
            devModeCheckbox,
            h('label', { class: 'gsd-note', for: 'gsd-dev-mode' }, '开启摘要面板开发诊断区'),
            h('span', { class: 'gsd-note' }, '开启后摘要面板会显示“本次抓取诊断”折叠区')
          ),
          h('div', { class: 'gsd-actions' }, exportBtn, refreshBtn, clearBtn),
          records.length ? buildRecordsSection(records) : h('div', { class: 'gsd-empty' }, '暂无诊断样本。等抓取过一些视频后，这里会显示最近记录。')
        )
      );

      container.append(
        buildOverviewSection(recentEligibleAggregate, recentSummaryEligibleAggregate, health, recent30TimingAggregate, recent100TimingAggregate, () => clearSubtitleDiagStats(cache, render)),
        buildPathSection(recentEligibleAggregate),
        buildSceneSection(aggregate),
        advanced,
        h('div', { class: 'gsd-note' }, `说明：总览与路径统计仅展示最近 ${RECENT_ELIGIBLE_UI_LIMIT} 个有字幕样本；场景统计仍保留累计口径。高级设置与导出保留单条失败原因 / 风险信息。`)
      );
    }

    await render();
  }

  window.GlaritySubtitleDiagnosticsUI = { init };
})();
