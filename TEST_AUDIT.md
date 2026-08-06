# YoutuLong 测试审计

审计日期：2026-06-02

## 结论

`tests/` 目录测试数量多，但不建议现在批量删除。

当前测试更像“历史回归护栏”，而不是一套普通项目里按模块整齐排列的单元测试。它们保护的是 YoutuLong 现在最脆弱的几类边界：YouTube 页面注入、字幕多路径抓取、摘要/QA 缓存隔离、Provider fallback、设置页状态迁移、源码层与运行时大 JS 的一致性、Glarity 到 YoutuLong 的入口重命名。

可以清理，但不应直接删除。建议先建立测试索引，再按里程碑分批合并或归档。

## 当前规模

- 测试文件：130 个
- 测试用例标题：559 个
- 测试代码总行数：约 17,046 行

## 分类总览

| 分类 | 数量 | 当前价值 | 建议 |
| --- | ---: | --- | --- |
| `content-script-*` | 33 | 保护页面注入、摘要面板、QA、Prompt、缓存、YouTube 挂载 | 保留 |
| `source-*` | 30 | 保护源码化迁移、runtime bridge、源码与旧运行时一致性 | 迁移期保留 |
| `options-*` | 21 | 保护设置页、Provider、Prompt、缓存、字幕翻译、数据面板 | 保留，部分可合并 |
| `subtitle-*` | 18 | 保护字幕抓取、分段、翻译、诊断、跟随播放 | 保留 |
| `background-*` | 10 | 保护后台请求、Provider fallback、DeepSeek、缓存快路径 | 保留 |
| `glarity-cache-*` | 4 | 保护摘要缓存、数据统计、面板高度 | 保留 |
| `p2-* / p4*` | 5 | 保护阶段迁移、入口重命名、旧 wrapper 清理 | 阶段结束后合并或归档 |
| `settings-* / qa-* / rebrand-* / locale` | 少量 | 保护文案、导航、品牌、占位符 | 可合并 |
| `web-translation-*` | 少量 | 保护网页翻译软关闭策略 | 视产品方向决定 |

## 建议保留

### 1. 当前核心功能测试

这些测试直接对应 README 中的三大核心功能：视频摘要、QA 问答、字幕和翻译。

建议保留：

- `content-script-summary-*`
- `content-script-qa-*`
- `content-script-youtube-*`
- `subtitle-*`
- `background-subtitle-translation-route-regression.test.cjs`
- `subtitle-translation-*`
- `visible-subtitle-panel-verification-regression.test.cjs`

原因：它们保护用户可见行为。删除后，摘要不显示、QA 缓存串线、字幕分段回退、字幕翻译失效、YouTube 冷启动变慢等问题更容易复发。

### 2. Provider 与 DeepSeek 相关测试

建议保留：

- `deepseek-v4-flash-model-regression.test.cjs`
- `options-provider-api-doc-links-regression.test.cjs`
- `options-provider-config-runtime-consumption-regression.test.cjs`
- `background-provider-fallback-runtime-consumption-regression.test.cjs`
- `source-background-provider-fallback-regression.test.cjs`
- `background-main-compatible-provider-runtime-consumption-regression.test.cjs`

原因：README 已经把 DeepSeek 作为优先推荐 Provider。Provider 链路、OpenAI-compatible 请求格式、fallback、API 配置文案都属于产品卖点相关能力，不建议删。

### 3. Prompt 与缓存隔离测试

建议保留：

- `options-youtube-prompt-*`
- `content-script-youtube-prompt-*`
- `background-summary-prompt-hash-regression.test.cjs`
- `source-options-youtube-prompt-state-regression.test.cjs`
- `source-content-script-request-assembly-regression.test.cjs`
- `glarity-cache-summary-type-regression.test.cjs`
- `source-glarity-cache-regression.test.cjs`

原因：多提示词槽位、嘴毒模式、学习笔记模式等是当前重点卖点。缓存必须按 Prompt、summaryType、语言隔离，否则会出现“嘴毒模式拿到学习笔记旧摘要”的问题。

### 4. 数据面板与诊断测试

建议保留：

- `subtitle-diagnostics.test.cjs`
- `subtitle-diagnostics-ui-contract-regression.test.cjs`
- `source-options-subtitle-diagnostics-owner-regression.test.cjs`
- `options-diagnostics-cache-shell-runtime-consumption-regression.test.cjs`
- `glarity-cache-no-subtitle-metrics-regression.test.cjs`

原因：设置面板的数据量化是 README 新强调的优势。这里的测试保护摘要生成成功率、字幕成功率、最近样本、耗时、路径统计等指标不要被误算。

## 可合并

这些测试不是无用，但文件粒度偏碎，后续可以合并成更少的“契约测试”。

### 1. 品牌、文案、locale 类

候选：

- `extension-description-locale-regression.test.cjs`
- `rebrand-visible-copy-regression.test.cjs`
- `qa-video-placeholder-locale-regression.test.cjs`
- `qa-youtube-loading-tip-locale-regression.test.cjs`
- `settings-locale-title-regression.test.cjs`
- `options-nav-i18n-regression.test.cjs`

建议：合并为 `copy-and-locale-contract-regression.test.cjs`。

保留检查点：

- 扩展描述不回退到旧 Glarity 文案。
- 设置页导航文案稳定。
- QA 占位符和 loading 文案稳定。
- zh-CN / zh-TW / en 关键文案不串。

### 2. 样式类

候选：

- `content-script-qa-dark-markdown-style-regression.test.cjs`
- `content-script-summary-panel-collapse-style-source-regression.test.cjs`
- `options-dark-data-panel-style-regression.test.cjs`
- `options-dark-injected-panels-style-regression.test.cjs`
- `content-script-youtube-panel-corner-radius-regression.test.cjs`

建议：合并为 `ui-style-contract-regression.test.cjs`，只保留关键不可回退点。

注意：如果后续 UI 设计大改，这类测试应该先重写，再删旧断言。

### 3. 设置页小行为类

候选：

- `options-header-version-regression.test.cjs`
- `options-export-filename-regression.test.cjs`
- `options-api-settings-copy-regression.test.cjs`
- `options-youtube-prompt-detail-note-height-regression.test.cjs`

建议：合并为 `options-ui-contract-regression.test.cjs`。

## 迁移期临时护栏

这些测试现在还有价值，但它们的价值来自“迁移还没完全结束”。等迁移完成后，可以合并或归档。

### 1. `p4*` 入口重命名测试

候选：

- `p4a-options-entrypoint-rename-regression.test.cjs`
- `p4b-inline-entrypoint-rename-regression.test.cjs`
- `p4c1-cache-core-entrypoint-rename-regression.test.cjs`
- `p4c2-cache-page-entrypoint-rename-regression.test.cjs`

保留条件：

- 仍存在旧 Glarity 命名回流风险。
- manifest、options、cache、diagnostics 入口还在调整。

删除或合并条件：

- 旧 wrapper 文件已彻底移除。
- manifest 和 options 入口稳定。
- 有一个总的 `entrypoint-contract-regression.test.cjs` 能覆盖当前入口。

### 2. `*-runtime-consumption-*` 测试

候选范围：

- `background-*-runtime-consumption-regression.test.cjs`
- `content-script-*-runtime-consumption-regression.test.cjs`
- `options-*-runtime-consumption-regression.test.cjs`

保留条件：

- 旧 bundle 仍需要通过 runtime bridge 消费 `src/` 逻辑。
- L1 inline fallback 仍是当前兼容策略的一部分。

删除或重写条件：

- 对应旧 fallback 已移除。
- 运行时代码完全由 `src/` owner 接管。
- 源码层已有直接单测覆盖同一行为。

## 删除候选

当前没有建议“立即删除”的测试。

可作为后续删除候选的只有阶段性测试，必须满足对应前置条件后再处理。

### 1. 网页翻译软关闭测试

候选：

- `web-translation-runtime-entry-gates-regression.test.cjs`
- `options-web-translation-page-regression.test.cjs`

当前判断：暂不删除。

原因：它们保护的是“网页翻译入口被软关闭，但旧代码保留”的产品策略。这个策略本身还没有被新的产品方向取代。

后续处理：

- 如果网页翻译正式恢复：重写为“网页翻译启用路径”测试。
- 如果网页翻译永久删除：删除旧代码后同步删除这些测试。
- 如果继续软关闭：保留。

### 2. Legacy fallback 测试

候选范围：

- 文件名或断言中含 `legacy fallback`、`old wrapper`、`legacy compatibility slot` 的测试。

当前判断：不直接删除。

原因：很多 legacy 断言保护的是仍然存在的兼容层，而不是无用旧代码。

后续处理：

- 先删除对应 legacy 代码。
- 再把测试从“保护 legacy fallback”改成“确认 legacy fallback 已不存在”。
- 最后等稳定一段时间再删除。

## 最大维护成本来源

### 1. 大文件测试过重

行数最多的测试包括：

- `subtitle-diagnostics.test.cjs`：约 1349 行
- `source-subtitle-content-service-regression.test.cjs`：约 802 行
- `subtitle-readability-v2.test.cjs`：约 759 行
- `source-subtitle-runtime-regression.test.cjs`：约 757 行
- `content-script-qa-isolation-regression.test.cjs`：约 741 行
- `subtitle-content-service.test.cjs`：约 699 行
- `content-script-summary-provider-switch-regression.test.cjs`：约 632 行
- `subtitle-diagnostics-ui-contract-regression.test.cjs`：约 597 行

建议：这些不应优先删除，但可以拆出 fixture、helper 或黄金样本说明，降低阅读成本。

### 2. 静态字符串断言偏多

很多测试直接检查 bundle 字符串。这在源码化迁移期很有用，但长期看维护成本高。

建议：

- 当前保留，因为旧运行时大 JS 仍是事实入口。
- 等 `src/` 完全接管后，逐步替换为源码函数级测试。

### 3. 缺少测试索引

现在最大问题不是测试数量，而是没有一个入口告诉开发者“改哪类代码该跑哪类测试”。

建议：把本审计的分类精简后写入 `DEVELOPMENT.md` 的测试章节。

## 删除原则

删除测试前必须满足以下条件：

1. 测试保护的代码路径已经不存在，或已有更高层测试覆盖同一风险。
2. 对应功能策略已经明确，例如网页翻译恢复、永久删除或继续软关闭。
3. 删除前先跑该测试，确认它当前仍能表达一个明确行为。
4. 删除后跑相关分组测试，确认没有误删当前护栏。
5. 在开发文档里记录替代测试或删除原因。

## 推荐清理顺序

第一阶段：只建索引，不删。

- 在 `DEVELOPMENT.md` 增加“测试怎么跑”章节。
- 按功能列出推荐测试组。

第二阶段：合并低风险小测试。

- 合并文案/locale 测试。
- 合并 UI 样式 contract 测试。
- 合并 options 小行为测试。

第三阶段：处理迁移期测试。

- 等入口重命名、源码化、legacy fallback 移除后，再处理 `p4*` 和 `*-runtime-consumption-*`。

第四阶段：删除阶段性政策测试。

- 只在产品方向明确后处理 `web-translation-*`。

## 当前建议

现在不要删除 `tests/`。

更合适的下一步是：

1. 把测试索引补到 `DEVELOPMENT.md`。
2. 为每类常见改动列出最小推荐测试命令。
3. 建一个 `MERGE_CANDIDATE` 清单，后续单独开一轮测试合并任务。
