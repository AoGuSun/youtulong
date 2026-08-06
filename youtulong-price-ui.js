/**
 * youtulong-price-ui.js
 * Price comparison panel — right side of options page
 * Shows all models in the plugin dropdowns with editable input/output prices
 * Saves to chrome.storage.local → modelPrices, usdRate
 * Unit: 元 (CNY) / 1M tokens; USD models auto-converted via usdRate
 */
(function () {
  'use strict';

  const DEFAULT_USD_RATE = 6.91;

  // All models currently in the plugin dropdowns, grouped by provider
  // USD models: store original USD prices in usdInput/usdOutput
  // CNY models: store prices directly in input/output
  const DEFAULT_MODELS = [
    // DeepSeek (CNY)
    { id: 'deepseek-v4-flash',         provider: 'DeepSeek',   input: 1.00,  output: 2.00   },
    { id: 'deepseek-v4-flash_thinking', provider: 'DeepSeek',   input: 1.00,  output: 2.00   },
    // Qwen (CNY)
    { id: 'qwen-flash',                provider: 'Qwen',       input: 0.15,  output: 0.60   },
    { id: 'qwen3.5-flash',             provider: 'Qwen',       input: 0.70,  output: 2.00   },
    { id: 'qwen-turbo',                provider: 'Qwen',       input: 0.30,  output: 0.60   },
    // Kimi (CNY)
    { id: 'moonshot-v1-8k',            provider: 'Kimi',       input: 2.00,  output: 10.00  },
    { id: 'kimi-k2-0905-preview',      provider: 'Kimi',       input: 4.00,  output: 16.00  },
    // MiniMax (CNY)
    { id: 'MiniMax-M2.5',              provider: 'MiniMax',    input: 0.80,  output: 2.00   },
    { id: 'MiniMax-M2.7',              provider: 'MiniMax',    input: 2.00,  output: 7.00   },
    // OpenAI (USD — auto-converted)
    { id: 'gpt-4.1-nano',              provider: 'OpenAI',     usd: true, usdInput: 0.10, usdOutput: 0.40  },
    { id: 'gpt-4.1-mini',              provider: 'OpenAI',     usd: true, usdInput: 0.40, usdOutput: 1.60  },
    // Gemini (USD — auto-converted)
    { id: 'gemini-2.5-flash-lite',     provider: 'Gemini',     usd: true, usdInput: 0.10, usdOutput: 0.40  },
    { id: 'gemini-2.5-flash',          provider: 'Gemini',     usd: true, usdInput: 0.30, usdOutput: 2.50  },
  ];

  let currentSort = { key: 'input', dir: 1 }; // dir 1 = asc
  let priceData = {};   // { modelId: { input, output } }  — user overrides (CNY)
  let usdRate = DEFAULT_USD_RATE;
  let lastRateUpdate = 0;  // timestamp ms
  let rateRefreshing = false;
  let hideUnconfigured = true;       // toggle state: hide rows with no API key (default: hidden)
  let configuredProviders = new Set(); // provider names with a saved API key
  let monthlyCostData = {};          // { 'YYYY-MM': { totalCost, totalCount, byProvider } }

  // Map price-panel provider name → chrome.storage configs key
  const PROVIDER_CONFIG_KEY = {
    DeepSeek: 'deepseek',
    Qwen:     'qwen',
    Kimi:     'moonshot',
    MiniMax:  'minimax',
    OpenAI:   'openai',
    Gemini:   'google',
  };

  function loadConfiguredProviders(configs) {
    configuredProviders.clear();
    // storage["configs"] = { configs: { openai: { apiKey }, ... }, ...other_settings }
    const providers = configs && configs.configs;
    if (!providers) return;
    for (const [provider, configKey] of Object.entries(PROVIDER_CONFIG_KEY)) {
      const apiKey = providers[configKey] && providers[configKey].apiKey;
      if (apiKey && apiKey.trim()) {
        configuredProviders.add(provider);
      }
    }
  }

  function loadAndRender() {
    chrome.storage.local.get(['modelPrices', 'usdRate', 'lastRateUpdate', 'configs', 'monthlyCostData'], function (result) {
      priceData = result.modelPrices || {};
      usdRate = (result.usdRate && result.usdRate > 0) ? result.usdRate : DEFAULT_USD_RATE;
      lastRateUpdate = result.lastRateUpdate || 0;
      monthlyCostData = result.monthlyCostData || {};
      loadConfiguredProviders(result.configs);
      render();
      // Auto-refresh if no record or older than 24h
      if (Date.now() - lastRateUpdate > 24 * 60 * 60 * 1000) {
        fetchRate();
      }
    });
  }

  function onToggleUnconfigured() {
    hideUnconfigured = !hideUnconfigured;
    render();
  }

  function savePrices() {
    chrome.storage.local.set({ modelPrices: priceData });
  }

  function saveRate(rate) {
    chrome.storage.local.set({ usdRate: rate });
  }

  function fetchRate() {
    if (rateRefreshing) return;
    rateRefreshing = true;
    render();
    // Offline/privacy mode: keep the last local rate and do not request external exchange-rate services.
    lastRateUpdate = Date.now();
    chrome.storage.local.set({ usdRate: usdRate, lastRateUpdate: lastRateUpdate }, function () {
      rateRefreshing = false;
      render();
    });
  }

  // Returns CNY price for a model/key, respecting user overrides and USD auto-conversion
  function getPrice(id, key) {
    // User override always wins
    if (priceData[id] && priceData[id][key] !== undefined) {
      return priceData[id][key];
    }
    const def = DEFAULT_MODELS.find(m => m.id === id);
    if (!def) return 0;
    if (def.usd) {
      const usdKey = key === 'input' ? 'usdInput' : 'usdOutput';
      return Math.round(def[usdKey] * usdRate * 100) / 100;
    }
    return def[key];
  }

  function isFreeModel(id) {
    const def = DEFAULT_MODELS.find(m => m.id === id);
    if (!def || !def.free) return false;
    if (priceData[id] && (priceData[id].input > 0 || priceData[id].output > 0)) return false;
    return true;
  }

  function isUsdModel(id) {
    const def = DEFAULT_MODELS.find(m => m.id === id);
    return !!(def && def.usd);
  }

  // True if user has manually overridden a USD model's price
  function isUsdOverridden(id) {
    return isUsdModel(id) && priceData[id] && (priceData[id].input !== undefined || priceData[id].output !== undefined);
  }

  function sortedModels() {
    let models = [...DEFAULT_MODELS];
    if (hideUnconfigured) {
      models = models.filter(m => configuredProviders.has(m.provider));
    }
    return models.sort((a, b) => {
      const va = getPrice(a.id, currentSort.key);
      const vb = getPrice(b.id, currentSort.key);
      return (va - vb) * currentSort.dir;
    });
  }

  function onSortClick(key) {
    if (currentSort.key === key) {
      currentSort.dir *= -1;
    } else {
      currentSort = { key, dir: 1 };
    }
    render();
  }

  function onPriceChange(id, key, value) {
    const num = parseFloat(value);
    if (!priceData[id]) priceData[id] = {};
    priceData[id][key] = isNaN(num) || num < 0 ? 0 : num;
    savePrices();
    render();
  }

  function onRateChange(value) {
    const num = parseFloat(value);
    if (!isNaN(num) && num > 0) {
      usdRate = Math.round(num * 1000) / 1000;
      saveRate(usdRate);
      render();
    }
  }

  function sortArrow(key) {
    if (currentSort.key !== key) return ' <span style="opacity:.4;">↕</span>';
    return currentSort.dir === 1 ? ' ↑' : ' ↓';
  }

  function providerColor(provider) {
    const map = {
      DeepSeek: '#4a6cf7',
      Qwen:     '#ff6a00',
      Kimi:     '#1a1a2e',
      MiniMax:  '#00b09b',
      OpenAI:   '#10a37f',
      Gemini:   '#4285f4',
    };
    return map[provider] || '#888';
  }

  function makeInputCell(id, key) {
    if (isFreeModel(id)) {
      return `<td style="padding:3px 2px;text-align:center;">
        <span style="font-size:11px;color:#10b981;font-weight:600;">免费</span>
      </td>`;
    }
    const val = getPrice(id, key);
    // USD model with no override: show converted value, grey background hint
    const isAutoConverted = isUsdModel(id) && !isUsdOverridden(id);
    const bg = isAutoConverted ? '#f0f9ff' : '#fff';
    const title = isAutoConverted ? `原价 $${key === 'input'
      ? DEFAULT_MODELS.find(m => m.id === id).usdInput
      : DEFAULT_MODELS.find(m => m.id === id).usdOutput} USD × ${usdRate}` : '';
    return `<td style="padding:3px 2px;text-align:center;">
      <input type="number" min="0" step="0.01"
        value="${val}"
        data-id="${id}" data-key="${key}"
        title="${title}"
        style="width:54px;font-size:11px;border:1px solid #d1d5db;border-radius:3px;padding:1px 4px;text-align:right;background:${bg};color:#111;"
      />
    </td>`;
  }

  function renderMonthlyStats() {
    const key  = new Date().toISOString().slice(0, 7);
    const data = monthlyCostData && monthlyCostData[key];
    if (!data || !data.totalCount) return '';

    const month = new Date().getMonth() + 1;
    const providerRows = Object.entries(data.byProvider)
      .sort((a, b) => b[1].cost - a[1].cost)
      .map(([p, s]) => `<tr>
        <td style="padding:3px 4px;font-size:11px;color:#374151;">${p}</td>
        <td style="padding:3px 4px;font-size:11px;text-align:right;color:#6b7280;">${s.count}</td>
        <td style="padding:3px 4px;font-size:11px;text-align:right;color:#374151;">~¥${s.cost.toFixed(3)}</td>
      </tr>`).join('');

    return `
      <div style="margin-top:16px;padding-top:12px;border-top:1px solid #e5e7eb;">
        <div style="font-size:12px;font-weight:600;color:#374151;margin-bottom:8px;">本月用量（${month}月）</div>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:1px solid #e5e7eb;">
              <th style="text-align:left;padding:3px 4px;font-size:10px;color:#9ca3af;font-weight:500;">模型</th>
              <th style="text-align:right;padding:3px 4px;font-size:10px;color:#9ca3af;font-weight:500;">次数</th>
              <th style="text-align:right;padding:3px 4px;font-size:10px;color:#9ca3af;font-weight:500;">费用</th>
            </tr>
          </thead>
          <tbody>${providerRows}</tbody>
          <tfoot>
            <tr style="border-top:1px solid #e5e7eb;">
              <td style="padding:4px;font-size:11px;font-weight:600;color:#111827;">合计</td>
              <td style="padding:4px;font-size:11px;text-align:right;color:#6b7280;">${data.totalCount}</td>
              <td style="padding:4px;font-size:11px;font-weight:600;text-align:right;color:#111827;">~¥${data.totalCost.toFixed(3)}</td>
            </tr>
          </tfoot>
        </table>
      </div>`;
  }

  function render() {
    const panel = document.getElementById('glarity-price-mount');
    if (!panel) return;

    const models = sortedModels();

    const rows = models.map((m) => {
      return `<tr style="border-bottom:1px solid #f3f4f6;">
        <td style="padding:4px 4px 4px 2px;white-space:nowrap;max-width:130px;overflow:hidden;text-overflow:ellipsis;">
          <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${providerColor(m.provider)};margin-right:4px;vertical-align:middle;flex-shrink:0;"></span>
          <span style="font-size:11px;color:#374151;" title="${m.id}">${m.id}</span>
        </td>
        ${makeInputCell(m.id, 'input')}
        ${makeInputCell(m.id, 'output')}
      </tr>`;
    }).join('');

    const toggleLabel = hideUnconfigured ? '显示全部' : '隐藏未配置';
    const toggleTitle = hideUnconfigured ? '显示所有模型' : '仅显示已配置 API Key 的模型';

    panel.innerHTML = `
      <div class="glarity-price-panel" style="margin-top:24px;padding-top:20px;border-top:1px solid #e5e7eb;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <span style="font-size:14px;font-weight:700;color:#111827;letter-spacing:.2px;">模型比价</span>
        <button id="glarity-toggle-unconfigured"
          title="${toggleTitle}"
          style="padding:2px 8px;font-size:11px;border:1px solid #d1d5db;border-radius:4px;background:${hideUnconfigured ? '#f0f9ff' : '#fff'};color:${hideUnconfigured ? '#0369a1' : '#6b7280'};cursor:pointer;white-space:nowrap;"
        >${toggleLabel}</button>
      </div>

      <div style="margin-bottom:12px;padding:7px 8px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;">
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:11px;color:#92400e;white-space:nowrap;">$1 =</span>
          <input
            id="glarity-usd-rate"
            type="number" min="0.01" step="0.01"
            value="${usdRate}"
            style="width:60px;font-size:12px;font-weight:600;border:1px solid #fbbf24;border-radius:4px;padding:2px 5px;text-align:right;background:#fff;color:#92400e;"
          />
          <span style="font-size:11px;color:#92400e;">元</span>
          <button id="glarity-rate-refresh"
            style="margin-left:4px;padding:2px 8px;font-size:11px;border:1px solid #fbbf24;border-radius:4px;background:#fff;color:#92400e;cursor:pointer;white-space:nowrap;"
            ${rateRefreshing ? 'disabled' : ''}
          >${rateRefreshing ? '刷新中…' : '刷新汇率'}</button>
          <span style="font-size:10px;color:#b45309;margin-left:2px;">自动换算 OpenAI / Gemini</span>
        </div>
        <div style="margin-top:4px;font-size:10px;color:#b45309;">
          ${lastRateUpdate
            ? '上次更新：' + new Date(lastRateUpdate).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
            : '汇率未更新'}
        </div>
      </div>

      <div style="font-size:10px;color:#9ca3af;margin-bottom:8px;">元 / 1M tokens · 蓝色底=自动换算 · 可手动覆盖</div>
      <table style="width:100%;border-collapse:collapse;font-family:inherit;">
        <thead>
          <tr style="border-bottom:2px solid #e5e7eb;background:#f9fafb;">
            <th style="text-align:left;padding:5px 4px;font-size:11px;color:#6b7280;font-weight:600;">模型</th>
            <th style="text-align:center;padding:5px 2px;font-size:11px;color:#6b7280;font-weight:600;cursor:pointer;user-select:none;white-space:nowrap;"
                data-sort="input">输入${sortArrow('input')}</th>
            <th style="text-align:center;padding:5px 2px;font-size:11px;color:#6b7280;font-weight:600;cursor:pointer;user-select:none;white-space:nowrap;"
                data-sort="output">输出${sortArrow('output')}</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
      <div style="margin-top:10px;font-size:10px;color:#9ca3af;line-height:1.5;">
        点击列标题排序。手动修改某行价格后该行不再受汇率影响。
      </div>
      ${renderMonthlyStats()}
      </div>
    `;

    // Toggle unconfigured button
    const toggleBtn = panel.querySelector('#glarity-toggle-unconfigured');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', onToggleUnconfigured);
    }

    // USD rate input
    const rateInput = panel.querySelector('#glarity-usd-rate');
    if (rateInput) {
      rateInput.addEventListener('change', function () {
        onRateChange(this.value);
      });
    }

    // Rate refresh button
    const refreshBtn = panel.querySelector('#glarity-rate-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        fetchRate();
      });
    }

    // Sort click handlers
    panel.querySelectorAll('th[data-sort]').forEach(th => {
      th.addEventListener('click', function () {
        onSortClick(this.dataset.sort);
      });
    });

    // Price input change handlers
    panel.querySelectorAll('input[data-id]').forEach(input => {
      input.addEventListener('change', function () {
        onPriceChange(this.dataset.id, this.dataset.key, this.value);
      });
    });
  }

  // Init: wait for #glarity-price-mount (rendered by React, may not exist on DOMContentLoaded)
  function initWhenMounted() {
    if (document.getElementById('glarity-price-mount')) {
      loadAndRender();
      return;
    }
    const observer = new MutationObserver(function () {
      if (document.getElementById('glarity-price-mount')) {
        observer.disconnect();
        loadAndRender();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWhenMounted);
  } else {
    initWhenMounted();
  }
})();
