/**
 * API Test Panel — injected at the bottom of AI Provider (key="provider") tab pane
 *
 * Strategy:
 *   1. Locate pane via [id$="-panel-provider"]
 *   2. Append panel at the bottom (normal block flow, no layout changes)
 *   3. MutationObserver guards against React re-renders
 *
 * The panel only appears when the provider tab is visible;
 * Ant Design hides inactive panes automatically.
 */
(function () {
  'use strict';

  var PANEL_ID = 'api-test-panel';
  var PANE_SELECTOR = '[id$="-panel-provider"]';

  // ── Provider definitions ──────────────────────────────────
  var PROVIDERS = {
    openai:   { name: 'OpenAI',   host: 'https://api.openai.com',   path: '/v1/chat/completions', model: 'gpt-4o-mini', auth: 'bearer' },
    deepseek: { name: 'DeepSeek', host: 'https://api.deepseek.com', path: '/chat/completions',    model: 'deepseek-flash', auth: 'bearer' },
    moonshot: { name: 'Kimi',     host: 'https://api.moonshot.cn',  path: '/v1/chat/completions', model: 'moonshot-v1-8k', auth: 'bearer' },
    qwen:    { name: 'Qwen',     host: 'https://dashscope.aliyuncs.com', path: '/compatible-mode/v1/chat/completions', model: 'qwen-flash', auth: 'bearer' },
    google:  { name: 'Gemini',   host: 'https://generativelanguage.googleapis.com', path: '/v1/models', model: '', auth: 'gemini' },
    minimax: { name: 'MiniMax',  host: 'https://api.minimax.chat', path: '/v1/chat/completions', model: 'MiniMax-M2.5', auth: 'bearer' }
  };

  // ── Test functions ────────────────────────────────────────
  function normalizeDeepSeekPayload(model) {
    var cleanModel = typeof model === 'string' ? model.trim() : '';
    if (cleanModel === 'deepseek-flash') {
      return {
        model: 'deepseek-flash',
        thinking: { type: 'disabled' }
      };
    }
    if (cleanModel === 'deepseek-flash_thinking') {
      return {
        model: 'deepseek-flash',
        thinking: { type: 'enabled' }
      };
    }
    if (!cleanModel || cleanModel === 'deepseek-v4-flash' || cleanModel === 'deepseek-chat') {
      return {
        model: 'deepseek-flash',
        thinking: { type: 'disabled' }
      };
    }
    if (cleanModel === 'deepseek-v4-flash_thinking' || cleanModel === 'deepseek-reasoner') {
      return {
        model: 'deepseek-flash',
        thinking: { type: 'enabled' }
      };
    }
    return { model: cleanModel };
  }

  function resolveBearerRequestUrl(cfg, pDef) {
    if (cfg.apiUrl && String(cfg.apiUrl).trim()) return String(cfg.apiUrl).trim();
    var host = (cfg.apiHost || pDef.host).replace(/\/+$/, '');
    var path = cfg.apiPath || pDef.path;
    return host + (path ? (path.charAt(0) === '/' ? path : '/' + path) : '');
  }

  function testBearer(cfg, pDef) {
    var requestUrl = resolveBearerRequestUrl(cfg, pDef);
    var model = cfg.model || pDef.model;
    var payload = { model: model, max_tokens: 5, messages: [{ role: 'user', content: 'Hi' }], stream: false };
    if (pDef.name === 'DeepSeek') {
      var deepseekPayload = normalizeDeepSeekPayload(model);
      payload.model = deepseekPayload.model;
      if (deepseekPayload.thinking) payload.thinking = deepseekPayload.thinking;
    }
    return fetch(requestUrl, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + cfg.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().then(function (j) {
        if (r.ok) return { ok: true };
        return { ok: false, error: (j.error && j.error.message) || r.statusText };
      }).catch(function () {
        return r.ok ? { ok: true } : { ok: false, error: r.status + ' ' + r.statusText };
      });
    });
  }

  function testGemini(cfg, pDef) {
    var host = cfg.apiHost || pDef.host;
    return fetch(host + '/v1/models?key=' + cfg.apiKey).then(function (r) {
      if (r.ok) return { ok: true };
      return r.json().then(function (j) {
        return { ok: false, error: (j.error && j.error.message) || r.statusText };
      }).catch(function () {
        return { ok: false, error: r.status + ' ' + r.statusText };
      });
    });
  }

  function testOne(name, cfg) {
    var p = PROVIDERS[name];
    if (!p) return Promise.resolve({ ok: false, error: 'unknown' });
    return (p.auth === 'gemini' ? testGemini(cfg, p) : testBearer(cfg, p));
  }

  // ── Panel UI creation ─────────────────────────────────────
  function createPanel() {
    var box = document.createElement('div');
    box.id = PANEL_ID;
    box.style.cssText = [
      'margin:24px 0 0 0',
      'padding:16px 20px',
      'width:100%',
      'box-sizing:border-box',
      'background:#fff',
      'border:1px solid #e8e8e8',
      'border-radius:8px',
      'box-shadow:0 2px 8px rgba(0,0,0,0.08)',
      'font-size:13px',
      'line-height:1.8'
    ].join(';');

    var title = document.createElement('div');
    title.style.cssText = 'font-weight:600;font-size:14px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;';
    title.className = 'api-test-title';
    title.innerHTML = 'API Status';

    var btn = document.createElement('span');
    btn.className = 'api-test-retest';
    btn.textContent = 'Retest';
    btn.style.cssText = 'font-weight:400;font-size:12px;color:#1677ff;cursor:pointer;';
    btn.onmouseover = function () { btn.style.textDecoration = 'underline'; };
    btn.onmouseout  = function () { btn.style.textDecoration = 'none'; };
    btn.onclick = runTests;
    title.appendChild(btn);

    var results = document.createElement('div');
    results.id = 'api-test-results';

    box.appendChild(title);
    box.appendChild(results);
    return box;
  }

  // ── Core: inject panel at the bottom of provider pane ─────
  function injectIntoPane() {
    if (document.getElementById(PANEL_ID)) return true;

    var pane = document.querySelector(PANE_SELECTOR);
    if (!pane) return false;
    if (!pane.firstElementChild) return false;

    pane.appendChild(createPanel());
    return true;
  }

  // ── Test runner ───────────────────────────────────────────
  function runTests() {
    var results = document.getElementById('api-test-results');
    if (!results) return;
    results.innerHTML = '<span class="api-test-pending">Testing...</span>';

    chrome.storage.local.get('configs', function (data) {
      var pc = data.configs;
      if (!pc) {
        results.innerHTML = '<span class="api-test-muted">No configs</span>';
        return;
      }
      if (pc.configs) pc = pc.configs;

      var lines = [];
      var names = Object.keys(PROVIDERS);
      var done = 0;

      names.forEach(function (name, idx) {
        var cfg = pc[name];

        if (!cfg || !cfg.apiKey) {
          lines[idx] = '<div class="api-test-line api-test-muted">' + PROVIDERS[name].name + ' <span class="api-test-result">--</span></div>';
          done++;
          if (done === names.length) renderLines(lines, results);
          return;
        }

        lines[idx] = '<div class="api-test-line api-test-pending">' + PROVIDERS[name].name + ' <span class="api-test-result">...</span></div>';
        renderLines(lines, results);

        var t0 = Date.now();
        testOne(name, cfg)
          .then(function (r) {
            var ms = Date.now() - t0;
            if (r.ok) {
              lines[idx] = '<div class="api-test-line api-test-ok">' + PROVIDERS[name].name + ' <span class="api-test-result">OK ' + ms + 'ms</span></div>';
            } else {
              var err = escHtml((r.error || 'fail').substring(0, 30));
              lines[idx] = '<div class="api-test-line api-test-fail">' + PROVIDERS[name].name + ' <span class="api-test-result">FAIL</span></div>' +
                '<div class="api-test-error">' + err + '</div>';
            }
          })
          .catch(function () {
            lines[idx] = '<div class="api-test-line api-test-fail">' + PROVIDERS[name].name + ' <span class="api-test-result">ERR</span></div>';
          })
          .finally(function () {
            done++;
            renderLines(lines, results);
          });
      });
    });
  }

  function renderLines(lines, container) {
    container.innerHTML = lines.filter(Boolean).join('');
  }

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── CSS: hide "more ways+" button ─────────────────────────
  function injectCSS() {
    var style = document.createElement('style');
    style.textContent = [
      '.glarity---text-center{display:none!important}',
      '.api-test-result{float:right;font-weight:500}',
      '.api-test-error{color:#ff7875;font-size:11px;margin:-4px 0 2px;word-break:break-all}',
      '.api-test-muted{color:#999}',
      '.api-test-pending{color:#faad14}',
      '.api-test-ok{color:#52c41a}',
      '.api-test-fail{color:#ff4d4f}',
      '.glarity--dark #api-test-panel{background:#181818!important;border-color:rgba(255,255,255,.16)!important;color:#e8e8e8!important;box-shadow:none!important}',
      '.glarity--dark #api-test-panel .api-test-title{color:#f5f7fa}',
      '.glarity--dark #api-test-panel .api-test-retest{color:#9ac1fa!important}',
      '.glarity--dark #api-test-panel #api-test-results .api-test-muted{color:#8f98a3!important}',
      '.glarity--dark #api-test-panel #api-test-results .api-test-ok{color:#6ee7a8!important}',
      '.glarity--dark #api-test-panel #api-test-results .api-test-pending{color:#f4bf75!important}'
    ].join('');
    document.head.appendChild(style);
  }

  // ── Observer guardian ─────────────────────────────────────
  var testsFired = false;
  var guardRAF = 0;

  function guardCheck() {
    if (!document.getElementById(PANEL_ID) && document.querySelector(PANE_SELECTOR)) {
      if (injectIntoPane() && !testsFired) {
        testsFired = true;
        setTimeout(runTests, 800);
      }
    }
  }

  function startGuardian() {
    guardCheck();

    var observer = new MutationObserver(function () {
      if (guardRAF) return;
      guardRAF = requestAnimationFrame(function () {
        guardRAF = 0;
        guardCheck();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    injectCSS();
    startGuardian();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
