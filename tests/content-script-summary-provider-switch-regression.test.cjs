const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)
const styleSource = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.css'),
  'utf8',
)

function extractPzaSource() {
  const start = source.indexOf(
    'Pza=({summaryContent:e,setSummaryContent:a,getContentStatusValue:r,setQueryStatus:i,setSummaryResult:o,limitRequest:d,handleRefresh:hR,loading:lD,queryStatus:qS,summaryResult:sR})=>{',
  )
  const end = source.indexOf('},lO0=Pza});', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

function extractKr1Source() {
  const start = source.indexOf('function KR1(e){')
  const end = source.indexOf('}var Rm,qD0,Y3,B12,J12,$D0=A(()=>{"use strict";', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

function extractYoutubeContentSource() {
  const start = source.indexOf('R8a=new Jc1({isRefresh:!0,getCustomContent:')
  const end = source.indexOf('F8a=new Jc1({isRefresh:!0,getCustomContent:', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

test('summary panel uses fixed summary/qa/transcript view keys instead of multi-provider top-tab switching', () => {
  const pzaSource = extractPzaSource()

  assert.match(
    pzaSource,
    /\[W,x\]=\(0,sz\.useState\)\("summary"\)/,
    'expected Pza to default to the summary view key instead of the old Default provider slot',
  )
  assert.doesNotMatch(
    pzaSource,
    /glarityPzaOutputOrder=\["Default","Claude","Provider3","GPT4"\]/,
    'expected Pza to remove the old provider output-order fallback chain from the top-tab state owner',
  )
  assert.doesNotMatch(
    pzaSource,
    /glarityPzaManualSwitchKey=sz\.useRef\(""\)/,
    'expected Pza to remove the old per-provider manual switch lock once the top tabs stop representing provider slots',
  )
})

test('summary panel renders fixed qa/sub buttons with bundled assets instead of provider2/provider3 tabs', () => {
  const pzaSource = extractPzaSource()

  assert.match(
    pzaSource,
    /chrome\.runtime\.getURL\("images\/qa\.png"\)/,
    'expected Pza to resolve the Q-A tab icon from images/qa.png',
  )
  assert.match(
    pzaSource,
    /chrome\.runtime\.getURL\("images\/sub\.png"\)/,
    'expected Pza to resolve the Sub tab icon from images/sub.png',
  )
  assert.match(
    pzaSource,
    /W==="qa"[\s\S]{0,220}children:"Q-A"/,
    'expected the second top button to expand with the Q-A label when the qa view is active',
  )
  assert.match(
    pzaSource,
    /W==="transcript"[\s\S]{0,220}children:"Sub"/,
    'expected the third top button to expand with the Sub label when the transcript view is active',
  )
  assert.doesNotMatch(
    pzaSource,
    /!!\(y\.provider2&&/,
    'expected the second button to stop depending on provider2 config presence',
  )
  assert.doesNotMatch(
    pzaSource,
    /!!\(y\.provider3&&/,
    'expected the third button to stop depending on provider3 config presence',
  )
})

test('summary panel mounts one primary summary view and routes qa/transcript through KR1 display modes', () => {
  const pzaSource = extractPzaSource()

  assert.match(
    pzaSource,
    /mode:y\.provider,model:(glarityPzaSummaryModel|\(O=y\.configs\[y\.provider\]\)==null\?void 0:O\.model)/,
    'expected Pza to keep a single summary request owner on the primary provider',
  )
  assert.doesNotMatch(
    pzaSource,
    /mode:y\.provider2/,
    'expected Pza to stop mounting a second provider summary panel',
  )
  assert.doesNotMatch(
    pzaSource,
    /mode:y\.provider3/,
    'expected Pza to stop mounting a third provider summary panel',
  )
  assert.match(
    pzaSource,
    /displayMode:W/,
    'expected Pza to drive KR1 from the shared summary\/qa\/transcript view state',
  )
  assert.match(
    pzaSource,
    /x\("qa"\)/,
    'expected Pza to expose a dedicated qa top-tab state transition',
  )
  assert.match(
    pzaSource,
    /x\("transcript"\)/,
    'expected Pza to expose a dedicated transcript top-tab state transition',
  )
})

test('summary panel routes refresh through the active summary/qa/transcript view instead of the raw summary handler', () => {
  const pzaSource = extractPzaSource()

  assert.doesNotMatch(
    pzaSource,
    /children:\(0,Lc\.jsx\)\(UT0,\{handleRefresh:hR,loading:lD,queryStatus:qS\}\)/,
    'expected Pza to stop passing the summary-only refresh handler directly into the shared left action slot',
  )
  assert.match(
    pzaSource,
    /glarityPzaRefreshHandler=W==="qa"\?/,
    'expected Pza to derive the refresh handler from the active summary\/qa\/transcript view',
  )
  assert.match(
    pzaSource,
    /glarityPzaSetRetry\(\{name:"faqList",times:Date\.now\(\)\}\)/,
    'expected Q-A left refresh to re-request the default Q1-Q4 block through faqList',
  )
  assert.doesNotMatch(
    pzaSource,
    /glarityPzaSetRetry\(\{name:"qaSummary",times:Date\.now\(\)\}\)/,
    'expected Q-A left refresh to stop routing into the bottom follow-up chat qaSummary channel',
  )
  assert.match(
    pzaSource,
    /W==="transcript"\?glarityPzaNoopRefresh:hR/,
    'expected transcript view to keep the existing left-slot click path inert until subtitle translation is wired',
  )
  assert.match(
    source,
    /__glarityTranscriptTranslateActionBound/,
    'expected a transcript-only runtime marker to prepare the left slot as the future translate action',
  )
  assert.match(
    source,
    /images\/trans\.png/,
    'expected the transcript translate action helper to resolve the bundled trans icon',
  )
  assert.match(
    source,
    /images\/trans-a\.png/,
    'expected the transcript translate action helper to resolve the inactive bundled trans icon',
  )
  assert.equal(
    fs.existsSync(path.join(__dirname, '..', 'images', 'trans.png')),
    true,
    'expected the bundled transcript translate icon to exist at images/trans.png',
  )
  assert.equal(
    fs.existsSync(path.join(__dirname, '..', 'images', 'trans-a.png')),
    true,
    'expected the bundled inactive transcript translate icon to exist at images/trans-a.png',
  )
  assert.match(
    source,
    /glarity--transcript-translate-action/,
    'expected the transcript left slot to receive a dedicated translate action class for future API wiring',
  )
  assert.match(
    source,
    /glarityTranscriptTranslateEnabled/,
    'expected the transcript translate button to persist its on/off state as a user setting',
  )
  assert.match(
    source,
    /chrome\.storage\.local\.get\("glarityTranscriptTranslateEnabled"/,
    'expected the transcript translate button to restore its persisted state from chrome.storage.local',
  )
  assert.match(
    source,
    /chrome\.storage\.local\.set\(\{\[e\]:i\}\)/,
    'expected the transcript translate button to persist click toggles to chrome.storage.local',
  )
  assert.match(
    source,
    /glarity--transcript-translate-action--active/,
    'expected the transcript translate button to mark the active translated state with a dedicated class',
  )
  assert.match(
    source,
    /aria-pressed/,
    'expected the transcript translate button to expose its toggle state to assistive tooling',
  )
  assert.match(
    source,
    /closest\("\.glarity--tabs-gpt--transcript"\)/,
    'expected the transcript translate marker to be scoped to the active transcript tab',
  )
  assert.match(
    source,
    /removeAttribute\("aria-label"\)/,
    'expected the translate marker to be removed when the shared left button leaves transcript mode',
  )
  assert.match(
    pzaSource,
    /children:\(0,Lc\.jsx\)\(UT0,\{handleRefresh:glarityPzaRefreshHandler,loading:glarityPzaRefreshLoading,queryStatus:glarityPzaRefreshStatus\}\)/,
    'expected summary and Q-A views to keep receiving the routed refresh handler and scoped visibility state through UT0',
  )
  assert.match(
    styleSource,
    /\.glarity--tabs-gpt--transcript \.glarity---header-left/,
    'expected transcript-only CSS to target the shared left header slot without affecting summary or Q-A',
  )
  assert.match(
    styleSource,
    /url\("images\/trans-a\.png"\)/,
    'expected transcript-only CSS to use images/trans-a.png for the inactive translate state',
  )
  assert.match(
    styleSource,
    /glarity--transcript-translate-action--active:before/,
    'expected transcript-only CSS to expose a distinct active translate icon state',
  )
  assert.match(
    styleSource,
    /url\("images\/trans\.png"\)/,
    'expected transcript-only CSS to use images/trans.png for the active translate state',
  )
})

test('summary panel keeps the Q-A left refresh button independent from summary refresh loading', () => {
  const pzaSource = extractPzaSource()

  assert.match(
    pzaSource,
    /glarityPzaRefreshLoading=W==="qa"\?!1:lD/,
    'expected Q-A left refresh visibility to ignore the summary refresh loading flag',
  )
  assert.match(
    pzaSource,
    /glarityPzaRefreshStatus=W==="qa"\?"done":qS/,
    'expected Q-A left refresh visibility to use a Q-A scoped done status while Q-A is active',
  )
  assert.match(
    pzaSource,
    /children:\(0,Lc\.jsx\)\(UT0,\{handleRefresh:glarityPzaRefreshHandler,loading:glarityPzaRefreshLoading,queryStatus:glarityPzaRefreshStatus\}\)/,
    'expected the shared left refresh slot to receive scoped loading/status instead of raw summary state',
  )
  assert.doesNotMatch(
    pzaSource,
    /children:\(0,Lc\.jsx\)\(UT0,\{handleRefresh:glarityPzaRefreshHandler,loading:lD,queryStatus:qS\}\)/,
    'expected the Q-A left refresh button to stop disappearing during an in-flight summary refresh',
  )
})

test('summary refresh preserves existing Q-A text while clearing only summary output', () => {
  assert.doesNotMatch(
    source,
    /key_moments:\[\],qand_a:\[\]/,
    'expected summary refresh to stop clearing the existing default Q-A payload as a side effect',
  )
  assert.match(
    source,
    /content:vt\(O1\(\{\},r==null\?void 0:r\.content\),\{total_summary:""\}\),key_moments:\[\]\}\)\)/,
    'expected summary refresh to keep clearing summary/key moments without resetting qand_a',
  )
})

test('summary panel routes copy through the active summary/qa/transcript content sources instead of the raw summary output', () => {
  const pzaSource = extractPzaSource()

  assert.doesNotMatch(
    pzaSource,
    /children:\(0,Lc\.jsx\)\(WU0,\{isClose:!1,queryStatus:qS,setQueryStatus:i,summaryResult:sR\}\)/,
    'expected Pza to stop passing the raw summary result directly into the shared top-right copy action',
  )
  assert.match(
    pzaSource,
    /glarityPzaCopyText=W==="qa"\?glarityPzaQaCopyText:W==="transcript"\?glarityPzaTranscriptCopyText:glarityPzaSummaryCopyText/,
    'expected Pza to derive the copy payload from the active summary\/qa\/transcript view, including the formatted summary payload',
  )
  assert.match(
    pzaSource,
    /glarityPzaQaBody=glarityPzaReadVisibleText\("\.glarity--faq-markdown"\)/,
    'expected Q-A top-right copy body to read only the rendered default Q-A markdown content',
  )
  assert.match(
    pzaSource,
    /glarityPzaSourceTitle=\(\(\(m==null\?void 0:m\.title\)\|\|document\.title\|\|""\)\.replace\(\/ - YouTube\$\/,""\)\.trim\(\)\)/,
    'expected top-right copy payloads to include the current video title without the YouTube suffix',
  )
  assert.match(
    pzaSource,
    /glarityPzaSourceChannel=\(\(\(m==null\?void 0:m\.content\)==null\?void 0:m\.content\.video_author\)\|\|""\)\.trim\(\)/,
    'expected top-right copy payloads to use only the existing video author state for the optional channel line',
  )
  assert.match(
    pzaSource,
    /glarityPzaSourceChannelLine=glarityPzaSourceChannel\?`频道：\$\{glarityPzaSourceChannel\}`:""/,
    'expected top-right copy payloads to label the optional channel line in Chinese',
  )
  assert.match(
    pzaSource,
    /glarityPzaSourceHeader=\[glarityPzaSourceTitle,glarityPzaSourceChannelLine,glarityPzaSourceUrl\]\.filter\(Boolean\)\.join\("\\n"\)/,
    'expected top-right copy payload headers to keep title, channel, and URL compact on adjacent lines',
  )
  assert.match(
    pzaSource,
    /glarityPzaSummaryCopyText=sR\?\[glarityPzaSourceHeader,`摘要:\\n\$\{sR\}`\]\.filter\(Boolean\)\.join\("\\n\\n"\):""/,
    'expected summary top-right copy to prepend title/channel/url before the summary body',
  )
  assert.match(
    pzaSource,
    /glarityPzaQaCopyText=glarityPzaQaBody\?\[glarityPzaSourceHeader,`Q-A:\\n\$\{glarityPzaQaBody\}`\]\.filter\(Boolean\)\.join\("\\n\\n"\):""/,
    'expected Q-A top-right copy to prepend title/channel/url before the Q-A body',
  )
  assert.doesNotMatch(
    pzaSource,
    /glarityPzaQaCopyText=.*glarity--content__chat/,
    'expected Q-A top-right copy to exclude the aiAsk chat area from the shared copy payload',
  )
  assert.doesNotMatch(
    pzaSource,
    /glarityPzaQaCopyText=glarityPzaReadVisibleText\("\.glarity--content__faq"\)/,
    'expected Q-A top-right copy to stop reading the legacy aiAsk/faq selector that is not the YouTube default Q-A card',
  )
  assert.match(
    pzaSource,
    /glarityPzaCopyStatus=W==="summary"\?qS:glarityPzaCopyText\?"done":"idle"/,
    'expected Pza to derive the top-right copy visibility from the active view instead of the raw summary status',
  )
  assert.match(
    pzaSource,
    /children:\(0,Lc\.jsx\)\(WU0,\{isClose:!1,queryStatus:glarityPzaCopyStatus,setQueryStatus:i,summaryResult:glarityPzaCopyText\}\)/,
    'expected WU0 to receive routed copy text and status instead of the raw summary pair',
  )
  assert.match(
    pzaSource,
    /glarityPzaTranscriptTitle=\(\(m==null\?void 0:m\.title\)\|\|document\.title\|\|""\)\.trim\(\)/,
    'expected transcript top-right copy to derive a title header before the transcript body',
  )
  assert.match(
    pzaSource,
    /glarityPzaTranscriptUrl=\(window\.location\.href\|\|""\)\.trim\(\)/,
    'expected transcript top-right copy to include the current page url alongside the title header',
  )
  assert.match(
    pzaSource,
    /glarityPzaTranscriptBody=\(\(glarityPzaQuestionOriginData==null\?void 0:glarityPzaQuestionOriginData\.transcript\)\|\|\[\]\)\.map/,
    'expected transcript top-right copy to keep the transcript body separate from its header metadata',
  )
  assert.match(
    pzaSource,
    /glarityPzaTranscriptCopyText=glarityPzaTranscriptBody\?\[glarityPzaTranscriptTitle,glarityPzaTranscriptUrl,"Transcript:",glarityPzaTranscriptBody\]\.filter\(Boolean\)\.join\("\\n\\n"\):""/,
    'expected transcript top-right copy to reuse the title/url/transcript format without appending the old footer tag',
  )
})

test('KR1 exposes direct qa/transcript render paths while leaving chapter on the old accordion path', () => {
  const kr1Source = extractKr1Source()

  assert.match(
    kr1Source,
    /displayMode:I1/,
    'expected KR1 to read the incoming display mode from the new top-tab owner',
  )
  assert.match(
    kr1Source,
    /I1==="qa"/,
    'expected KR1 to support a dedicated qa render branch',
  )
  assert.match(
    kr1Source,
    /I1==="transcript"/,
    'expected KR1 to support a dedicated transcript render branch',
  )
  assert.match(
    kr1Source,
    /\(0,Y3\.jsx\)\(_D0,\{currentTranscript:E,modeData:u\}\)/,
    'expected the qa branch to keep rendering the original recommended-question block',
  )
  assert.match(
    kr1Source,
    /\(0,Y3\.jsx\)\(c5t,\{summaryContent:a,queryStatus:glarityKr1QaQueryStatus,modeData:u,qaContent:glarityKr1FaqContent\}\)/,
    'expected the qa branch to keep rendering the original ask-content block while passing Q1-Q4 into the shared scroll area with a Q-A scoped status',
  )
  assert.match(
    kr1Source,
    /\(0,Y3\.jsx\)\(Q12,\{showOrigin:e1,originTranscript:q,currentTranscript:E,switchTranscriptIsLoading:x\}\)/,
    'expected the transcript branch to keep rendering the original transcript content block',
  )
  assert.match(
    kr1Source,
    /\(I==="chatgpt"\|\|I==="glarity"\|\|I==="openai"\)&&/,
    'expected the chapter accordion branch to remain scoped to the old accordion path and stay out of the top-tab rewrite',
  )
  assert.doesNotMatch(
    kr1Source,
    /onSuccess:t1/,
    'expected KR1 transcript header rows to stop mounting the legacy transcript copy button once the top-right copy action becomes the single transcript copy entry',
  )
})

test('KR1 keeps the Q-A branch mounted after first activation so top-tab switches do not remount it', () => {
  const kr1Source = extractKr1Source()

  assert.match(
    kr1Source,
    /\[glarityKr1KeepQaMounted,glarityKr1SetKeepQaMounted\]=\(0,Rm\.useState\)\(!1\),glarityKr1KeepQaSessionKey=\(0,Rm\.useRef\)\(""\)/,
    'expected KR1 to track whether the top-level Q-A branch has been activated at least once',
  )
  assert.match(
    kr1Source,
    /glarityKr1CurrentQaSessionKey=window\.location\.href\|\|""/,
    'expected KR1 to scope Q-A reuse to the stable current page url instead of refresh-mutated summaryContent data',
  )
  assert.doesNotMatch(
    kr1Source,
    /glarityKr1CurrentQaSessionKey=\(\(a==null\?void 0:a\.data\)==null\?void 0:a\.data\.url\)\|\|window\.location\.href\|\|""/,
    'expected KR1 Q-A session reuse to stop depending on summaryContent.data.url because summary refresh can mutate that payload',
  )
  assert.match(
    kr1Source,
    /\(0,Rm\.useEffect\)\(\(\)=>\{I1==="qa"&&!glarityKr1CanReuseQa&&\(glarityKr1KeepQaSessionKey\.current=glarityKr1CurrentQaSessionKey,glarityKr1SetKeepQaMounted\(!0\)\)\},\[I1,glarityKr1CanReuseQa,glarityKr1CurrentQaSessionKey\]\)/,
    'expected KR1 to latch the Q-A branch once the user opens the Q-A top tab for the current page/video session',
  )
  assert.match(
    kr1Source,
    /if\(I1==="summary"&&!glarityKr1CanReuseQa\)return null/,
    'expected KR1 to preserve the old no-Q-A-render behavior until the user opens the Q-A top tab',
  )
  assert.match(
    kr1Source,
    /key:glarityKr1CurrentQaSessionKey,style:\{display:I1==="qa"\?"flex":"none",flexDirection:"column",minHeight:0\}/,
    'expected KR1 to hide the preserved Q-A branch instead of unmounting it while letting CSS own the Q-A page height',
  )
})

test('KR1 isolates Q-A display state from an in-flight summary refresh', () => {
  const kr1Source = extractKr1Source()

  assert.match(
    kr1Source,
    /glarityKr1QaQueryStatus=\(I1==="qa"\|\|glarityKr1CanReuseQa\)\?"done":i/,
    'expected KR1 to stop passing the summary queryStatus directly into the Q-A branch while Q-A is active or preserved',
  )
  assert.match(
    kr1Source,
    /queryStatus:glarityKr1QaQueryStatus/,
    'expected the Q-A chat shell to receive a Q-A scoped status instead of the summary refresh status',
  )
  assert.doesNotMatch(
    kr1Source,
    /queryStatus:i,\s*modeData:u,\s*qaContent:glarityKr1FaqContent/,
    'expected the Q-A chat shell to stop using the summary queryStatus directly',
  )
  assert.match(
    kr1Source,
    /glarityKr1ShouldShowQaOuterLoading=k&&!\(E&&E\.length>0&&\(I1==="qa"\|\|glarityKr1CanReuseQa\)\)/,
    'expected KR1 to avoid showing the outer summary/transcript loader over an already available Q-A transcript shell',
  )
  assert.match(
    kr1Source,
    /glarityKr1FaqBody=glarityKr1ShouldShowQaOuterLoading\?\(0,Y3\.jsx\)\(OR1,\{\}\):/,
    'expected the Q-A branch loading gate to use the scoped outer-loading guard',
  )
})

test('summary and transcript views expose stable scroll wrappers for fixed top-tab layout', () => {
  const pzaSource = extractPzaSource()
  const kr1Source = extractKr1Source()

  assert.match(
    pzaSource,
    /className:"glarity--summary-view"/,
    'expected Pza summary view to expose a stable wrapper instead of relying on the anonymous display div',
  )
  assert.match(
    pzaSource,
    /className:"glarity--summary-scroll"/,
    'expected Pza summary body to expose a dedicated internal scroll container below the fixed top buttons',
  )
  assert.match(
    kr1Source,
    /className:"glarity--transcript-view"/,
    'expected KR1 transcript view to expose a stable wrapper instead of returning a Fragment branch',
  )
  assert.match(
    kr1Source,
    /className:"glarity--transcript-scroll"/,
    'expected KR1 transcript body to expose a dedicated internal scroll container below the fixed top buttons',
  )
})

test('top-tab switches reset the active body scroll wrapper to top', () => {
  const pzaSource = extractPzaSource()

  assert.match(
    pzaSource,
    /className:"glarity--summary-scroll"/,
    'expected the summary tab to expose the scroll wrapper that should reset on tab switch',
  )
  assert.match(
    source,
    /"glarity--chat glarity--qa-chat-scroll"/,
    'expected the Q-A tab to expose the scroll wrapper that should reset on tab switch',
  )
  assert.match(
    source,
    /className:"glarity--transcript-scroll"/,
    'expected the Sub tab to expose the scroll wrapper that should reset on tab switch',
  )
  assert.match(
    pzaSource,
    /className:`glarity--segmented-item \$\{W==="summary"/,
    'expected Pza summary top-tab item to remain the tab-switch trigger surface',
  )
  assert.match(
    pzaSource,
    /className:`glarity--segmented-item \$\{W==="qa"/,
    'expected Pza Q-A top-tab item to remain the tab-switch trigger surface',
  )
  assert.match(
    pzaSource,
    /className:`glarity--segmented-item \$\{W==="transcript"/,
    'expected Pza Sub top-tab item to remain the tab-switch trigger surface',
  )
  assert.match(
    source,
    /__glarityTopTabScrollResetBound/,
    'expected content-script to install one guarded tab-switch scroll reset handler',
  )
  assert.match(
    source,
    /glarity--segmented-item/,
    'expected the scroll reset handler to be triggered by top-tab item clicks',
  )
  assert.match(
    source,
    /glarity--tabs-gpt--qa[\s\S]{0,180}glarity--qa-chat-scroll/,
    'expected Q-A active tab switches to target the Q-A body scroll wrapper',
  )
  assert.match(
    source,
    /glarity--tabs-gpt--transcript[\s\S]{0,180}glarity--transcript-scroll/,
    'expected Sub active tab switches to target the transcript body scroll wrapper',
  )
  assert.match(
    source,
    /glarity--summary-scroll/,
    'expected summary active tab switches to target the summary body scroll wrapper',
  )
  assert.match(
    source,
    /scrollTo\(\{top:0,behavior:"auto"\}\)/,
    'expected tab switching to restore the active scroll wrapper to the top without smooth animation',
  )
  assert.match(
    source,
    /scrollTop=0/,
    'expected tab switching to keep a scrollTop fallback for scroll containers without scrollTo',
  )
  assert.match(
    source,
    /addEventListener\("click"[\s\S]{0,500}glarity--segmented-item/,
    'expected the scroll reset to be keyed only by top-tab click switching',
  )
})

test('transcript top-tab renders only the transcript body without the old local header row', () => {
  const kr1Source = extractKr1Source()

  assert.doesNotMatch(
    kr1Source,
    /glarityKr1TranscriptHeader/,
    'expected the Sub top-tab page to remove the duplicate "transcript" title and toggle icon row',
  )
  assert.match(
    kr1Source,
    /glarityKr1TranscriptBody=\(0,Y3\.jsx\)\("div",\{className:"glarity--transcript-view",children:\(0,Y3\.jsx\)\("div",\{className:"glarity--transcript-scroll",children:\(0,Y3\.jsx\)\(Q12,\{showOrigin:e1,originTranscript:q,currentTranscript:E,switchTranscriptIsLoading:x\}\)\}\)\}\)/,
    'expected the Sub top-tab page to keep only the transcript scroll body and the original Q12 transcript renderer',
  )
})

test('youtube subtitle content splits compressed summary input from display transcript entries', () => {
  const youtubeSource = extractYoutubeContentSource()

  assert.match(
    source,
    /readDisplaySubtitleCache/,
    'expected content-script to call the display subtitle cache reader for Sub/copy transcript entries',
  )
  assert.match(
    source,
    /buildDisplayTranscriptEntries/,
    'expected content-script to build display transcript entries separately from summary transcript entries',
  )
  assert.match(
    source,
    /summaryTranscriptList/,
    'expected the YouTube subtitle adapter to name the compressed summary transcript list explicitly',
  )
  assert.match(
    source,
    /displayTranscriptList/,
    'expected the YouTube subtitle adapter to name the display transcript list explicitly',
  )
  assert.match(
    youtubeSource,
    /content:I\.length>0\?\(I\.map\(f=>`\$\{f\.text\}`\)\)\.join\("\\n\\n"\):""/,
    'expected YouTube summary content to keep using the compressed summary transcript list with safe paragraph separators',
  )
  assert.match(
    youtubeSource,
    /transcript:glarityDisplayTranscriptList/,
    'expected the Sub tab and transcript copy payload to use display transcript entries rather than compressed summary chunks',
  )
})
