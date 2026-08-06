/**
 * Glarity Offline Patch
 * 去账号化 / 去遥测 / 订阅 Mock
 */
(function (global) {
  'use strict';

  // ── Mock 数据 ────────────────────────────────────────────
  var MOCK_USER = {
    status: 200,
    data: { email: 'local@private.local', email_verified: true, name: 'Local User', uid: 'local-uid-offline' }
  };
  var MOCK_TOKEN = { status: 200, data: { token: 'offline-local-token', expire: 9999999999999 } };
  var MOCK_PLAN = {
    status: 200,
    data: { planType: 'LOCAL_PROVIDER', expireDate: '2099-12-31', usedTokenCount: 0, totalTokenCount: 999999999 }
  };
  var MOCK_METER = {
    status: 200,
    data: [
      { product_item_type: 'LOCAL_PROVIDER_REQUESTS', used: 0, total: 999999999 },
      { product_item_type: 'LOCAL_PROVIDER_TOKENS',  used: 0, total: 999999999 }
    ]
  };
  var LEGACY_SERVICE_MATCHERS = [
    { match: '/api/user/token.issue', response: function () { return mockJson(MOCK_TOKEN); } },
    { match: '/api/user/sign.out', response: function () { return mockJson({ status: 200 }); } },
    { match: '/api/user', response: function () { return mockJson(MOCK_USER); } },
    { match: '/plan/current', response: function () { return mockJson(MOCK_PLAN); } },
    { match: '/plan/meter', response: function () { return mockJson(MOCK_METER); } },
    { match: '/product/list', response: function () { return mockJson({ status: 200, data: [] }); } },
    { match: '/new/chat/save', response: function () { return mockJson({ status: 200, data: { id: Date.now() } }); } },
    { match: '/new/chat/update', response: function () { return mockJson({ status: 200, data: { id: Date.now() } }); } },
    { match: '/new/chat/delete', response: function () { return mockJson({ status: 200, data: { id: Date.now() } }); } },
    { match: '/new/chat/page', response: function () { return mockJson({ status: 200, data: { records: [], total: 0, current: 1, size: 10 } }); } },
    { match: '/video/summary.cache', response: function () { return mockJson({ status: 200, data: null }); } },
    { match: '/chatai/qa.cache', response: function () { return mockJson({ status: 200, data: null }); } },
    { match: '/chapter/generate', response: function () { return mockJson({ status: 200, data: { content: '' } }); } },
    { match: '/register-websocket', response: function () { return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })); } }
  ];
  var TELEMETRY_MATCHERS = ['analytics', 'telemetry'].map(function (segment) {
    return '/' + segment + '/collect';
  });

  function mockJson(data, status) {
    return Promise.resolve(new Response(JSON.stringify(data), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json' }
    }));
  }

  // ── Fetch 拦截器 ──────────────────────────────────────────
  var _origFetch = global.fetch ? global.fetch.bind(global) : null;
  if (!_origFetch) return;

  global.fetch = function (url, opts) {
    var u = (typeof url === 'string' ? url : (url && url.url)) || '';
    var matcher;

    for (var i = 0; i < LEGACY_SERVICE_MATCHERS.length; i += 1) {
      matcher = LEGACY_SERVICE_MATCHERS[i];
      if (u.indexOf(matcher.match) >= 0) {
        return matcher.response();
      }
    }

    for (var j = 0; j < TELEMETRY_MATCHERS.length; j += 1) {
      if (u.indexOf(TELEMETRY_MATCHERS[j]) >= 0) {
        return mockJson({});
      }
    }

    // 空 URL 或 about:blank → 静默丢弃
    if (!u || u === 'about:blank') return mockJson({});

    return _origFetch(url, opts);
  };

  // ── 预写 token 和 userInfo 到 chrome.storage.local ───────
  // 保留离线模式下的本地身份占位，避免界面误导到旧账号流程。
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['token', 'userInfo'], function (result) {
      var updates = {};
      if (!result.token) {
        updates.token = 'offline-local-token';
      }
      if (!result.userInfo || !(result.userInfo.data)) {
        updates.userInfo = {
          timestamp: Date.now(),
          data: MOCK_USER
        };
      }
      if (Object.keys(updates).length > 0) {
        chrome.storage.local.set(updates);
      }
    });
  }

})(typeof self !== 'undefined' ? self : window);
