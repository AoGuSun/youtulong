const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);

function extractErrorPresentationBuilder() {
  const marker = 'var __glarityBuildErrorPresentation='
  const start = source.indexOf(marker)
  const end = source.indexOf(',__glarityBuildErrorCardPresentation=', start)
  assert.ok(
    start >= 0 && end > start,
    'expected content-script to define the shared error presentation builder'
  );
  return eval(`(${source.slice(start + marker.length, end)})`);
}

function extractErrorCardPresentationBuilder() {
  const buildErrorPresentation = extractErrorPresentationBuilder();
  const match = source.match(
    /__glarityBuildErrorCardPresentation=\(e,a,r=\{\}\)=>\{let i=__glarityBuildErrorPresentation\(e,r\);return\{titleKey:\/\^\(google\|bing\)\$\/\.test\(a\)\?`error_\$\{a\}_title`:"ai_not_responding",primaryText:i\.primaryText,followupKey:i\.followupKey\}\}/
  );
  assert.ok(match, 'expected content-script to define the shared error card presentation builder');
  return eval(
    `((__glarityBuildErrorPresentation)=>${match[0].replace(
      '__glarityBuildErrorCardPresentation=',
      ''
    )})`
  )(buildErrorPresentation);
}

function extractErrorCardBodyRendererSource() {
  const match = source.match(
    /__glarityRenderErrorCardBody=\(e,a,r,i,o\)=>\(0,e\.jsxs\)\(Ti,\{children:\[\(0,e\.jsx\)\(a,\{level:4,className:"glarity---f16",style:\{margin:"1rem 0"\},children:K1\(r\)\}\),\(0,e\.jsx\)\("div",\{style:\{margin:"1rem 0"\},children:i&&\(0,e\.jsx\)\("pre",\{style:\{background:"rgba\(255,61,84,0\.1\)",padding:"16px",margin:0,borderRadius:"8px"\},children:i\}\)\}\),\(0,e\.jsx\)\(I0,\{type:"primary",onClick:o,children:K1\("retry"\)\}\)\]\}\)/
  );
  assert.ok(match, 'expected content-script to define the shared error card body renderer');
  return match[0];
}

test('content-script maps common raw provider errors into friendly short messages', () => {
  const buildErrorPresentation = extractErrorPresentationBuilder();

  assert.equal(
    buildErrorPresentation('{"error":{"message":"Content Exists Risk","type":"invalid_request_error","code":"invalid_request_error"}}').primaryText,
    '⚡ 模型判定敏感'
  );
  assert.equal(
    buildErrorPresentation('{"status":402,"code":"FREE_QUOTA_USED_UP","message":"Insufficient balance"}').primaryText,
    '⚡ 免费额度已用完'
  );
  assert.equal(
    buildErrorPresentation('{"status":402,"code":"INSUFFICIENT_BALANCE","message":"Insufficient balance"}').primaryText,
    '⚡ 额度不足'
  );
  assert.equal(
    buildErrorPresentation('Failed to fetch').primaryText,
    '⚡ 网络连接失败'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"Incorrect API key provided","type":"invalid_request_error"}}').primaryText,
    '⚡ API Key 无效或已失效'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"deepseek API Key is required","type":"invalid_request_error"}}').primaryText,
    '⚡ API Key 未配置'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"model is required"}}').primaryText,
    '⚡ 模型配置无效'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"Rate limit reached","code":"429"}}').primaryText,
    '⚡ 请求过多，请稍后再试'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"This model maximum context length is 16385 tokens"}}').primaryText,
    '⚡ 内容过长，超出模型限制'
  );
});

test('content-script leaves ambiguous provider errors as sanitized provider text', () => {
  const buildErrorPresentation = extractErrorPresentationBuilder();

  assert.equal(
    buildErrorPresentation('{"error":{"message":"Request body is invalid","type":"invalid_request_error"}}').primaryText,
    'invalid_request_error: Request body is invalid'
  );
  assert.equal(
    buildErrorPresentation('{"status":401,"statusText":"Unauthorized"}').primaryText,
    '401 Unauthorized'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"Authorization: Bearer sk-test-secret failed","type":"provider_error"}}').primaryText,
    'provider_error: Authorization: Bearer [REDACTED] failed'
  );
});

test('shared error presentation builder preserves the requested follow-up key', () => {
  const buildErrorPresentation = extractErrorPresentationBuilder();

  assert.equal(
    buildErrorPresentation('{"error":{"message":"Content Exists Risk"}}').followupKey,
    'error_persists'
  );
  assert.equal(
    buildErrorPresentation('{"error":{"message":"Content Exists Risk"}}', {
      followupKey: 'guide_to_glarity_mode',
    }).followupKey,
    'guide_to_glarity_mode'
  );
});

test('shared error card presentation builder centralizes title and follow-up selection', () => {
  const buildErrorCardPresentation = extractErrorCardPresentationBuilder();

  assert.deepEqual(
    buildErrorCardPresentation('{"error":{"message":"Content Exists Risk"}}', 'google'),
    {
      titleKey: 'error_google_title',
      primaryText: '⚡ 模型判定敏感',
      followupKey: 'error_persists',
    }
  );
  assert.deepEqual(
    buildErrorCardPresentation('Failed to fetch', 'custom', {
      followupKey: 'guide_to_glarity_mode',
    }),
    {
      titleKey: 'ai_not_responding',
      primaryText: '⚡ 网络连接失败',
      followupKey: 'guide_to_glarity_mode',
    }
  );
});

test('shared error body renderer keeps raw provider payload fragments out of the card body contract', () => {
  const errorCardBodyRendererSource = extractErrorCardBodyRendererSource();

  assert.match(
    source,
    /__glarityBuildErrorPresentation=/,
    'expected friendly error regressions to keep asserting the shared error presentation builder'
  );
  assert.match(
    source,
    /__glarityBuildErrorCardPresentation=/,
    'expected friendly error regressions to keep asserting the shared error card presentation builder'
  );
  assert.doesNotMatch(
    errorCardBodyRendererSource,
    /Content Exists Risk/,
    'expected shared error card body rendering to consume normalized text rather than raw provider payload fragments'
  );
});

test('generic ai error cards render the normalized error text instead of the raw payload', () => {
  assert.match(
    source,
    /__glarityRenderErrorCardBody=\(e,a,r,i,o\)=>\(0,e\.jsxs\)\(Ti,\{children:\[\(0,e\.jsx\)\(a,\{level:4,className:"glarity---f16",style:\{margin:"1rem 0"\},children:K1\(r\)\}\),\(0,e\.jsx\)\("div",\{style:\{margin:"1rem 0"\},children:i&&\(0,e\.jsx\)\("pre",\{style:\{background:"rgba\(255,61,84,0\.1\)",padding:"16px",margin:0,borderRadius:"8px"\},children:i\}\)\}\),\(0,e\.jsx\)\(I0,\{type:"primary",onClick:o,children:K1\("retry"\)\}\)\]\}\)/,
    'expected content-script to define a shared error card body renderer'
  );
  assert.match(
    source,
    /ipn=\(e,a="",r\)=>\{let i=__glarityBuildErrorCardPresentation\(e,a\);return __glarityRenderErrorCardBody\(P3,wfe,i\.titleKey,i\.primaryText,r\)\};/,
    'expected generic ai error cards to reuse the shared error card body renderer'
  );
});

test('subtitle ai error cards render the normalized error text instead of the raw payload', () => {
  assert.match(
    source,
    /dpn=\(e,a,r\)=>\{let i=__glarityBuildErrorCardPresentation\(e,a\);return __glarityRenderErrorCardBody\(Ou,Ti\.Title,i\.titleKey,i\.primaryText,r\)\};/,
    'expected subtitle ai error cards to reuse the shared error card body renderer'
  );
});

test('legacy summary error cards render the normalized error text instead of the raw payload', () => {
  assert.match(
    source,
    /j=\(l1,i1=""\)=>\{let o1=__glarityBuildErrorCardPresentation\(l1,i1,\{followupKey:"guide_to_glarity_mode"\}\),d1=o1\.primaryText;return\(0,or\.jsx\)\(or\.Fragment,\{children:\(0,or\.jsxs\)\(Ti,/,
    'expected legacy summary error cards to reuse the shared card presentation builder'
  );
  assert.match(
    source,
    /\(0,or\.jsx\)\(VNa,\{level:4,className:"glarity---f16",style:\{margin:"1rem 0"\},children:K1\(o1\.titleKey\)\}\)/,
    'expected legacy summary error cards to render the shared title key'
  );
  assert.match(
    source,
    /\(0,or\.jsx\)\("div",\{style:\{margin:"1rem 0"\},children:d1&&\(0,or\.jsx\)\("pre",\{style:\{background:"rgba\(255,61,84,0\.1\)",padding:"16px",margin:0,borderRadius:"8px"\},children:d1\}\)\}\)/,
    'expected legacy summary error cards to render the normalized error text'
  );
});

test('generic ai error cards keep the follow-up hint on a gray block', () => {
  assert.match(
    source,
    /\(r==="google"\|\|i!=="glarity"\)&&\(0,P3\.jsx\)\("div",\{style:\{fontSize:18,color:"#5A6475",marginBottom:16,background:"#f5f5f5",padding:"16px",borderRadius:"8px"\},children:K1\("error_persists"\)\}\)/,
    'expected the follow-up hint block to receive the highlighted background style'
  );
});

test('subtitle ai error cards keep the follow-up hint on a gray block', () => {
  assert.match(
    source,
    /\(0,Ou\.jsx\)\("p",\{style:\{fontSize:18,color:"#5A6475",marginBottom:16,background:"#f5f5f5",padding:"16px",borderRadius:"8px"\},children:K1\("error_persists"\)\}\)/,
    'expected the subtitle follow-up hint block to receive the gray background style'
  );
});

test('legacy summary follow-up hint uses a dedicated light gray block', () => {
  assert.match(
    source,
    /q=l1=>\{let i1=__glarityBuildErrorCardPresentation\(l1,"",\{followupKey:"guide_to_glarity_mode"\}\);return m==="glarity"\?\(0,or\.jsx\)\(or\.Fragment,\{\}\):\(0,or\.jsx\)\(or\.Fragment,\{children:\(0,or\.jsx\)\(Ti,\{onClick:B,children:\(0,or\.jsx\)\("div",\{className:"glarity---text-left glarity---error-glarityModeText",style:\{background:"#f5f5f5",padding:"16px",borderRadius:"8px",color:"#5A6475"\},dangerouslySetInnerHTML:\{__html:K1\(i1\.followupKey\)\}\}\)\}\)\}\)/,
    'expected the legacy summary follow-up hint to render inside a dedicated light gray block'
  );
});

test('legacy summary non-openai error branch passes the raw error into the shared follow-up presenter', () => {
  assert.match(
    source,
    /\(0,or\.jsxs\)\(or\.Fragment,\{children:\[j\(a\),\(0,or\.jsx\)\(zV,\{\}\),q\(a\)\]\}\)/,
    'expected the legacy summary non-openai branch to forward the raw error into the shared follow-up presenter'
  );
});
