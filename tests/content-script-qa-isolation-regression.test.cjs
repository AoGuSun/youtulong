const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8'
);
const contentScriptCss = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.css'),
  'utf8'
);

const eeaStart = source.indexOf('function EEa(e){');
const eeaEnd = source.indexOf('var w$t,Ys,mR1,i5t,oG,AT0,c5t,y$t', eeaStart);
const eeaSource = eeaStart >= 0 && eeaEnd > eeaStart ? source.slice(eeaStart, eeaEnd) : '';
const aeaStart = source.indexOf('function AEa(e){');
const aeaEnd = source.indexOf('function BEa', aeaStart);
const aeaSource = aeaStart >= 0 && aeaEnd > aeaStart ? source.slice(aeaStart, aeaEnd) : '';
const tzaStart = source.indexOf('function Tza({currentTranscript:e,modeData:a}){');
const tzaEnd = source.indexOf('var PR1,nF,_D0,jD0', tzaStart);
const tzaSource = tzaStart >= 0 && tzaEnd > tzaStart ? source.slice(tzaStart, tzaEnd) : '';
const fAskStart = source.indexOf('function F$t(e){');
const fAskEnd = source.indexOf('var on1,IQ,jT0', fAskStart);
const fAskSource = fAskStart >= 0 && fAskEnd > fAskStart ? source.slice(fAskStart, fAskEnd) : '';
const qzaStart = source.indexOf('Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{');
const qzaEnd = source.indexOf('},ort=(0,bG.memo)(Qza)});', qzaStart);
const qzaSource = qzaStart >= 0 && qzaEnd > qzaStart ? source.slice(qzaStart, qzaEnd) : '';

test('qa panel uses its own request channel name instead of generic summary hook state', () => {
  assert.match(
    eeaSource,
    /id\(I\)/,
    'expected QA panel to initialize request hook with qaSummary channel name'
  );
});

test('main summary panel uses its own request channel name instead of the generic summary hook state', () => {
  assert.doesNotMatch(
    aeaSource,
    /setStatus:a1\}=id\(\)/,
    'expected main summary panel to stop using the generic request hook state'
  );
  assert.match(
    aeaSource,
    /setStatus:a1\}=id\([A-Za-z0-9_]+\)/,
    'expected main summary panel to initialize request hook with its own request channel name'
  );
});

test('main summary requests preserve their dedicated request channel name when dispatching', () => {
  assert.match(
    aeaSource,
    /j\(\{summaryContent:vt\(O1\(\{\},F1\),\{name:[A-Za-z0-9_]+/,
    'expected main summary requests to stamp a dedicated channel name onto summaryContent before dispatch'
  );
});

test('qa input is not disabled by parent summary queryStatus', () => {
  assert.doesNotMatch(
    eeaSource,
    /AT0\.includes\(r\|\|""\)/,
    'expected QA input/button to stop depending on parent summary queryStatus'
  );
});

test('faq list panel uses its own request channel name instead of generic summary hook state', () => {
  assert.doesNotMatch(
    tzaSource,
    /componentConversationId:f\}=id\(\)/,
    'expected FAQ list panel to stop using the generic request hook state'
  );
  assert.match(
    tzaSource,
    /componentConversationId:f\}=id\([A-Za-z]\)/,
    'expected FAQ list panel to initialize request hook with its own request channel name'
  );
});

test('faq list panel restores its own cached Q-A payload before firing a fresh request', () => {
  assert.match(
    tzaSource,
    /summaryType:"faq_summary"/,
    'expected the top-level FAQ block to use its own faq_summary cache type instead of the raw summary cache type'
  );
  assert.match(
    tzaSource,
    /glarityTzaRestoreFromCache=L2\(\(\)=>g1\(null,null,function\*\(\)\{let C=yield Rn\(\)\.catch\(\(\)=>glarityTzaUserConfig\),z=__glarityCreateSummaryRequestAssembly\(\{userConfig:C,siteKind:ll\(\),mode:\(a==null\?void 0:a\.mode\)\|\|"",model:\(a==null\?void 0:a\.model\)\|\|"",pathname:window\.location\.pathname,cache:window\.GlarityCache\}\),B=__glarityCreateQaSessionAdapter/,
    'expected the top-level FAQ cache restore helper to refresh Options language before checking faq_summary cache'
  );
  assert.match(
    tzaSource,
    /N=yield B\.trySharedCacheFallback\(\);if\(!N\)return!1;i\(\{text:N\}\),d\("done"\);return!0\}\)\)/,
    'expected the top-level FAQ block to expose a dedicated shared-cache restore helper before it falls back to a live request'
  );
  assert.match(
    tzaSource,
    /useEffect\)\(\(\)=>\{if\(glarityTzaManualRefreshing\)return;if\(glarityTzaHasAnswer\)return;if\(glarityTzaStoredQaText\)\{i\(\{text:glarityTzaStoredQaText\}\),d\("done"\);return\}let C=!1;glarityTzaRestoreFromCache\(\)\.then\(z=>\{if\(C\|\|z\)return;W\(\)\}\)\.catch\(\(\)=>\{C\|\|W\(\)\}\);return\(\)=>\{C=!0\}\},\[glarityTzaHasAnswer,glarityTzaStoredQaText,glarityTzaManualRefreshing\]\)/,
    'expected the top-level FAQ block to consult preserved Q-A text and shared cache before issuing a new request, except during manual refresh'
  );
});

test('faq list panel preserves an existing in-memory Q-A answer on remount', () => {
  assert.match(
    tzaSource,
    /glarityTzaHasAnswer=!!\(\(r==null\?void 0:r\.text\)&&String\(r\.text\)\.trim\(\)\)/,
    'expected the top-level FAQ block to detect an existing in-memory Q-A answer before restore/regenerate'
  );
  assert.match(
    tzaSource,
    /useEffect\)\(\(\)=>\{if\(glarityTzaManualRefreshing\)return;if\(glarityTzaHasAnswer\)return;if\(glarityTzaStoredQaText\)\{i\(\{text:glarityTzaStoredQaText\}\),d\("done"\);return\}let C=!1;glarityTzaRestoreFromCache\(\)\.then\(z=>\{if\(C\|\|z\)return;W\(\)\}\)\.catch\(\(\)=>\{C\|\|W\(\)\}\);return\(\)=>\{C=!0\}\},\[glarityTzaHasAnswer,glarityTzaStoredQaText,glarityTzaManualRefreshing\]\)/,
    'expected the top-level FAQ block to skip cache restore and live faqList generation when an existing answer is already available, unless a manual refresh is active'
  );
});

test('faq list panel restores preserved YouTube Q-A text after summary refresh remounts the tab shell', () => {
  assert.match(
    tzaSource,
    /glarityTzaCurrentVideoId=\(\(\)=>\{try\{let C=new URL\(window\.location\.href\);return C\.searchParams\.get\("v"\)\|\|""\}catch\(C\)\{return""\}\}\)\(\)/,
    'expected the top-level FAQ block to scope preserved YouTube Q-A text to the current video id'
  );
  assert.match(
    tzaSource,
    /glarityTzaStoredQaText=typeof\(y==null\?void 0:y\.qand_a\)==="string"&&\(!glarityTzaCurrentVideoId\|\|!\(y!=null&&y\.video_code\)\|\|y\.video_code===glarityTzaCurrentVideoId\)\?y\.qand_a:""/,
    'expected the top-level FAQ block to read preserved qand_a text only from the current video'
  );
  assert.match(
    tzaSource,
    /if\(glarityTzaStoredQaText\)\{i\(\{text:glarityTzaStoredQaText\}\),d\("done"\);return\}/,
    'expected the top-level FAQ block to restore preserved Q-A text before cache restore or live faqList generation'
  );
  assert.match(
    tzaSource,
    /\[glarityTzaHasAnswer,glarityTzaStoredQaText,glarityTzaManualRefreshing\]/,
    'expected the restore effect to rerun when preserved Q-A text becomes available and to respect manual refresh state'
  );
});

test('faq list panel consumes manual Q-A refresh without falling back to cached default answers', () => {
  assert.match(
    tzaSource,
    /glarityTzaRetry=Re\(C=>C\.retry\)/,
    'expected the default Q1-Q4 block to subscribe to the shared retry signal'
  );
  assert.match(
    tzaSource,
    /glarityTzaConsumedRetryRef=\(0,PR1\.useRef\)\(0\)/,
    'expected manual Q-A refresh to guard against replaying the same retry tick on remount'
  );
  assert.match(
    tzaSource,
    /\(glarityTzaRetry==null\?void 0:glarityTzaRetry\.name\)===Y&&C>0&&glarityTzaConsumedRetryRef\.current!==C&&\(glarityTzaConsumedRetryRef\.current=C,glarityTzaSetManualRefreshing\(!0\),d\("progress"\),W\(\)\)/,
    'expected manual Q-A refresh to force a live faqList request instead of restoring cached Q1-Q4 answers'
  );
});

test('faq list manual refresh keeps loading instead of flashing stale preserved Q-A text', () => {
  assert.match(
    tzaSource,
    /\[glarityTzaManualRefreshing,glarityTzaSetManualRefreshing\]=\(0,PR1\.useState\)\(!1\)/,
    'expected manual Q-A refresh to own a local refreshing flag'
  );
  assert.match(
    tzaSource,
    /if\(glarityTzaManualRefreshing\)return;/,
    'expected the preserved/cache restore effect to stay disabled while a manual Q-A refresh is in flight'
  );
  assert.match(
    tzaSource,
    /\[glarityTzaHasAnswer,glarityTzaStoredQaText,glarityTzaManualRefreshing\]/,
    'expected the restore effect to be explicitly keyed by the manual refresh guard'
  );
  assert.match(
    tzaSource,
    /glarityTzaSetManualRefreshing\(!0\),d\("progress"\),W\(\)/,
    'expected manual Q-A refresh to enter a guarded loading state before requesting new Q-A content'
  );
  assert.match(
    tzaSource,
    /\(o==="done"\|\|o==="error"\)&&glarityTzaSetManualRefreshing\(!1\)/,
    'expected the manual refresh guard to release only when the new Q-A request reaches a terminal state'
  );
});

test('qa shared-cache fallback prefers prompt-aware recent cache within the qa namespace', () => {
  assert.match(
    source,
    /getCacheByPriority\(window\.location\.href,R,o,E\):yield W\.getCache\(window\.location\.href,a,o\)/,
    'expected the legacy QA session adapter to prefer prompt-aware and language-aware priority cache lookup before falling back to the current provider cache entry'
  );
  assert.match(
    source,
    /x==null\?void 0:x\.promptSignature[\s\S]*x==null\?void 0:x\.promptText[\s\S]*x==null\?void 0:x\.promptProfile/,
    'expected the legacy QA session adapter to include the prompt signature, including configured language, in the faq_summary prompt hash source'
  );
  assert.match(
    source,
    /if\(o==="faq_summary"&&E&&D&&D\.language!==E\)return"";/,
    'expected the legacy QA session adapter to reject direct provider faq_summary cache hits from a different target language'
  );
});

test('faq list request carries the configured Glarity language into the background request data', () => {
  assert.match(
    tzaSource,
    /glarityTzaUserConfig=Re\([A-Za-z]=>[A-Za-z]\.userConfig\)/,
    'expected the default Q-A block to read Options userConfig instead of relying on transcript language'
  );
  assert.match(
    tzaSource,
    /glarityTzaRequestAssembly=__glarityCreateSummaryRequestAssembly\(\{userConfig:glarityTzaUserConfig,siteKind:ll\(\),mode:\(a==null\?void 0:a\.mode\)\|\|"",model:\(a==null\?void 0:a\.model\)\|\|"",pathname:window\.location\.pathname,cache:window\.GlarityCache\}\)/,
    'expected the default Q-A block to reuse the summary request assembly to resolve configured output language'
  );
  assert.match(
    tzaSource,
    /resolvePromptContext:glarityTzaResolvePromptContext/,
    'expected the Q-A cache adapter to receive the same target-language prompt context as the live request'
  );
  assert.match(
    tzaSource,
    /let C=\(e==null\?void 0:e\.map\(N=>N\.text\)\.join\("\."\)\)\|\|"",glarityTzaLatestUserConfig=yield Rn\(\)\.catch\(\(\)=>glarityTzaUserConfig\),glarityTzaLatestRequestAssembly=__glarityCreateSummaryRequestAssembly/,
    'expected the live faqList request to resolve the configured target language before dispatch'
  );
  assert.match(
    tzaSource,
    /glarityTzaLatestUserConfig=yield Rn\(\)\.catch\(\(\)=>glarityTzaUserConfig\)/,
    'expected the live faqList request to refresh Options language from storage before dispatch'
  );
  assert.match(
    tzaSource,
    /userConfig:glarityTzaLatestUserConfig,siteKind:ll\(\),mode:\(a==null\?void 0:a\.mode\)\|\|"",model:\(a==null\?void 0:a\.model\)\|\|"",pathname:window\.location\.pathname,cache:window\.GlarityCache/,
    'expected the live faqList request to resolve language from the freshly loaded Options config'
  );
  assert.match(
    tzaSource,
    /summaryContent:\{name:Y,language:B,data:/,
    'expected faqList summaryContent to carry target language at the top level for background routing'
  );
  assert.match(
    tzaSource,
    /language:B,translationLangCode:B,promptProfile:`faqList:\$\{B\}`/,
    'expected faqList request data to carry target language and a language-scoped prompt profile'
  );
});

test('ai ask panel uses its own request channel name and qa adapter instead of generic summary hook state', () => {
  assert.doesNotMatch(
    fAskSource,
    /=id\(\),\[y,W\]=\(0,on1\.useState\)\(\);/,
    'expected aiAsk panel to stop using the generic request hook state'
  );
  assert.match(
    fAskSource,
    /=id\([A-Za-z]\),glarityFAiAskAdapter=__glarityCreateQaSessionAdapter/,
    'expected aiAsk panel to initialize request hook with its own request channel name and wire a QA adapter boundary'
  );
});

test('qa panel stops loading when the qaSummary request reaches success', () => {
  assert.doesNotMatch(
    eeaSource,
    /if\(x==="success"\|\|x==="progress"\)\{a1\(!0\),i&&i\(!0\);return\}/,
    'expected qaSummary success to stop the local loading state instead of keeping it spinning'
  );
});

test('ai ask panel treats success as a terminal visible-answer state through the qa adapter', () => {
  assert.doesNotMatch(
    fAskSource,
    /I==="done"\?\(W\(u\),o&&o\(u\)\):I==="success"\|\|I==="error"&&i&&i\(m\)/,
    'expected aiAsk success to stop waiting for DONE only'
  );
  assert.match(
    fAskSource,
    /glarityFAiAskAdapter\.resolveVisibleState\(\).*x==="success"\?\(W\(u\),o&&o\(u\)\):x==="failed"&&i&&i\(m\)/s,
    'expected aiAsk to settle the visible answer through the QA adapter on success and failed states'
  );
});

test('multi-provider summary item uses its own request channel name instead of generic summary hook state', () => {
  assert.doesNotMatch(
    qzaSource,
    /setStatus:Xs\}=id\(\)/,
    'expected provider summary item to stop using the generic request hook state'
  );
  assert.match(
    qzaSource,
    /setStatus:Xs\}=id\([A-Za-z0-9_]+\)/,
    'expected provider summary item to initialize request hook with its own request channel name'
  );
});

test('multi-provider summary item stamps its dedicated channel name before dispatching summary requests', () => {
  assert.match(
    qzaSource,
    /W\(\{summaryContent:vt\(O1\(\{\},glarityQzaPageBridge\.mergeRuntime\(P\)\),\{name:[A-Za-z0-9_]+/,
    'expected provider summary item to stamp a dedicated channel name onto summaryContent before dispatch'
  );
});

test('qa page owns an internal bottom input dock layout without changing request ownership', () => {
  assert.match(
    source,
    /className:"glarity--qa-page"/,
    'expected the Q-A branch to expose a dedicated internal page layout boundary'
  );
  assert.match(
    eeaSource,
    /"glarity--section glarity--content__chat glarity--qa-chat-panel"/,
    'expected the Q-A ask component to expose a scoped chat panel class for layout only'
  );
  assert.match(
    eeaSource,
    /"glarity--chat glarity--qa-chat-scroll"/,
    'expected the Q-A chat transcript area to be separable from the bottom input dock'
  );
  assert.match(
    eeaSource,
    /className:"glarity--qa-input-dock"/,
    'expected the Q-A input compact control to be targetable as the bottom dock'
  );
  assert.match(
    eeaSource,
    /I="qaSummary"[\s\S]*summaryType:"qa_summary"/,
    'expected the layout change to preserve the qaSummary / qa_summary request ownership'
  );
});

test('qa default answers and follow-up chat share the same scroll area above the bottom dock', () => {
  assert.match(
    source,
    /glarityKr1FaqContent=E&&E\.length>0\?\(0,Y3\.jsx\)\(_D0/,
    'expected KR1 to build the default Q1-Q4 block as content for the Q-A scroll area'
  );
  assert.match(
    source,
    /qaContent:glarityKr1FaqContent/,
    'expected KR1 to pass the default Q1-Q4 block into EEa instead of rendering it as a sibling above the input component'
  );
  assert.match(
    eeaSource,
    /qaContent:glarityEEaQaContent/,
    'expected EEa to receive the default Q1-Q4 content for the shared scroll area'
  );
  assert.match(
    eeaSource,
    /className:\(0,w\$t\.default\)\("glarity--chat glarity--qa-chat-scroll"\)[\s\S]*children:\[glarityEEaQaContent,/,
    'expected the Q1-Q4 content to render inside the Q-A scroll area before follow-up chat records'
  );
});

test('qa follow-up chat uses smart latest-message following instead of forced bottom locking', () => {
  assert.match(
    source,
    /"glarity--chat glarity--qa-chat-scroll"/,
    'expected Q-A follow-up chat to keep using the dedicated internal scroll container'
  );
  assert.match(
    source,
    /className:"glarity--qa-input-dock"/,
    'expected Q-A follow-up input to keep using the fixed bottom input dock'
  );
  assert.match(
    source,
    /__glarityQaChatAutoScrollBound/,
    'expected content-script to install one guarded Q-A chat auto-scroll handler'
  );
  assert.match(
    source,
    /__glarityQaFollowLatestState/,
    'expected Q-A latest-message following to expose one shared state object for tab switching and stream updates'
  );
  assert.match(
    source,
    /MutationObserver/,
    'expected Q-A chat auto-scroll to observe streamed assistant text and appended messages'
  );
  assert.match(
    source,
    /addEventListener\("scroll"/,
    'expected Q-A chat scroll area to listen for user scrolling so manual reading can pause latest-message following'
  );
  assert.match(
    source,
    /scrollHeight-[A-Za-z_$][\w$]*\.clientHeight-[A-Za-z_$][\w$]*\.scrollTop<=24/,
    'expected Q-A latest-message following to use a small bottom-distance threshold instead of exact-pixel locking'
  );
  assert.match(
    source,
    /let e="\.glarity--qa-input-dock"[\s\S]{0,2400}document\.addEventListener\("click"[\s\S]{0,320}closest\(e\)&&[A-Za-z_$][\w$]*\.target\.closest\("button"\)&&f\(\)/,
    'expected Q-A send-button clicks, not ordinary input focus, to enter latest-message following'
  );
  assert.match(
    source,
    /let e="\.glarity--qa-input-dock"[\s\S]{0,2200}document\.addEventListener\("keydown"[\s\S]{0,260}key==="Enter"[\s\S]{0,180}closest\(e\)&&f\(\)/,
    'expected Enter submit inside the Q-A input dock to enter latest-message following'
  );
  assert.match(
    source,
    /r="\.glarity--segmented-item"[\s\S]{0,2400}Z=\(\)=>\{window\.__glarityQaFollowLatestState\.following=!1\}[\s\S]{0,900}closest\(r\)&&Z\(\)/,
    'expected top-tab switching to clear Q-A latest-message following so Q-A can reset to the top'
  );
  assert.match(
    source,
    /scrollTo\(\{top:[^}]*scrollHeight,behavior:"auto"\}\)/,
    'expected Q-A chat auto-scroll to jump to the latest message without smooth lag'
  );
  assert.match(
    source,
    /scrollTop=[^;]*scrollHeight/,
    'expected Q-A chat auto-scroll to include a scrollTop fallback'
  );
  assert.doesNotMatch(
    source,
    /Date\.now\(\)-[A-Za-z_$][\w$]*<9e4/,
    'expected Q-A latest-message following not to rely on a 90-second forced bottom-lock window'
  );
  assert.doesNotMatch(
    source,
    /addEventListener\("input"[\s\S]{0,220}glarity--qa-input-dock/,
    'expected ordinary typing/focusing in the Q-A input dock not to force the panel to the bottom'
  );
});

test('qa bottom input dock styles are scoped to the Q-A page only', () => {
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page\{/,
    'expected content-script css to define the Q-A page layout boundary'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-input-dock\{/,
    'expected the bottom input dock style to be scoped under the Q-A page'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /(^|})\.glarity--qa-input-dock\{/,
    'expected no global input dock rule outside the Q-A page boundary'
  );
});

test('qa default FAQ markdown uses scoped grayscale reading hierarchy', () => {
  const compactCss = contentScriptCss.replace(/\s+/g, '');
  const compactSource = source.replace(/\s+/g, '');
  const faqQuestionRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdownh3,[^{}]*\.glarity--faq-markdownh6\{[^}]*color:#0F0F0F!important[^}]*font-weight:700!important[^}]*font-size:17px!important[^}]*line-height:1\.3!important[^}]*margin:10px09px!important/;
  const faqDetailRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdownp\{[^}]*color:#5F6368!important[^}]*font-weight:400!important[^}]*font-size:14px!important[^}]*line-height:1\.4!important[^}]*margin:0016px!important/;
  const faqLeadRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdownpstrong:first-child\{[^}]*color:#0F0F0F!important[^}]*font-weight:500!important[^}]*font-size:14px!important[^}]*line-height:1\.3!important[^}]*display:block!important[^}]*margin-bottom:0!important/;
  const faqFirstQuestionRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdown>h3:first-child,[^{}]*\.glarity--faq-markdown>h6:first-child\{[^}]*margin-top:0!important/;
  const faqTopRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\{[^}]*padding-top:0!important[^}]*margin-top:0!important/;
  const faqMarkdownTopRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdown\{[^}]*margin-top:0!important/;
  const faqDividerRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdownh3:not\(:first-child\),[^{}]*\.glarity--faq-markdownh6:not\(:first-child\)\{[^}]*border-top:1pxsolid#EDEFF2[^}]*padding-top:14px!important/;
  const faqBottomDividerRule = /#GlarityStretchableBox\.glarity--qa-page\.glarity--qa-chat-scroll\.glarity--faq__list\.glarity--faq-markdown>:last-child\{[^}]*border-bottom:1pxsolid#EDEFF2[^}]*padding-bottom:14px!important/;

  assert.match(compactCss, faqQuestionRule);
  assert.match(compactSource, faqQuestionRule);
  assert.match(compactCss, faqDetailRule);
  assert.match(compactSource, faqDetailRule);
  assert.match(compactCss, faqLeadRule);
  assert.match(compactSource, faqLeadRule);
  assert.match(compactCss, faqFirstQuestionRule);
  assert.match(compactSource, faqFirstQuestionRule);
  assert.match(compactCss, faqTopRule);
  assert.match(compactSource, faqTopRule);
  assert.match(compactCss, faqMarkdownTopRule);
  assert.match(compactSource, faqMarkdownTopRule);
  assert.match(compactCss, faqDividerRule);
  assert.match(compactSource, faqDividerRule);
  assert.match(compactCss, faqBottomDividerRule);
  assert.match(compactSource, faqBottomDividerRule);

  assert.doesNotMatch(
    contentScriptCss,
    /(^|})\.glarity--faq-markdown (h3|h4|h5|h6|p|strong)\{/,
    'expected FAQ readability rules to remain scoped under the Glarity panel and FAQ list boundaries'
  );
  assert.doesNotMatch(
    compactCss,
    /#GlarityStretchableBox\.glarity---card\.glarity--content\.glarity--faq__list\.glarity--faq-markdown/,
    'expected FAQ readability rules to target the real Q-A chat scroll path instead of the summary/content path'
  );
});

test('qa bottom input dock uses a crisp divider instead of a foggy overlay shadow', () => {
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-input-dock\{[^}]*border-top:1px solid rgba\(0,0,0,\.06\)/,
    'expected the Q-A input dock to use a subtle top divider in light mode'
  );
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--qa-input-dock\{[^}]*border-top:1px solid rgba\(255,255,255,\.1\)/,
    'expected the Q-A input dock to use a subtle top divider in dark mode'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-input-dock\{[^}]*box-shadow:0 -8px 12px/,
    'expected the Q-A input dock to stop using the white fog overlay shadow'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /#GlarityStretchableBox\.glarity--theme__dark \.glarity--qa-page \.glarity--qa-input-dock\{[^}]*box-shadow:0 -8px 12px/,
    'expected the dark Q-A input dock to stop using the fog overlay shadow'
  );
});

test('qa bottom input dock is a flex dock, not a sticky document-flow tail', () => {
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page\{[^}]*height:clamp\(/,
    'expected the Q-A page to own an explicit calculable height instead of relying on parent height:100%'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-chat-panel\{[^}]*height:100%/,
    'expected the Q-A chat panel to fill the explicit Q-A page height'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-chat-scroll\{[^}]*overflow:hidden auto/,
    'expected the Q-A content area to own scrolling above the input dock'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-input-dock\{[^}]*flex:0 0 auto/,
    'expected the Q-A input to be a bottom flex dock outside the scroll area'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-input-dock\{[^}]*position:sticky/,
    'expected the Q-A input dock to stop using sticky, which still follows document flow during streaming'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /\.glarity--qa-page \.glarity--qa-input-dock\{[^}]*position:fixed/,
    'expected the Q-A input dock to stay inside the plugin panel, not attach to the browser viewport'
  );
});

test('qa active tab uses explicit layout classes instead of fragile inline-style selectors', () => {
  assert.match(
    source,
    /className:`glarity--tabs-gpt glarity--tabs-gpt--\$\{W\}`/,
    'expected the tab root to expose the active display mode as an explicit class'
  );
  assert.match(
    source,
    /className:"glarity--tabs-gpt__body"/,
    'expected the tab body to expose a stable class instead of relying on nth-child selectors'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt\.glarity--tabs-gpt--qa\{/,
    'expected the active Q-A tab to promote the tabs container into a full-height flex column'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt\.glarity--tabs-gpt--qa>\.glarity--tabs-gpt__body\{[^}]*flex:1 1 auto/,
    'expected the active Q-A tab body to take the remaining card height below the segmented buttons'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt\.glarity--tabs-gpt--qa>\.glarity--tabs-gpt__body\{[^}]*margin:0!important/,
    'expected the active Q-A tab body to remove the lower gap under the segmented button rail'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt\.glarity--tabs-gpt--qa \.glarity--qa-page\{[^}]*height:100%/,
    'expected the Q-A page to fill that stretched tab body instead of stopping at the clamp height'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /:has\([^}]*\.glarity--qa-page\[style\*="display: flex"\]/,
    'expected Q-A active layout to stop depending on inline style serialization'
  );
  assert.doesNotMatch(
    contentScriptCss,
    />div:nth-child\(2\)/,
    'expected Q-A active layout to stop depending on child order selectors'
  );
});

test('qa active tab promotes the existing summary card ancestors into a definite flex height chain', () => {
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox \.glarity---card \.glarity---card-body:has\(\.glarity--tabs-gpt--qa\)\{[^}]*display:flex/,
    'expected Q-A active mode to make the card body a flex height boundary'
  );
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox \.glarity---card \.glarity---card-body:has\(\.glarity--tabs-gpt--qa\)\{[^}]*height:100%!important/,
    'expected Q-A active mode to override the legacy calc(100% - 40px) card-body height'
  );
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox \.glarity---card \.glarity---card-body:has\(\.glarity--tabs-gpt--qa\) \.glarity--content__summary:has\(\.glarity--tabs-gpt--qa\)\{[^}]*display:flex!important/,
    'expected Q-A active mode to override the existing inline block summary wrapper with a scoped flex column'
  );
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox \.glarity---card \.glarity---card-body:has\(\.glarity--tabs-gpt--qa\) \.glarity--content__summary:has\(\.glarity--tabs-gpt--qa\)>\.glarity--tabs-gpt--qa\{[^}]*flex:1 1 auto/,
    'expected the active Q-A tabs root to fill the summary wrapper instead of sizing to streamed content'
  );
});

test('qa active tab constrains the real container-to-summary height boundary', () => {
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*display:flex/,
    'expected Q-A active mode to make the real scroll container a flex height boundary'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*flex-direction:column/,
    'expected the Q-A active container to pass height down as a vertical flex chain'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*height:100%/,
    'expected the Q-A active container to use the visible panel height instead of natural content height'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*min-height:0/,
    'expected the Q-A active container to allow its child scroll area to shrink inside the panel'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*overflow:hidden/,
    'expected the Q-A active container to stop exposing the oversized child tree as the scroll owner'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*padding-top:6px/,
    'expected the Q-A active container to tighten the top gap above the segmented button rail'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*padding-left:8px/,
    'expected the Q-A active container to slightly reduce the input dock left spacing'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*padding-right:8px/,
    'expected the Q-A active container to slightly reduce the input dock right spacing'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)\{[^}]*padding-bottom:8px/,
    'expected the Q-A active container to keep the input dock bottom spacing visually balanced with the sides'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)>\.glarity--content__summary\{[^}]*height:100%/,
    'expected the summary wrapper to be constrained to the Q-A active container height'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)>\.glarity--content__summary\{[^}]*max-height:100%/,
    'expected the summary wrapper to stop growing past the Q-A active container'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)>\.glarity--content__summary\{[^}]*min-height:0/,
    'expected the summary wrapper to allow the Q-A scroll area to shrink inside the panel'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--qa\)>\.glarity--content__summary\{[^}]*overflow:hidden/,
    'expected the summary wrapper to keep Q-A overflow inside its dedicated scroll child'
  );
  assert.doesNotMatch(
    contentScriptCss,
    /(^|})\.glarity--container\{[^}]*display:flex/,
    'expected no broad global container flex override outside Q-A active mode'
  );
});

test('summary and transcript active tabs use fixed-header internal-scroll layout boundaries', () => {
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt--summary/,
    'expected summary active mode to be explicitly scoped instead of inheriting the old natural document flow'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt--transcript/,
    'expected transcript active mode to be explicitly scoped instead of inheriting the old natural document flow'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt--summary>\.glarity--tabs-gpt__body[\s\S]{0,160}\{[^}]*flex:1 1 auto/,
    'expected summary active tab body to take the remaining panel height below the fixed button rail'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--tabs-gpt--transcript>\.glarity--tabs-gpt__body[\s\S]{0,160}\{[^}]*flex:1 1 auto/,
    'expected transcript active tab body to take the remaining panel height below the fixed button rail'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--summary-view\{[^}]*display:flex[^}]*flex-direction:column[^}]*min-height:0/,
    'expected summary view wrapper to become a shrinkable flex column inside the tab body'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--summary-scroll\{[^}]*flex:1 1 auto[^}]*min-height:0[^}]*overflow:hidden auto/,
    'expected summary content to scroll inside its dedicated scroll container'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--transcript-view\{[^}]*display:flex[^}]*flex-direction:column[^}]*min-height:0/,
    'expected transcript view wrapper to become a shrinkable flex column inside the tab body'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--transcript-scroll\{[^}]*flex:1 1 auto[^}]*min-height:0[^}]*overflow:hidden auto/,
    'expected transcript content to scroll inside its dedicated scroll container'
  );
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox \.glarity---card \.glarity---card-body:has\(\.glarity--tabs-gpt--summary\)[\s\S]{0,160}\{[^}]*height:100%!important/,
    'expected summary active mode to promote the card body into the same definite height chain as Q-A'
  );
  assert.match(
    contentScriptCss,
    /#GlarityStretchableBox \.glarity---card \.glarity---card-body:has\(\.glarity--tabs-gpt--transcript\)[\s\S]{0,160}\{[^}]*height:100%!important/,
    'expected transcript active mode to promote the card body into the same definite height chain as Q-A'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--summary\)[\s\S]{0,160}\{[^}]*padding-top:6px/,
    'expected summary active mode to use the same tightened top gap above the segmented button rail'
  );
  assert.match(
    contentScriptCss,
    /\.glarity--container:has\(\.glarity--tabs-gpt--transcript\)[\s\S]{0,160}\{[^}]*padding-top:6px/,
    'expected transcript active mode to use the same tightened top gap above the segmented button rail'
  );
});
