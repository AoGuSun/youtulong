(function () {
  'use strict';

  /* ─── helpers ─── */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
        else el.setAttribute(k, v);
      }
    }
    for (const c of children.flat()) {
      if (c == null) continue;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  function fmt(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function fmtDate(ts) {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('zh-CN', { hour12: false }).replace(/:\d\d$/, '');
  }

  function fmtCount(n) {
    return n.toLocaleString('zh-CN') + ' \u6761';
  }

  /* ─── styles ─── */
  const STYLE = `
.gc-panel{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:14px;color:#333;max-width:800px;}
.gc-section{border:1px solid #e8e8e8;border-radius:8px;margin-bottom:16px;overflow:hidden;}
.gc-section-header{background:#fafafa;padding:12px 16px;font-weight:600;font-size:14px;border-bottom:1px solid #e8e8e8;display:flex;align-items:center;gap:6px;}
.gc-section-body{padding:16px;}
.gc-stat-row{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-bottom:8px;}
.gc-stat-item{display:flex;flex-direction:column;gap:2px;}
.gc-stat-label{font-size:12px;color:#888;}
.gc-stat-value{font-size:18px;font-weight:700;color:#1890ff;}
.gc-stat-sub{display:flex;flex-wrap:wrap;gap:12px;font-size:13px;color:#555;margin-bottom:8px;}
.gc-stat-sub span b{color:#333;}
.gc-refresh-row{font-size:12px;color:#aaa;display:flex;align-items:center;justify-content:space-between;}
.gc-btn{display:inline-flex;align-items:center;gap:4px;padding:5px 14px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;cursor:pointer;font-size:13px;color:#333;transition:all .2s;white-space:nowrap;}
.gc-btn:hover{border-color:#1890ff;color:#1890ff;}
.gc-btn-primary{background:#1890ff;border-color:#1890ff;color:#fff;}
.gc-btn-primary:hover{background:#40a9ff;border-color:#40a9ff;color:#fff;}
.gc-btn-danger{border-color:#ff4d4f;color:#ff4d4f;}
.gc-btn-danger:hover{background:#ff4d4f;color:#fff;}
.gc-btn-danger-confirm{background:#cf1322;border-color:#cf1322;color:#fff;}
.gc-io-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;}
.gc-select{padding:4px 8px;border:1px solid #d9d9d9;border-radius:6px;font-size:13px;height:30px;cursor:pointer;outline:none;background:#fff;}
.gc-dropdown-wrap{position:relative;display:inline-block;}
.gc-dropdown-menu{display:none;position:absolute;top:100%;left:0;background:#fff;border:1px solid #d9d9d9;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.1);z-index:100;min-width:120px;}
.gc-dropdown-menu.open{display:block;}
.gc-dropdown-item{padding:7px 14px;cursor:pointer;font-size:13px;white-space:nowrap;}
.gc-dropdown-item:hover{background:#f0f8ff;color:#1890ff;}
.gc-form-row{display:flex;align-items:center;gap:10px;margin-bottom:12px;}
.gc-form-label{width:80px;flex-shrink:0;font-size:13px;color:#555;}
.gc-input{width:120px;padding:4px 10px;border:1px solid #d9d9d9;border-radius:6px;font-size:13px;outline:none;transition:border-color .2s;}
.gc-input:focus{border-color:#1890ff;}
.gc-input-unit{font-size:13px;color:#888;}
.gc-priority-list{list-style:none;padding:0;margin:0 0 12px 0;}
.gc-priority-item{display:flex;align-items:center;gap:8px;padding:4px 0;}
.gc-priority-name{flex:1;font-size:13px;color:#333;}
.gc-priority-btn{width:26px;height:26px;border:1px solid #d9d9d9;border-radius:4px;background:#fff;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;}
.gc-priority-btn:hover{border-color:#1890ff;color:#1890ff;}
.gc-priority-btn:disabled{opacity:.3;cursor:default;}
.gc-clear-grid{display:flex;flex-wrap:wrap;gap:10px;}
.gc-progress{display:none;margin-top:8px;font-size:13px;color:#1890ff;}
.gc-toggle-wrap{display:flex;align-items:center;gap:12px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid #f0f0f0;}
.gc-toggle-label{font-size:14px;font-weight:600;color:#333;}
.gc-toggle-sub{font-size:12px;color:#888;}
.gc-switch{position:relative;display:inline-block;width:44px;height:24px;flex-shrink:0;}
.gc-switch input{opacity:0;width:0;height:0;position:absolute;}
.gc-switch-slider{position:absolute;cursor:pointer;inset:0;background:#ccc;border-radius:24px;transition:.3s;}
.gc-switch-slider:before{position:absolute;content:"";height:18px;width:18px;left:3px;bottom:3px;background:#fff;border-radius:50%;transition:.3s;}
.gc-switch input:checked+.gc-switch-slider{background:#1890ff;}
.gc-switch input:checked+.gc-switch-slider:before{transform:translateX(20px);}
.gc-msg{font-size:13px;padding:4px 0;}
.gc-msg.ok{color:#52c41a;}
.gc-msg.err{color:#ff4d4f;}
.gc-modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;}
.gc-modal{background:#fff;border-radius:8px;box-shadow:0 8px 32px rgba(0,0,0,.2);width:90vw;max-width:900px;max-height:85vh;display:flex;flex-direction:column;}
.gc-modal-header{padding:14px 20px;border-bottom:1px solid #e8e8e8;display:flex;align-items:center;justify-content:space-between;font-weight:600;font-size:15px;}
.gc-modal-close{cursor:pointer;font-size:20px;color:#aaa;border:none;background:none;line-height:1;padding:0;}
.gc-modal-close:hover{color:#333;}
.gc-modal-search{padding:12px 20px;border-bottom:1px solid #e8e8e8;display:flex;gap:10px;flex-wrap:wrap;align-items:center;}
.gc-search-input{flex:1;min-width:140px;padding:5px 10px;border:1px solid #d9d9d9;border-radius:6px;font-size:13px;outline:none;}
.gc-search-input:focus{border-color:#1890ff;}
.gc-modal-body{flex:1;overflow:auto;}
.gc-table{width:100%;border-collapse:collapse;font-size:13px;}
.gc-table th{background:#fafafa;padding:8px 10px;text-align:left;border-bottom:1px solid #e8e8e8;white-space:nowrap;user-select:none;cursor:pointer;}
.gc-table th:hover{color:#1890ff;}
.gc-table td{padding:7px 10px;border-bottom:1px solid #f0f0f0;vertical-align:middle;}
.gc-table tr:hover td{background:#fafafa;}
.gc-td-title{max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.gc-modal-footer{padding:10px 20px;border-top:1px solid #e8e8e8;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;}
.gc-pagination{display:flex;align-items:center;gap:6px;font-size:13px;}
.gc-page-btn{padding:3px 10px;border:1px solid #d9d9d9;border-radius:4px;cursor:pointer;background:#fff;font-size:13px;}
.gc-page-btn:hover:not(:disabled){border-color:#1890ff;color:#1890ff;}
.gc-page-btn:disabled{opacity:.4;cursor:default;}
.glarity--dark .gc-panel{color:#e8e8e8;}
.glarity--dark .gc-section{background:#151515;border-color:rgba(255,255,255,.16);}
.glarity--dark .gc-section-header{background:#1b1b1b;color:#f5f7fa;border-bottom-color:rgba(255,255,255,.14);}
.glarity--dark .gc-section-body{background:#151515;}
.glarity--dark .gc-stat-label,.glarity--dark .gc-stat-sub,.glarity--dark .gc-refresh-row,.glarity--dark .gc-form-label,.glarity--dark .gc-input-unit,.glarity--dark .gc-toggle-sub{color:#9aa4af;}
.glarity--dark .gc-stat-sub span b,.glarity--dark .gc-toggle-label,.glarity--dark .gc-priority-name{color:#cbd5e1;}
.glarity--dark .gc-btn,.glarity--dark .gc-select,.glarity--dark .gc-input,.glarity--dark .gc-priority-btn,.glarity--dark .gc-page-btn{background:#202020;color:#f5f7fa;border-color:rgba(255,255,255,.18);}
.glarity--dark .gc-btn:hover,.glarity--dark .gc-priority-btn:hover,.glarity--dark .gc-page-btn:hover:not(:disabled){border-color:#4096ff;color:#9ac1fa;}
.glarity--dark .gc-btn-primary{background:#1677ff;border-color:#1677ff;color:#fff;}
.glarity--dark .gc-btn-danger{background:#241516;border-color:rgba(255,77,79,.55);color:#ff8f8f;}
.glarity--dark .gc-btn-danger:hover{background:rgba(255,77,79,.16);color:#ffb4b4;}
.glarity--dark .gc-toggle-wrap{border-bottom-color:rgba(255,255,255,.14);}
.glarity--dark .gc-modal{background:#151515;color:#e8e8e8;border:1px solid rgba(255,255,255,.16);}
.glarity--dark .gc-modal-header,.glarity--dark .gc-modal-search,.glarity--dark .gc-modal-footer{border-color:rgba(255,255,255,.14);}
.glarity--dark .gc-search-input{background:#202020;color:#f5f7fa;border-color:rgba(255,255,255,.18);}
.glarity--dark .gc-table th{background:#1b1b1b;color:#cbd5e1;border-bottom-color:rgba(255,255,255,.14);}
.glarity--dark .gc-table td{border-bottom-color:rgba(255,255,255,.08);}
.glarity--dark .gc-table tr:hover td{background:#1b1b1b;}
`;

  function injectStyle() {
    if (document.getElementById('gc-style')) return;
    const s = document.createElement('style');
    s.id = 'gc-style';
    s.textContent = STYLE;
    document.head.appendChild(s);
  }

  let _glarityOptionsRuntimePromise = null;
  function _glarityGetOptionsRuntimeSync() {
    return typeof globalThis !== 'undefined' && globalThis.GlarityOptionsRuntime
      ? globalThis.GlarityOptionsRuntime
      : null;
  }
  function _glarityLoadOptionsRuntime() {
    if (_glarityOptionsRuntimePromise) return _glarityOptionsRuntimePromise;
    const syncRuntime = _glarityGetOptionsRuntimeSync();
    if (syncRuntime) {
      _glarityOptionsRuntimePromise = Promise.resolve(syncRuntime);
      return _glarityOptionsRuntimePromise;
    }
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
      _glarityOptionsRuntimePromise = import(chrome.runtime.getURL('src/options/runtime.js'))
        .then(mod => mod && mod.default ? mod.default : mod)
        .catch(() => null);
      return _glarityOptionsRuntimePromise;
    }
    return Promise.resolve(null);
  }

  const CACHE_PRIORITY_ALLOWED_PROVIDERS = ['openai', 'deepseek', 'moonshot', 'qwen', 'google', 'minimax'];
  const CACHE_PRIORITY_PROVIDER_LABELS = {
    openai: 'OpenAI',
    deepseek: 'DeepSeek',
    moonshot: 'Kimi',
    qwen: 'Qwen',
    google: 'Gemini',
    minimax: 'MiniMax',
  };
  const CACHE_PRIORITY_HIDDEN_PROVIDERS = ['zhipu', 'doubao', 'glarity', 'chatgpt', 'azure', 'claudeWeb', 'claudeweb', 'configs', 'provider', 'provider2', 'provider2Model', 'provider3', 'provider3Model'];

  function uniqueStrings(values) {
    const seen = new Set();
    const result = [];
    (Array.isArray(values) ? values : []).forEach(value => {
      const text = String(value || '').trim();
      if (!text || seen.has(text)) return;
      seen.add(text);
      result.push(text);
    });
    return result;
  }

  function normalizeCachePriorityProviderState(value) {
    if (!value || typeof value !== 'object') return null;
    const providerConfigs = value.providerConfigs && typeof value.providerConfigs === 'object' ? value.providerConfigs : null;
    const configs = value.configs && typeof value.configs === 'object' ? value.configs : null;
    if (providerConfigs && providerConfigs.configs && typeof providerConfigs.configs === 'object') return providerConfigs;
    if (configs && configs.configs && typeof configs.configs === 'object') return configs;
    if (configs) {
      return {
        provider: value.provider,
        provider2: value.provider2,
        provider3: value.provider3,
        configs,
      };
    }
    return null;
  }

  function getCachePriorityProviderOptions(cfg) {
    const providerState = normalizeCachePriorityProviderState(cfg);
    const providers = providerState
      ? [
        providerState.provider,
        providerState.provider2,
        providerState.provider3,
        ...Object.keys(providerState.configs || {}),
      ]
      : CACHE_PRIORITY_ALLOWED_PROVIDERS;
    const available = new Set(uniqueStrings(providers).filter(provider => !CACHE_PRIORITY_HIDDEN_PROVIDERS.includes(provider)));
    return CACHE_PRIORITY_ALLOWED_PROVIDERS.filter(provider => available.has(provider) || !providerState);
  }

  function filterCachePriorityProviders(providers, cfg) {
    const allowed = new Set(CACHE_PRIORITY_ALLOWED_PROVIDERS);
    return uniqueStrings(providers).filter(provider => allowed.has(provider));
  }

  function getCachePriorityProviderLabel(provider) {
    return CACHE_PRIORITY_PROVIDER_LABELS[provider] || provider;
  }

  async function saveImmediateCacheSetting(cache, patch, msgEl) {
    try {
      await cache.saveConfig(patch);
      if (msgEl) {
        msgEl.className = 'gc-msg ok';
        msgEl.textContent = '\u5DF2\u4FDD\u5B58';
        setTimeout(() => { msgEl.textContent = ''; }, 1800);
      }
    } catch (e) {
      if (msgEl) {
        msgEl.className = 'gc-msg err';
        msgEl.textContent = '\u4FDD\u5B58\u5931\u8D25\uFF1A' + e.message;
      }
    }
  }

  /* ─── main init ─── */
  async function init(container) {
    injectStyle();
    container.innerHTML = '';
    container.className = 'gc-panel';

    const cache = window.GlarityCache;
    if (!cache) {
      container.appendChild(h('div', { style: { padding: '20px', color: '#ff4d4f' } }, '\u7F13\u5B58\u6A21\u5757\u672A\u52A0\u8F7D\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u3002'));
      return;
    }

    const [cfg, stats, providerConfigResult] = await Promise.all([
      cache.getConfig(),
      cache.getStats(),
      new Promise(resolve => {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
          resolve({});
          return;
        }
        chrome.storage.local.get(['providerConfigs', 'configs', 'provider', 'provider2', 'provider3'], result => resolve(result || {}));
      }),
    ]);
    const settingsConfig = Object.assign({}, cfg, providerConfigResult);

    const { section: statsSection, refreshStatsView } = buildStatsSection(stats, cache);
    const ioSection       = buildIOSection(cache);
    const settingsSection = buildSettingsSection(settingsConfig, cache);
    const clearSection    = buildClearSection(cache, async () => {
      const s = await cache.getStats();
      refreshStatsView(s);
    });

    container.append(statsSection, ioSection, settingsSection, clearSection);

    // 将缓存管理模块移动到父容器底部（延迟确保DOM已更新）
    const moveToBottom = () => {
      if (container.parentNode) {
        container.parentNode.appendChild(container);
      }
    };
    // 尝试立即移动，如果失败则在下一次动画帧时重试
    moveToBottom();
    requestAnimationFrame(moveToBottom);
  }

  /* ── 统计 ── */
  function buildStatsSection(stats, cache) {
    const totalSizeEl  = h('span', { class: 'gc-stat-value' }, fmt(stats.totalSize));
    const totalCountEl = h('span', { class: 'gc-stat-value' }, fmtCount(stats.totalCount));
    const subEl        = h('div', { class: 'gc-stat-sub' });
    renderPlatformSub(subEl, stats.byPlatform);

    const lastEl = h('span', {}, fmtDate(Date.now()));

    const refreshBtn = h('button', { class: 'gc-btn', style: { fontSize: '12px', padding: '3px 10px' } }, '\u5237\u65B0');
    refreshBtn.addEventListener('click', async () => {
      const s = await cache.getStats();
      refreshStatsView(s);
      lastEl.textContent = fmtDate(Date.now());
    });

    const previewBtn = h('button', { class: 'gc-btn gc-btn-primary' }, '\u9884\u89C8\u7F13\u5B58');
    previewBtn.addEventListener('click', () => openPreviewModal(cache));

    function refreshStatsView(s) {
      totalSizeEl.textContent  = fmt(s.totalSize);
      totalCountEl.textContent = fmtCount(s.totalCount);
      renderPlatformSub(subEl, s.byPlatform);
    }

    const section = h('div', { class: 'gc-section' },
      h('div', { class: 'gc-section-header' }, '\uD83D\uDCCA \u7F13\u5B58\u7EDF\u8BA1'),
      h('div', { class: 'gc-section-body' },
        h('div', { class: 'gc-stat-row' },
          h('div', { class: 'gc-stat-item' }, h('span', { class: 'gc-stat-label' }, '\u603B\u5927\u5C0F'), totalSizeEl),
          h('div', { class: 'gc-stat-item' }, h('span', { class: 'gc-stat-label' }, '\u603B\u6761\u6570'), totalCountEl),
        ),
        subEl,
        h('div', { class: 'gc-refresh-row' },
          h('span', {}, '\u4E0A\u6B21\u5237\u65B0\uFF1A', lastEl),
          h('div', { style: { display: 'flex', gap: '8px' } }, refreshBtn, previewBtn),
        ),
      ),
    );

    return { section, refreshStatsView };
  }

  function renderPlatformSub(el, byPlatform) {
    el.innerHTML = '';
    let any = false;
    for (const [platform, data] of Object.entries(byPlatform || {})) {
      if (data.count > 0) {
        el.appendChild(h('span', {}, platform + '\uFF1A', h('b', {}, data.count + ' \u6761')));
        any = true;
      }
    }
    if (!any) el.appendChild(h('span', { style: { color: '#aaa' } }, '\u6682\u65E0\u7F13\u5B58\u6570\u636E'));
  }

  /* ── 导出/导入 ── */
  function buildIOSection(cache) {
    const progressEl = h('div', { class: 'gc-progress' }, '');
    const msgEl      = h('div', { class: 'gc-msg' }, '');

    const daysSelect = h('select', { class: 'gc-select' },
      h('option', { value: '7'  }, '\u8FD1 7 \u5929'),
      h('option', { value: '30' }, '\u8FD1 30 \u5929'),
      h('option', { value: '90' }, '\u8FD1 90 \u5929'),
      h('option', { value: '0'  }, '\u5168\u90E8'),
    );
    const exportBtn = h('button', { class: 'gc-btn' }, '\u5BFC\u51FA');
    exportBtn.addEventListener('click', async () => {
      const days = parseInt(daysSelect.value);
      await doExport(cache, days, progressEl, msgEl);
    });

    const fileInput = h('input', { type: 'file', accept: '.json', style: { display: 'none' } });
    const importBtn = h('button', { class: 'gc-btn' }, '\u5BFC\u5165');
    importBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      if (!fileInput.files.length) return;
      await doImport(cache, fileInput.files[0], progressEl, msgEl);
      fileInput.value = '';
    });

    const section = h('div', { class: 'gc-section' },
      h('div', { class: 'gc-section-header' }, '\uD83D\uDCE4 \u5BFC\u51FA / \u5BFC\u5165'),
      h('div', { class: 'gc-section-body' },
        h('div', { class: 'gc-io-row' },
          daysSelect, exportBtn,
          importBtn,
        ),
        progressEl, msgEl, fileInput,
      ),
    );
    return section;
  }

  async function doExport(cache, days, progressEl, msgEl) {
    progressEl.style.display = 'block';
    progressEl.textContent   = '\u5BFC\u51FA\u4E2D\u2026';
    msgEl.textContent        = '';
    try {
      const opt     = days > 0 ? { days } : {};
      const entries = await cache.exportEntries(opt);
      if (!entries.length) {
        msgEl.className = 'gc-msg err';
        msgEl.textContent = '\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u6570\u636E';
        progressEl.style.display = 'none';
        return;
      }
      // \u8BFB\u53D6\u81EA\u5B9A\u4E49\u63D0\u793A\u8BCD
      const stored = await new Promise(r => chrome.storage.local.get(['userConfig', 'prompt', 'promptAsk', 'promptFaqList', 'youtubePromptProfiles', 'youtubePromptActiveSlot', 'youtubePromptEditingSlot'], r));
      const _gcOptionsRuntime = await _glarityLoadOptionsRuntime();
      let prompts = _gcOptionsRuntime && typeof _gcOptionsRuntime.buildPromptBridgeExportPayload === 'function'
        ? _gcOptionsRuntime.buildPromptBridgeExportPayload(stored)
        : null;
      if (!prompts || typeof prompts !== 'object') {
        prompts = (() => {
          const userConfig = stored.userConfig || {};
          const prompts = {};
          const youtubePrompt = stored.prompt || userConfig.prompt;
          const askPrompt = stored.promptAsk || userConfig.promptAsk;
          const faqListPrompt = stored.promptFaqList || userConfig.promptFaqList;
          const youtubePromptProfiles = stored.youtubePromptProfiles || userConfig.youtubePromptProfiles;
          const youtubePromptActiveSlot = stored.youtubePromptActiveSlot || userConfig.youtubePromptActiveSlot;
          const youtubePromptEditingSlot = stored.youtubePromptEditingSlot || userConfig.youtubePromptEditingSlot;
          if (youtubePrompt) prompts.youtube = youtubePrompt;
          if (askPrompt) prompts.promptAsk = askPrompt;
          if (faqListPrompt) prompts.promptFaqList = faqListPrompt;
          if (youtubePromptProfiles) prompts.youtubePromptProfiles = youtubePromptProfiles;
          if (youtubePromptActiveSlot) prompts.youtubePromptActiveSlot = youtubePromptActiveSlot;
          if (youtubePromptEditingSlot) prompts.youtubePromptEditingSlot = youtubePromptEditingSlot;
          return prompts;
        })();
      }
      const exportData = {
        version:    '2.0',
        exportTime: new Date().toISOString(),
        prompts,
        cache: entries,
      };
      const json  = JSON.stringify(exportData, null, 2);
      const blob  = new Blob([json], { type: 'application/json' });
      const url   = URL.createObjectURL(blob);
      const date  = new Date().toISOString().slice(0, 10);
      const a     = document.createElement('a');
      a.href = url; a.download = 'youtulong_cache_' + date + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      msgEl.className = 'gc-msg ok';
      msgEl.textContent = '\u5BFC\u51FA\u6210\u529F\uFF1A' + entries.length + ' \u6761'
        + (Object.keys(prompts).length ? '\uFF08\u542B\u63D0\u793A\u8BCD\uFF09' : '');
    } catch (e) {
      msgEl.className   = 'gc-msg err';
      msgEl.textContent = '\u5BFC\u51FA\u5931\u8D25\uFF1A' + e.message;
    }
    progressEl.style.display = 'none';
  }

  async function doImport(cache, file, progressEl, msgEl) {
    progressEl.style.display = 'block';
    progressEl.textContent   = '\u8BFB\u53D6\u6587\u4EF6\u2026';
    msgEl.textContent        = '';
    try {
      const text = await file.text();
      let data;
      try { data = JSON.parse(text); } catch { throw new Error('\u6587\u4EF6\u683C\u5F0F\u4E0D\u6B63\u786E\uFF0C\u5BFC\u5165\u5931\u8D25'); }

      // \u517C\u5BB9\u65E7\u683C\u5F0F\uFF08\u6570\u7EC4\uFF09\u548C\u65B0\u683C\u5F0F\uFF08\u5BF9\u8C61\uFF09
      let entries;
      let promptsRestored = 0;
      if (Array.isArray(data)) {
        entries = data;
      } else if (data && Array.isArray(data.cache)) {
        entries = data.cache;
        // \u5982\u679C\u6709\u63D0\u793A\u8BCD\u5B57\u6BB5\uFF0C\u5199\u56DE chrome.storage.local
        if (data.prompts && typeof data.prompts === 'object') {
          const stored = await new Promise(r => chrome.storage.local.get(['userConfig'], r));
          const _gcOptionsRuntime = await _glarityLoadOptionsRuntime();
          let userConfig = stored.userConfig || {};
          let rootConfig = {};
          const _gcPromptBridgePatch = _gcOptionsRuntime && typeof _gcOptionsRuntime.buildPromptBridgeImportPatch === 'function'
            ? _gcOptionsRuntime.buildPromptBridgeImportPatch(data.prompts)
            : null;
          if (_gcPromptBridgePatch && typeof _gcPromptBridgePatch === 'object') {
            userConfig = Object.assign({}, userConfig, _gcPromptBridgePatch.userConfigPatch || {});
            rootConfig = Object.assign({}, _gcPromptBridgePatch.rootPatch || {});
            promptsRestored = Number(_gcPromptBridgePatch.promptsRestored || 0);
          } else {
            if (data.prompts.youtube) {
              userConfig.prompt = data.prompts.youtube;
              rootConfig.prompt = data.prompts.youtube;
              promptsRestored++;
            }
            if (data.prompts.promptAsk) {
              userConfig.promptAsk = data.prompts.promptAsk;
              rootConfig.promptAsk = data.prompts.promptAsk;
              promptsRestored++;
            }
            if (data.prompts.promptFaqList) {
              userConfig.promptFaqList = data.prompts.promptFaqList;
              rootConfig.promptFaqList = data.prompts.promptFaqList;
              promptsRestored++;
            }
            if (data.prompts.youtubePromptProfiles) {
              userConfig.youtubePromptProfiles = data.prompts.youtubePromptProfiles;
              rootConfig.youtubePromptProfiles = data.prompts.youtubePromptProfiles;
              promptsRestored++;
            }
            if (data.prompts.youtubePromptActiveSlot) {
              userConfig.youtubePromptActiveSlot = data.prompts.youtubePromptActiveSlot;
              rootConfig.youtubePromptActiveSlot = data.prompts.youtubePromptActiveSlot;
            }
            if (data.prompts.youtubePromptEditingSlot) {
              userConfig.youtubePromptEditingSlot = data.prompts.youtubePromptEditingSlot;
              rootConfig.youtubePromptEditingSlot = data.prompts.youtubePromptEditingSlot;
            }
          }
          if (promptsRestored > 0) {
            await new Promise(r => chrome.storage.local.set(Object.assign({ userConfig }, rootConfig), r));
          }
        }
      } else {
        throw new Error('\u6587\u4EF6\u683C\u5F0F\u4E0D\u6B63\u786E\uFF0C\u5BFC\u5165\u5931\u8D25');
      }

      const result = await cache.importEntries(entries, (done, total) => {
        progressEl.textContent = '\u5BFC\u5165\u4E2D ' + done + ' / ' + total + ' \u6761';
      });
      msgEl.className = 'gc-msg ok';
      msgEl.textContent = '\u5BFC\u5165\u6210\u529F\uFF1A' + result.imported + ' \u6761'
        + (result.failed ? '\uFF08' + result.failed + ' \u6761\u5931\u8D25\uFF09' : '')
        + (promptsRestored > 0 ? '\uFF0C\u63D0\u793A\u8BCD\u5DF2\u6062\u590D\uFF08\u8BF7\u5237\u65B0\u8BBE\u7F6E\u9875\uFF09' : '');
    } catch (e) {
      msgEl.className   = 'gc-msg err';
      msgEl.textContent = e.message;
    }
    progressEl.style.display = 'none';
  }

  /* ── 设置 ── */
  function buildSettingsSection(cfg, cache) {
    const enabledToggle = h('input', { type: 'checkbox' });
    enabledToggle.checked = cfg.enabled !== false;
    const toggleSubEl = h('span', { class: 'gc-toggle-sub' }, enabledToggle.checked ? '\u7F13\u5B58\u5DF2\u542F\u7528' : '\u7F13\u5B58\u5DF2\u5173\u95ED');
    const msgEl  = h('div', { class: 'gc-msg' }, '');
    enabledToggle.addEventListener('change', () => {
      toggleSubEl.textContent = enabledToggle.checked ? '\u7F13\u5B58\u5DF2\u542F\u7528' : '\u7F13\u5B58\u5DF2\u5173\u95ED';
      saveImmediateCacheSetting(cache, { enabled: enabledToggle.checked }, msgEl);
    });

    const maxSizeInput = h('input', { class: 'gc-input', type: 'number', min: '10', max: '2000',
      value: String(Math.round((cfg.maxSize || 200 * 1024 * 1024) / 1048576)) });
    const maxDaysInput = h('input', { class: 'gc-input', type: 'number', min: '1', max: '3650',
      value: String(cfg.maxDays || 300) });

    const providerOptions = getCachePriorityProviderOptions(cfg);
    const filteredPriority = filterCachePriorityProviders(cfg.modelPriority, cfg);
    const initProviders = uniqueStrings(filteredPriority.length ? [...filteredPriority, ...providerOptions] : providerOptions);
    const priorityList = buildPriorityList(initProviders, (providers) => {
      saveImmediateCacheSetting(cache, { modelPriority: filterCachePriorityProviders(providers, cfg) }, msgEl);
    });

    const saveBtn = h('button', { class: 'gc-btn gc-btn-primary' }, '\u4FDD\u5B58');
    saveBtn.addEventListener('click', async () => {
      const maxSizeMB = parseInt(maxSizeInput.value) || 200;
      const maxDays   = parseInt(maxDaysInput.value)  || 300;
      try {
        await cache.saveConfig({
          maxSize:       maxSizeMB * 1048576,
          maxDays,
        });
        msgEl.className = 'gc-msg ok';
        msgEl.textContent = '\u4FDD\u5B58\u6210\u529F';
        setTimeout(() => { msgEl.textContent = ''; }, 3000);
      } catch (e) {
        msgEl.className   = 'gc-msg err';
        msgEl.textContent = '\u4FDD\u5B58\u5931\u8D25\uFF1A' + e.message;
      }
    });

    const section = h('div', { class: 'gc-section' },
      h('div', { class: 'gc-section-header' }, '\u2699\uFE0F \u7F13\u5B58\u8BBE\u7F6E'),
      h('div', { class: 'gc-section-body' },
        h('div', { class: 'gc-toggle-wrap' },
          h('label', { class: 'gc-switch' }, enabledToggle, h('span', { class: 'gc-switch-slider' })),
          h('span', { class: 'gc-toggle-label' }, '\u542F\u7528\u7F13\u5B58'),
          toggleSubEl,
        ),
        h('div', { class: 'gc-form-row' },
          h('span', { class: 'gc-form-label' }, '\u7F13\u5B58\u4E0A\u9650'),
          maxSizeInput,
          h('span', { class: 'gc-input-unit' }, 'MB'),
        ),
        h('div', { class: 'gc-form-row' },
          h('span', { class: 'gc-form-label' }, '\u6700\u957F\u4FDD\u7559'),
          maxDaysInput,
          h('span', { class: 'gc-input-unit' }, '\u5929'),
        ),
        h('div', { class: 'gc-form-row', style: { alignItems: 'flex-start' } },
          h('span', { class: 'gc-form-label', style: { paddingTop: '4px' } }, '\u6A21\u578B\u4F18\u5148\u7EA7'),
          priorityList,
        ),
        h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } },
          saveBtn, msgEl,
        ),
      ),
    );
    return section;
  }

  function buildPriorityList(providers, onChange) {
    const ul = h('ul', { class: 'gc-priority-list' });
    ul._data = [...providers];
    const render = () => {
      ul.innerHTML = '';
      ul._data.forEach((name, idx) => {
        const upBtn = h('button', { class: 'gc-priority-btn', title: '\u4E0A\u79FB' }, '\u2191');
        const dnBtn = h('button', { class: 'gc-priority-btn', title: '\u4E0B\u79FB' }, '\u2193');
        if (idx === 0)               upBtn.disabled = true;
        if (idx === ul._data.length - 1) dnBtn.disabled = true;
        upBtn.addEventListener('click', () => {
          [ul._data[idx - 1], ul._data[idx]] = [ul._data[idx], ul._data[idx - 1]];
          render();
          if (onChange) onChange(getPriorityOrder(ul));
        });
        dnBtn.addEventListener('click', () => {
          [ul._data[idx], ul._data[idx + 1]] = [ul._data[idx + 1], ul._data[idx]];
          render();
          if (onChange) onChange(getPriorityOrder(ul));
        });
        ul.appendChild(h('li', { class: 'gc-priority-item' },
          h('span', { class: 'gc-priority-name' }, (idx + 1) + '. ' + getCachePriorityProviderLabel(name)),
          upBtn, dnBtn,
        ));
      });
    };
    render();
    return ul;
  }

  function getPriorityOrder(ul) { return ul._data || []; }

  /* ── 清空 ── */
  function buildClearSection(cache, onCleared) {
    const defs = [
      { key: 'youtube',  label: 'YouTube' },
      { key: 'all',      label: '\u5168\u90E8\u6E05\u7A7A' },
    ];
    const msgEl = h('div', { class: 'gc-msg' }, '');

    const btns = defs.map(({ key, label }) => {
      let step = 0, timer = null;
      const isAll  = key === 'all';
      const btnCls = isAll ? 'gc-btn gc-btn-danger' : 'gc-btn';
      const btn    = h('button', { class: btnCls }, label + ' \u6E05\u7A7A');

      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        if (step === 0) {
          step = 1;
          btn.className   = 'gc-btn gc-btn-danger';
          btn.textContent = label + ' \u786E\u8BA4?';
          timer = setTimeout(() => {
            step = 0;
            btn.className   = btnCls;
            btn.textContent = label + ' \u6E05\u7A7A';
          }, 3000);
        } else {
          clearTimeout(timer); step = 0;
          btn.disabled    = true;
          btn.className   = 'gc-btn gc-btn-danger-confirm';
          btn.textContent = '\u6E05\u7A7A\u4E2D\u2026';
          try {
            if (isAll) await cache.clearAll();
            else       await cache.clearByPlatform(key);
            msgEl.className   = 'gc-msg ok';
            msgEl.textContent = label + ' \u6E05\u7A7A\u6210\u529F';
            if (onCleared) await onCleared();
          } catch (e) {
            msgEl.className   = 'gc-msg err';
            msgEl.textContent = '\u6E05\u7A7A\u5931\u8D25\uFF1A' + e.message;
          }
          btn.disabled    = false;
          btn.className   = btnCls;
          btn.textContent = label + ' \u6E05\u7A7A';
        }
      });
      return btn;
    });

    const section = h('div', { class: 'gc-section' },
      h('div', { class: 'gc-section-header' }, '\uD83D\uDDD1\uFE0F \u6E05\u7A7A\u7F13\u5B58'),
      h('div', { class: 'gc-section-body' },
        h('div', { class: 'gc-clear-grid' }, ...btns),
        h('div', { style: { marginTop: '8px', fontSize: '12px', color: '#aaa' } },
          '\u70B9\u51FB\u4E00\u6B21\u53D8\u7EA2\uFF0C\u518D\u6B21\u70B9\u51FB\u786E\u8BA4\u6E05\u7A7A'),
        msgEl,
      ),
    );
    return section;
  }

  /* ── 预览 Modal ── */
  function openPreviewModal(cache) {
    const PAGE_SIZE = 50;
    let allEntries = [], filtered = [], page = 1;
    let sortKey = 'last_access', sortDir = -1;
    let titleFilter = '', contentFilter = '', contentTimer = null;
    const selectedKeys = new Set();

    const backdrop = h('div', { class: 'gc-modal-backdrop' });
    const modal    = h('div', { class: 'gc-modal' });

    const closeBtn = h('button', { class: 'gc-modal-close' }, '\u00D7');
    closeBtn.addEventListener('click', () => backdrop.remove());
    backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });

    const titleInput   = h('input', { class: 'gc-search-input', placeholder: '\u641C\u7D22\u6807\u9898\uFF08\u5B9E\u65F6\uFF09', type: 'text' });
    const contentInput = h('input', { class: 'gc-search-input', placeholder: '\u641C\u7D22\u6458\u8981\u5185\u5BB9\uFF080.5s \u9632\u6296\uFF09', type: 'text' });
    const searchStatus = h('span', { style: { fontSize: '12px', color: '#aaa' } }, '');

    titleInput.addEventListener('input', () => {
      titleFilter = titleInput.value.trim().toLowerCase();
      page = 1; applyFilter(); renderTable();
    });
    contentInput.addEventListener('input', () => {
      clearTimeout(contentTimer);
      searchStatus.textContent = '\u641C\u7D22\u4E2D\u2026';
      contentTimer = setTimeout(() => {
        contentFilter = contentInput.value.trim().toLowerCase();
        page = 1; applyFilter(); renderTable();
        searchStatus.textContent = '';
      }, 500);
    });

    const thead    = h('thead', {});
    const tbody    = h('tbody', {});
    const table    = h('table', { class: 'gc-table' }, thead, tbody);
    const pageInfo = h('span', {}, '');
    const prevBtn  = h('button', { class: 'gc-page-btn' }, '\u4E0A\u4E00\u9875');
    const nextBtn  = h('button', { class: 'gc-page-btn' }, '\u4E0B\u4E00\u9875');
    const exportSelBtn = h('button', { class: 'gc-btn gc-btn-primary', style: { display: 'none' } }, '');

    prevBtn.addEventListener('click', () => { if (page > 1) { page--; renderTable(); } });
    nextBtn.addEventListener('click', () => {
      const total = Math.ceil(filtered.length / PAGE_SIZE);
      if (page < total) { page++; renderTable(); }
    });
    exportSelBtn.addEventListener('click', () => doExportSelected(cache, selectedKeys));

    const COLS = [
      { key: null,          label: '\u2611' },
      { key: 'title',       label: '\u6807\u9898' },
      { key: 'platform',    label: '\u5E73\u53F0' },
      { key: 'provider',    label: '\u6A21\u578B' },
      { key: 'created_at',  label: '\u751F\u6210\u65E5\u671F' },
      { key: 'size',        label: '\u5927\u5C0F' },
      { key: null,          label: '\u5220\u9664' },
    ];

    function buildHeader() {
      thead.innerHTML = '';
      const tr = h('tr', {});
      COLS.forEach(col => {
        const th = h('th', {}, col.label);
        if (col.key) th.addEventListener('click', () => {
          sortDir = sortKey === col.key ? -sortDir : -1;
          sortKey = col.key;
          applyFilter(); renderTable();
        });
        tr.appendChild(th);
      });
      thead.appendChild(tr);
    }

    function applyFilter() {
      filtered = allEntries.filter(e => {
        if (titleFilter   && !(e.title   || '').toLowerCase().includes(titleFilter))   return false;
        if (contentFilter && !(e.summary || '').toLowerCase().includes(contentFilter)) return false;
        return true;
      });
      filtered.sort((a, b) => {
        const av = a[sortKey] || 0, bv = b[sortKey] || 0;
        return sortDir * (av < bv ? -1 : av > bv ? 1 : 0);
      });
    }

    function renderTable() {
      tbody.innerHTML = '';
      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (page > totalPages) page = totalPages;
      pageInfo.textContent = '\u7B2C ' + page + '/' + totalPages + ' \u9875  \u5171 ' + filtered.length + ' \u6761';
      prevBtn.disabled = page <= 1;
      nextBtn.disabled = page >= totalPages;

      const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      slice.forEach(entry => {
        const chk = h('input', { type: 'checkbox' });
        chk.checked = selectedKeys.has(entry.key);
        chk.addEventListener('change', () => {
          if (chk.checked) selectedKeys.add(entry.key);
          else             selectedKeys.delete(entry.key);
          updateExportBtn();
        });
        const delBtn = h('button', { class: 'gc-btn gc-btn-danger', style: { padding: '2px 8px', fontSize: '12px' } }, '\uD83D\uDDD1');
        delBtn.addEventListener('click', async () => {
          await cache.deleteCache(entry.key);
          allEntries = allEntries.filter(e => e.key !== entry.key);
          selectedKeys.delete(entry.key);
          applyFilter(); renderTable();
        });
        tbody.appendChild(h('tr', {},
          h('td', {}, chk),
          h('td', { class: 'gc-td-title', title: entry.title || '' }, entry.title || '-'),
          h('td', {}, entry.platform || '-'),
          h('td', {}, entry.provider || '-'),
          h('td', { style: { whiteSpace: 'nowrap' } }, fmtDate(entry.created_at)),
          h('td', { style: { whiteSpace: 'nowrap' } }, fmt(entry.size || 0)),
          h('td', {}, delBtn),
        ));
      });
      updateExportBtn();
    }

    function updateExportBtn() {
      const n = selectedKeys.size;
      exportSelBtn.style.display = n > 0 ? '' : 'none';
      exportSelBtn.textContent   = '\u5BFC\u51FA\u6240\u9009 (' + n + ' \u6761)';
    }

    modal.append(
      h('div', { class: 'gc-modal-header' }, h('span', {}, '\u7F13\u5B58\u9884\u89C8'), closeBtn),
      h('div', { class: 'gc-modal-search' }, titleInput, contentInput, searchStatus),
      h('div', { class: 'gc-modal-body' }, table),
      h('div', { class: 'gc-modal-footer' },
        h('div', { class: 'gc-pagination' }, prevBtn, pageInfo, nextBtn),
        exportSelBtn,
      ),
    );
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    buildHeader();
    pageInfo.textContent = '\u52A0\u8F7D\u4E2D\u2026';
    // getAllEntries() returns { items, total, ... } — pull all without pagination
    cache.getAllEntries({ pageSize: 999999 }).then(({ items }) => {
      allEntries = items;
      applyFilter();
      renderTable();
    });
  }

  async function doExportSelected(cache, keys) {
    const { items } = await cache.getAllEntries({ pageSize: 999999 });
    const selected  = items.filter(e => keys.has(e.key));
    if (!selected.length) return;
    const json = JSON.stringify(selected, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);
    const a    = document.createElement('a');
    a.href = url; a.download = 'youtulong_cache_selected_' + date + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.GlarityCacheUI = { init };
})();
