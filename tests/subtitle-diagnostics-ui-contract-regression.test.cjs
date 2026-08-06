const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const inlineSource = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-subtitle-diagnostics-inline.js'),
  'utf8'
);

const uiSource = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-subtitle-diagnostics-ui.js'),
  'utf8'
);

test('inline subtitle diagnostics renders the standardized status and scope fields', () => {
  assert.match(
    inlineSource,
    /subtitleStatus/,
    'expected inline diagnostics to read subtitleStatus directly instead of inferring everything from finalDecision'
  );
  assert.match(
    inlineSource,
    /summaryStatus/,
    'expected inline diagnostics to read summaryStatus directly so subtitle and summary outcomes can be separated'
  );
  assert.match(
    inlineSource,
    /summaryType/,
    'expected inline diagnostics to surface summaryType for prompt-scope debugging'
  );
  assert.match(
    inlineSource,
    /promptHash/,
    'expected inline diagnostics to surface promptHash for prompt-scope debugging'
  );
});

test('inline subtitle diagnostics no longer renders the retry notice under the summary panel', () => {
  assert.doesNotMatch(
    inlineSource,
    /renderRetryNotice\(section, liveDiag\)/,
    'expected inline diagnostics to stop mounting the retry notice below the summary panel'
  );
  assert.doesNotMatch(
    inlineSource,
    /检测到字幕轨道，正在补抓字幕正文\.\.\./,
    'expected the first retry notice copy to be removed from the inline panel script'
  );
  assert.doesNotMatch(
    inlineSource,
    /视频存在字幕轨道，但正文还未命中，正在重试。/,
    'expected the retry notice sub-copy to be removed from the inline panel script'
  );
});

test('inline subtitle diagnostics centers the outcome pill and refreshes the injected style block', () => {
  assert.match(
    inlineSource,
    /grid-template-columns:1fr auto 1fr/,
    'expected the inline diagnostics header to use a three-column grid so the outcome pill stays centered'
  );
  assert.match(
    inlineSource,
    /gsdi-summary-title/,
    'expected the inline diagnostics header title to have its own class for left alignment'
  );
  assert.doesNotMatch(
    inlineSource,
    /if \(document\.getElementById\(STYLE_ID\)\) return;/,
    'expected ensureStyle to refresh the existing style tag instead of returning early with stale CSS'
  );
  assert.match(
    inlineSource,
    /let style = document\.getElementById\(STYLE_ID\);/,
    'expected ensureStyle to reuse and update the existing style element when it already exists'
  );
  assert.match(
    inlineSource,
    /transform:translateX\(8px\)/,
    'expected the centered status pill to shift slightly right for better optical balance'
  );
});

test('inline subtitle diagnostics adds a right-side copy action for technical diagnostics text', () => {
  assert.match(
    inlineSource,
    /gsdi-summary-actions/,
    'expected the inline diagnostics header to reserve a right-side action slot for the copy button'
  );
  assert.match(
    inlineSource,
    /function formatDiagCopyText\(diag\)/,
    'expected the inline diagnostics script to format a dedicated technical copy payload'
  );
  assert.match(
    inlineSource,
    /【结果】/,
    'expected the copied diagnostics text to include a result section'
  );
  assert.match(
    inlineSource,
    /【时序】/,
    'expected the copied diagnostics text to include a timing section'
  );
  assert.match(
    inlineSource,
    /navigator\.clipboard\.writeText/,
    'expected the copy button to use the clipboard API when available'
  );
  assert.match(
    inlineSource,
    /document\.execCommand\('copy'\)/,
    'expected the copy button to keep a textarea fallback for older clipboard environments'
  );
  assert.doesNotMatch(
    inlineSource,
    /【风险与补抓】/,
    'expected the copied diagnostics text to drop the old retry section title after subtitle retry cleanup'
  );
  assert.doesNotMatch(
    inlineSource,
    /retryCount:|retryOutcome:|retryState:|retryReason:/,
    'expected the copied diagnostics text to stop including retry fields after subtitle retry cleanup'
  );
});

test('inline subtitle diagnostics shows summary fetch duration instead of prompt hash in the panel body', () => {
  assert.match(
    inlineSource,
    /本摘要获取时间/,
    'expected the inline diagnostics panel to rename Prompt Hash to 本摘要获取时间'
  );
  assert.match(
    inlineSource,
    /openToSummaryFirstVisibleMs/,
    'expected the inline diagnostics panel to read the open-to-summary-first-visible timing metric'
  );
  assert.doesNotMatch(
    inlineSource,
    /makeEl\('div', \{ className: 'gsdi-kv-label', text: 'Prompt Hash' \}\)/,
    'expected the Prompt Hash kv row to be removed from the inline diagnostics panel body'
  );
  assert.match(
    inlineSource,
    /function derivePanelTimingDuration\(/,
    'expected the inline diagnostics panel to derive display durations from raw timing points when liveDiag has not been normalized yet'
  );
  assert.match(
    inlineSource,
    /derivePanelTimingDuration\(timing\.sessionStartedAt,\s*timing\.summaryFirstVisibleAt,\s*timing\.openToSummaryFirstVisibleMs\)/,
    'expected 本摘要获取时间 to fall back to the raw session-start and first-visible timing points before giving up'
  );
});

test('inline subtitle diagnostics panel body no longer renders retry kv rows or retry reason', () => {
  assert.doesNotMatch(
    inlineSource,
    /text: '补抓次数'/,
    'expected the inline diagnostics panel body to remove the 补抓次数 row after subtitle retry cleanup'
  );
  assert.doesNotMatch(
    inlineSource,
    /text: '补抓结果'/,
    'expected the inline diagnostics panel body to remove the 补抓结果 row after subtitle retry cleanup'
  );
  assert.doesNotMatch(
    inlineSource,
    /text: '补抓状态'/,
    'expected the inline diagnostics panel body to remove the 补抓状态 row after subtitle retry cleanup'
  );
  assert.doesNotMatch(
    inlineSource,
    /text: '补抓触发原因'/,
    'expected the inline diagnostics panel body to remove the 补抓触发原因 block after subtitle retry cleanup'
  );
});

test('inline subtitle diagnostics renders panel durations in seconds while keeping raw timing metrics in data space', () => {
  assert.match(
    inlineSource,
    /function formatPanelDuration\(/,
    'expected the inline diagnostics panel to define a dedicated seconds formatter for display-only durations'
  );
  assert.match(
    inlineSource,
    /toFixed\(1\).*'s'/s,
    'expected short panel durations to render in seconds with one decimal place'
  );
  assert.match(
    inlineSource,
    /text: formatPanelDuration\(diag\.durationMs\)/,
    'expected the panel 耗时 row to render in seconds instead of raw milliseconds'
  );
  assert.doesNotMatch(
    inlineSource,
    /text: formatDuration\(diag\.durationMs\)/,
    'expected the panel 耗时 row to stop rendering raw millisecond values'
  );
});

test('inline subtitle diagnostics prioritizes no-subtitle outcome over any stale summary success state', () => {
  assert.match(
    inlineSource,
    /if \(subtitleStatus === 'no_subtitle' \|\| finalDecision === 'no-subtitle' \|\| noSubtitle \|\| summaryStatus === 'skipped_no_subtitle'\) return \{ text: '无字幕', type: 'warn' \};/,
    'expected the inline diagnostics outcome badge to keep no-subtitle videos labeled as 无字幕 even when a stale success flag is present'
  );
});

test('inline subtitle diagnostics shows a blue subtitle-ready state before summary success arrives', () => {
  assert.match(
    inlineSource,
    /\.gsdi-pill\.info\{background:#e6f4ff;color:#1677ff;\}/,
    'expected the inline diagnostics header to define a blue info pill for the subtitle-ready state'
  );
  assert.match(
    inlineSource,
    /if \(subtitleStatus === 'success'\) return \{ text: '字幕已就绪', type: 'info' \};/,
    'expected the inline diagnostics header to switch to 字幕已就绪 as soon as subtitle success is available'
  );
  assert.match(
    inlineSource,
    /if \(summaryStatus === 'success'\) return \{ text: '摘要成功', type: 'ok' \};/,
    'expected the inline diagnostics header to switch again to the green 摘要成功 state once the summary arrives'
  );
});

test('inline subtitle diagnostics rerenders when live status or timing patches update the current record', () => {
  assert.match(
    inlineSource,
    /diag\.updatedAt \|\| diag\.timestamp[\s\S]*diag\.subtitleStatus[\s\S]*diag\.summaryStatus/s,
    'expected the inline diagnostics render keys to include the latest update timestamp together with standardized statuses so second-open cache hits do not get stuck on stale pending content'
  );
});

test('inline subtitle diagnostics rerenders a recreated panel even when the global render key is unchanged', () => {
  assert.match(
    inlineSource,
    /lastRenderKey !== renderKey \|\| !panel\.dataset\.renderKey/,
    'expected syncInlineDiag to force one render pass for a newly recreated details panel so old cached videos do not collapse into a bare “详情” strip'
  );
});

test('inline subtitle diagnostics rerenders a stripped panel even when render keys are still present', () => {
  assert.match(
    inlineSource,
    /function isPanelRendered\(panel\)/,
    'expected inline diagnostics to detect whether the details panel still has its rendered summary/body children'
  );
  assert.match(
    inlineSource,
    /!isPanelRendered\(panel\)/,
    'expected syncInlineDiag and renderPanel to rerender when YouTube strips the panel children but leaves render keys behind'
  );
});

test('full subtitle diagnostics UI renders standardized status and source fields', () => {
  assert.match(
    uiSource,
    /subtitleStatus/,
    'expected diagnostics UI to display subtitleStatus directly'
  );
  assert.match(
    uiSource,
    /summaryStatus/,
    'expected diagnostics UI to display summaryStatus directly'
  );
  assert.match(
    uiSource,
    /subtitleSource/,
    'expected diagnostics UI to display subtitleSource directly'
  );
  assert.match(
    uiSource,
    /summarySource/,
    'expected diagnostics UI to display summarySource directly'
  );
  assert.match(
    uiSource,
    /summaryType/,
    'expected diagnostics UI to display summaryType directly'
  );
});

test('full subtitle diagnostics UI exports files with the YoutuLong filename prefix', () => {
  assert.match(
    uiSource,
    /youtulong_subtitle_diag_2\.0_/,
    'expected diagnostics export filename to use the YoutuLong prefix'
  );
  assert.doesNotMatch(
    uiSource,
    /glarity_subtitle_diag_2\.0_/,
    'expected diagnostics export filename to stop using the old Glarity prefix'
  );
});

test('full subtitle diagnostics UI uses the recent eligible sample window and removes bulky duplicate tables', () => {
  assert.match(
    uiSource,
    /getRecentEligibleSubtitleDiagAggregate/,
    'expected diagnostics UI to request a recent eligible-only aggregate instead of only using the raw recent aggregate'
  );
  assert.match(
    uiSource,
    /竞速获胜/,
    'expected path stats table to rename the old success column to 竞速获胜'
  );
  assert.match(
    uiSource,
    /Path A \/api\/timedtext/,
    'expected the main path stats table to keep Path A visible'
  );
  assert.match(
    uiSource,
    /Path C youtubei\/player/,
    'expected the main path stats table to keep Path C visible'
  );
  assert.doesNotMatch(
    uiSource,
    /Path B ytInitialPlayerResponse/,
    'expected the main path stats table to hide retired Path B from the settings UI'
  );
  assert.match(
    uiSource,
    /fmtNum\(entry\.success \|\| 0\)/,
    'expected 竞速获胜 to continue reading path success counts'
  );
  assert.doesNotMatch(
    uiSource,
    /fmtNum\(entry\.winner \|\| 0\)/,
    'expected 竞速获胜 to stop reading the dedicated winner counter'
  );
  assert.match(
    uiSource,
    /状态正常/,
    'expected the overview header to surface health state directly'
  );
  assert.doesNotMatch(
    uiSource,
    /诊断系统自检/,
    'expected the standalone 诊断系统自检 section to be removed after merging health into overview'
  );
  assert.doesNotMatch(
    uiSource,
    /分层成功率/,
    'expected the layered success-rate table to be removed from the settings UI'
  );
  assert.doesNotMatch(
    uiSource,
    /累计路径统计/,
    'expected path stats to keep only the recent eligible window instead of a duplicate cumulative table'
  );
  assert.doesNotMatch(
    uiSource,
    /最近样本补抓/,
    'expected retry stats to collapse into a single recent eligible table'
  );
  assert.doesNotMatch(
    uiSource,
    /补抓统计/,
    'expected the settings UI to remove the dedicated retry section after subtitle retry cleanup'
  );
  assert.doesNotMatch(
    uiSource,
    /获胜次数/,
    'expected the old 获胜次数 label to be removed from path stats'
  );
  assert.doesNotMatch(
    uiSource,
    /buildHealthSection\(health\)/,
    'expected health rendering to be merged into overview instead of mounting a separate health section'
  );
});

test('full subtitle diagnostics hides aggregate failure-reason and risk-tag cards from the main settings UI', () => {
  assert.doesNotMatch(
    uiSource,
    /buildReasonsSection\(aggregate\)/,
    'expected the main diagnostics page to stop mounting aggregate failure-reason and risk-tag cards'
  );
  assert.doesNotMatch(
    uiSource,
    /失败原因与场景统计/,
    'expected the footer note to stop describing hidden aggregate failure-reason cards'
  );
  assert.doesNotMatch(
    uiSource,
    /风险标签属于规则推断/,
    'expected the footer note to stop describing hidden aggregate risk-tag cards'
  );
  assert.match(
    uiSource,
    /makeTable\(\['时间', 'videoId', '场景', '字幕 \/ 摘要状态', '来源 \/ 作用域', '耗时 \/ 主路径状态', '失败原因 \/ 风险'\]/,
    'expected advanced diagnostic records to keep the per-row failure/risk column'
  );
});

test('full subtitle diagnostics overview no longer renders the duplicate recent eligible count card', () => {
  assert.doesNotMatch(
    uiSource,
    /最近可统计样本/,
    'expected overview cards to remove the duplicate 最近可统计样本 entry once recent samples are already scoped to eligible subtitle records'
  );
});

test('full subtitle diagnostics overview adds a recent-30 summary success card before the recent-100 card', () => {
  assert.match(
    uiSource,
    /getRecentEligibleSubtitleDiagAggregate\(\{ limit: RECENT_SUMMARY_SUCCESS_UI_LIMIT, scanLimit: sampleLimit \}\)/,
    'expected diagnostics UI to request a second eligible aggregate for the recent 30 subtitle-bearing samples'
  );
  assert.match(
    uiSource,
    /\['最近30条摘要成功率'.*?\],\s*\['摘要成功率'/s,
    'expected the recent-30 summary success card to render before the existing recent-100 summary success card'
  );
});

test('full subtitle diagnostics overview moves health beside title and reuses clear statistics action', () => {
  assert.match(
    uiSource,
    /\.gsd-header-title\{[^}]*display:inline-flex/,
    'expected overview header title area to keep 总览 and 状态正常 together on the left'
  );
  assert.match(
    uiSource,
    /function clearSubtitleDiagStats\(cache, render\)/,
    'expected clear statistics behavior to be centralized for all clear buttons'
  );
  assert.match(
    uiSource,
    /function createClearStatsButton\(onClear(?:, compact)?\)/,
    'expected the overview and advanced sections to share the same clear statistics button factory'
  );
  assert.match(
    uiSource,
    /h\('div', \{ class: 'gsd-header-title' \}, '总览', healthBadge\)/,
    'expected 状态正常 health badge to render directly beside 总览'
  );
  assert.match(
    uiSource,
    /buildOverviewSection\([\s\S]*?\(\) => clearSubtitleDiagStats\(cache, render\)[\s\S]*?\)/,
    'expected the overview header clear button to reuse the same cache.clearSubtitleDiagData flow'
  );
});

test('full subtitle diagnostics overview renames, reorders, and recolors the summary cards as requested', () => {
  assert.match(
    uiSource,
    /\['最近30条摘要成功率'.*?\],\s*\['摘要成功率'.*?\],\s*\['最近样本数'.*?\],\s*\['字幕抓取率'/s,
    'expected overview cards to be ordered as recent-30 summary, summary success, recent sample count, and subtitle grab rate'
  );
  assert.match(
    uiSource,
    /\['字幕抓取率'.*?`最近\$\{RECENT_ELIGIBLE_UI_LIMIT\}条有字幕的视频`/s,
    'expected 字幕抓取率 card to describe the recent subtitle-bearing video window using the shared 100-sample constant'
  );
  assert.match(
    uiSource,
    /label === '最近样本数' \|\| label === '字幕抓取率'/,
    'expected recent sample count and subtitle grab rate cards to be marked for neutral number styling'
  );
});

test('full subtitle diagnostics labels manual skipped summaries without treating them as failures', () => {
  assert.match(
    uiSource,
    /skipped_manual:\s*'手动未生成'/,
    'expected diagnostics rows to show a dedicated label for manual trigger rows that have subtitles but no generated summary'
  );
});

test('full subtitle diagnostics computes summary success rates from resolved summary outcomes only', () => {
  assert.match(
    uiSource,
    /function getSummaryResolvedTotal\(entry\)/,
    'expected the overview to use a dedicated summary denominator helper instead of subtitle-eligible sample count'
  );
  assert.match(
    uiSource,
    /const recentSummaryResolvedTotal = getSummaryResolvedTotal\(recentSummaryEligibleAggregate\);/,
    'expected the recent-30 summary card to exclude pending and manually skipped rows from the denominator'
  );
  assert.match(
    uiSource,
    /const recentSummary100ResolvedTotal = getSummaryResolvedTotal\(recentEligibleAggregate\);/,
    'expected the recent-100 summary card to exclude pending and manually skipped rows from the denominator'
  );
  assert.doesNotMatch(
    uiSource,
    /const recentSummaryEligibleTotal = getEligibleTotal\(recentSummaryEligibleAggregate\);/,
    'expected summary success rate not to divide by every subtitle-bearing sample'
  );
});

test('full subtitle diagnostics overview requests recent timing aggregates and renders the four speed cards', () => {
  assert.match(
    uiSource,
    /getRecentSubtitleDiagTimingAggregate\(\{ limit: RECENT_TIMING_30_UI_LIMIT, scanLimit: sampleLimit \}\)/,
    'expected diagnostics UI to request a recent-30 timing aggregate for speed monitoring',
  );
  assert.match(
    uiSource,
    /getRecentSubtitleDiagTimingAggregate\(\{ limit: RECENT_TIMING_100_UI_LIMIT, scanLimit: sampleLimit \}\)/,
    'expected diagnostics UI to request a recent-100 timing aggregate for speed monitoring',
  );
  assert.match(
    uiSource,
    /最近30字幕到达速度/,
    'expected overview cards to include the recent-30 subtitle speed card',
  );
  assert.match(
    uiSource,
    /最近100字幕到达速度/,
    'expected overview cards to include the recent-100 subtitle speed card',
  );
  assert.match(
    uiSource,
    /最近30摘要抵达速度/,
    'expected overview cards to include the recent-30 summary speed card',
  );
  assert.match(
    uiSource,
    /最近100摘要抵达速度/,
    'expected overview cards to include the recent-100 summary speed card',
  );
  assert.match(
    uiSource,
    /中位/,
    'expected speed cards to show the main value as the median speed',
  );
  assert.match(
    uiSource,
    /均值 /,
    'expected speed cards to display average speed in the supporting copy',
  );
  assert.match(
    uiSource,
    /样本不足 5 条/,
    'expected speed cards to show the sample threshold warning when timing samples are insufficient',
  );
});

test('full subtitle diagnostics records and export payload include timing aggregates', () => {
  assert.match(
    uiSource,
    /record\.timing/,
    'expected diagnostics records to surface timing details for each sample',
  );
  assert.match(
    uiSource,
    /recent30TimingAggregate:/,
    'expected export JSON to include the recent-30 timing aggregate',
  );
  assert.match(
    uiSource,
    /recent100TimingAggregate:/,
    'expected export JSON to include the recent-100 timing aggregate',
  );
});

test('full subtitle diagnostics records replace the old decision hint with a cache-summary badge', () => {
  assert.doesNotMatch(
    uiSource,
    /旧决议：/,
    'expected the expanded diagnostics rows to stop rendering the misleading 旧决议 copy'
  );
  assert.match(
    uiSource,
    /record\.summaryLoadKind === 'cache'[\s\S]*'旧摘要'/,
    'expected the expanded diagnostics rows to show 旧摘要 only when the record explicitly marks a cache-loaded summary'
  );
  assert.doesNotMatch(
    uiSource,
    /record\.retryCount/,
    'expected the expanded diagnostics rows to stop rendering retry-count details after subtitle retry cleanup'
  );
  assert.doesNotMatch(
    uiSource,
    /RETRY_STATE_LABELS|RETRY_OUTCOME_LABELS/,
    'expected the settings UI to drop retry-specific label dictionaries once retry UI is removed'
  );
});

test('full subtitle diagnostics path stats hides the timeout count from the main settings UI', () => {
  assert.doesNotMatch(
    uiSource,
    /超时次数/,
    'expected the main diagnostics path-stats table to stop rendering a timeout-count column'
  );
  assert.doesNotMatch(
    uiSource,
    /fmtNum\(entry\.timeout \|\| 0\)/,
    'expected the main diagnostics path-stats table to stop reading timeout counts from path entries'
  );
});
