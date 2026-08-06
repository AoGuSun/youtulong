# YoutuLong 开发说明

本文档面向需要修改扩展的人。面向用户的介绍见 [README.md](./README.md)。

## 项目结构

- `src/` 是后续开发优先查看和修改的源码层。
- `src/background/`、`src/content-script/`、`src/options/`、`src/cache/`、`src/subtitle/` 分别承载扩展后台、页面注入、设置页、缓存和字幕相关逻辑。
- `content-script.js`、`background.js`、`options.js`、`youtulong-cache*.js` 和 `subtitle/*.js` 是扩展运行时会使用的文件。
- `tests/` 包含面向可见行为、源码与运行时一致性、设置页、服务商路由、缓存和字幕流程的回归测试。
- `tools/` 包含本地诊断和验证脚本。
- `_locales/` 存放扩展文案。
- `images/` 存放界面和服务商图标资源。
- 历史协作日志不随公开仓库分发；当前事实以代码和测试为准。

## 扩展入口

当前本地扩展使用根目录的 `manifest.json`。它声明了：

- Manifest V3 后台 service worker：`background.js`。
- YouTube 字幕早期注入入口：`subtitle/injector.js`。
- 页面脚本与样式：`offline-patch.js`、字幕运行时文件、`content-script.js`、缓存文件和诊断 UI 文件。
- 设置页入口：`options.html`。

`src/manifest.json` 和 `src/manifest.runtime.json` 服务于源码化和构建流程。修改入口行为前，需要先确认当前使用的是哪个 manifest 路径。

## 构建脚本

`build.mjs` 支持两种模式：

```sh
node youtulong_2.0/build.mjs --mode shell --outdir youtulong_2.0/build
node youtulong_2.0/build.mjs --mode runtime --outdir youtulong_2.0/build
```

默认模式是 `shell`。`runtime` 模式会根据 runtime manifest 收集资源，并在指定输出目录下生成 Chromium 扩展目录。

## 本地验证

优先运行和本次改动最相关的测试；如果改动触及共享逻辑，再扩大验证范围。

常用示例：

```sh
node --test youtulong_2.0/tests/content-script-friendly-error-regression.test.cjs
node --test youtulong_2.0/tests/subtitle-readability-v2.test.cjs
node --test youtulong_2.0/tests/source-runtime-build-regression.test.cjs
node --check youtulong_2.0/content-script.js
node --check youtulong_2.0/background.js
```

字幕面板相关检查：

```sh
node youtulong_2.0/tools/verify-visible-subtitle-panel.mjs --local
```

## 测试索引

`tests/` 目录里测试较多，完整审计见 [TEST_AUDIT.md](./TEST_AUDIT.md)。日常开发不需要一次性跑完全部测试，优先按改动类型选择最小相关集合。

### 文档改动

适用于 README、开发说明、审计文档等纯文档更新。

```sh
git diff --check -- youtulong_2.0/README.md youtulong_2.0/DEVELOPMENT.md youtulong_2.0/TEST_AUDIT.md
```

### 视频摘要和主面板

适用于摘要面板、刷新、复制、面板切换、状态展示、模型图标、YouTube 冷启动等改动。

```sh
node --test youtulong_2.0/tests/content-script-summary-provider-switch-regression.test.cjs
node --test youtulong_2.0/tests/content-script-summary-status-contract-regression.test.cjs
node --test youtulong_2.0/tests/content-script-summary-model-icons-regression.test.cjs
node --test youtulong_2.0/tests/content-script-youtube-cold-start-mount-speed-regression.test.cjs
```

### QA 问答

适用于 QA 页面、问答缓存、QA 样式、会话隔离、loading 文案等改动。

```sh
node --test youtulong_2.0/tests/content-script-qa-isolation-regression.test.cjs
node --test youtulong_2.0/tests/content-script-qa-session-adapter-regression.test.cjs
node --test youtulong_2.0/tests/content-script-qa-dark-markdown-style-regression.test.cjs
node --test youtulong_2.0/tests/qa-youtube-loading-tip-locale-regression.test.cjs
```

### YouTube Prompt 和摘要缓存

适用于自定义提示词槽位、嘴毒模式、摘要缓存、Prompt hash、summaryType、语言隔离等改动。

```sh
node --test youtulong_2.0/tests/options-youtube-prompt-runtime-consumption-regression.test.cjs
node --test youtulong_2.0/tests/content-script-youtube-prompt-precedence-regression.test.cjs
node --test youtulong_2.0/tests/background-summary-prompt-hash-regression.test.cjs
node --test youtulong_2.0/tests/glarity-cache-summary-type-regression.test.cjs
node --test youtulong_2.0/tests/source-options-youtube-prompt-state-regression.test.cjs
```

### 字幕和翻译

适用于字幕抓取、可读分段、字幕跟随、字幕翻译 Provider、双语字幕设置等改动。

```sh
node --test youtulong_2.0/tests/subtitle-core.test.cjs
node --test youtulong_2.0/tests/subtitle-content-service.test.cjs
node --test youtulong_2.0/tests/subtitle-readability-v2.test.cjs
node --test youtulong_2.0/tests/subtitle-transcript-follow-regression.test.cjs
node --test youtulong_2.0/tests/subtitle-translation-settings-regression.test.cjs
node youtulong_2.0/tools/verify-visible-subtitle-panel.mjs --local
```

### Provider 和 DeepSeek

适用于 API 设置、DeepSeek 推荐、OpenAI-compatible 请求、provider fallback、API Key 错误展示等改动。

```sh
node --test youtulong_2.0/tests/deepseek-v4-flash-model-regression.test.cjs
node --test youtulong_2.0/tests/options-provider-api-doc-links-regression.test.cjs
node --test youtulong_2.0/tests/source-background-provider-fallback-regression.test.cjs
node --test youtulong_2.0/tests/background-provider-fallback-runtime-consumption-regression.test.cjs
node --test youtulong_2.0/tests/content-script-friendly-error-regression.test.cjs
```

### 设置页和数据面板

适用于设置页导航、Provider 配置、摘要缓存设置、数据面板、导入导出、深色样式等改动。

```sh
node --test youtulong_2.0/tests/settings-sidebar-nav-regression.test.cjs
node --test youtulong_2.0/tests/options-provider-config-runtime-consumption-regression.test.cjs
node --test youtulong_2.0/tests/options-cache-provider-priority-regression.test.cjs
node --test youtulong_2.0/tests/subtitle-diagnostics.test.cjs
node --test youtulong_2.0/tests/subtitle-diagnostics-ui-contract-regression.test.cjs
```

### 源码化、manifest 和入口迁移

适用于 `src/` runtime bridge、build、manifest、旧 wrapper、Glarity 到 YoutuLong 入口重命名等改动。

```sh
node --test youtulong_2.0/tests/source-runtime-build-regression.test.cjs
node --test youtulong_2.0/tests/source-runtime-manifest-regression.test.cjs
node --test youtulong_2.0/tests/source-shell-build-regression.test.cjs
node --test youtulong_2.0/tests/p4a-options-entrypoint-rename-regression.test.cjs
node --test youtulong_2.0/tests/p4b-inline-entrypoint-rename-regression.test.cjs
node --test youtulong_2.0/tests/p4c1-cache-core-entrypoint-rename-regression.test.cjs
node --test youtulong_2.0/tests/p4c2-cache-page-entrypoint-rename-regression.test.cjs
```

### 选择原则

- 先跑最小相关测试，不要默认全量跑 130 个文件。
- 改用户可见行为时，优先跑 `content-script-*`、`subtitle-*` 或 `options-*` 中的对应测试。
- 改 `src/` 但运行时仍依赖旧 JS 时，同时跑对应 `source-*` 和 `*-runtime-consumption-*`。
- 改 manifest、入口文件、build 或 wrapper 时，必须跑 `source-runtime-*`、`source-shell-build-*` 和 `p4*`。
- 删除或合并测试前，先看 [TEST_AUDIT.md](./TEST_AUDIT.md) 的删除原则。

## 开发约定

- 优先做小范围、可验证、对应用户可见问题的改动。
- 修改前先判断需要改源码层、运行时文件，还是两者都需要同步。
- 服务商、缓存、字幕和面板行为改动应配套相应回归测试。
- 不要把 `CODING_LOG.md` 当成当前行为已修复的证据，仍需检查当前代码和测试。
- 浏览器实测前，需要在 `chrome://extensions/` 重新加载本地扩展。

## 常用定位入口

- 摘要和页面面板：`content-script.js`、`src/content-script/`、`youtulong-cache-page.js`。
- 服务商路由和 fallback：`background.js`、`src/background/`。
- 设置页和服务商配置：`options.js`、`src/options/`。
- 字幕处理和翻译：`subtitle/`、`src/subtitle/`。
- 源码与运行时一致性：名称以 `source-` 开头的测试文件。
