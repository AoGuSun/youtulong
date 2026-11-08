<div align="center">

# YoutuLong

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)](https://www.google.com/chrome/)
[![Version](https://img.shields.io/badge/version-2.1-brightgreen.svg)](#下载安装)

<br/>

[![Download ZIP](https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD%20ZIP-main%20%E6%9C%80%E6%96%B0%E6%BA%90%E7%A0%81-2ea44f?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AoGuSun/youtulong/archive/refs/heads/main.zip)
&nbsp;
[![Install Guide](https://img.shields.io/badge/%E5%AE%89%E8%A3%85%E8%AF%B4%E6%98%8E-Load%20unpacked-0969da?style=for-the-badge&logo=googlechrome&logoColor=white)](#下载安装)

在 YouTube **右侧侧栏**完成：**摘要 · 对话问答 · 双语字幕**。

先判断值不值得看，再追问细节，最后对照原文。

[下载安装](#下载安装) · [它能做什么](#它能做什么) · [常见问题](#常见问题)

</div>

## 界面位置

```text
┌────────────────────────── YouTube ──────────────────────────┐
│ [≡]  ▶ YouTube         🔍 Search                  [+] [👤]  │
├────────────────────────────────────┬────────────────────────┤
│                                    │ ┌─ YoutuLong ────────┐ │
│   ┌──────────────────────────┐     │ │ ↻ {Provider} QA 字幕│ │
│   │        视频播放器         │     │ ├────────────────────┤ │
│   │                          │     │ │ {一句话概括}         │ │
│   └──────────────────────────┘     │ │ {2–3 句展开}        │ │
│   {视频标题}                        │ │ Highlights · …      │ │
│   {频道} · 互动                     │ │ Commentary          │ │
│                                    │ └────────────────────┘ │
└────────────────────────────────────┴────────────────────────┘
              主区（左）                        侧栏（右）
```

> 布局示意，非固定文案。侧栏可内滚；窗口变窄时右侧推荐可能被挤占。

---

## 下载安装

**一键下载（始终指向 `main` 最新代码）：**

[![Download ZIP](https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD%20ZIP-youtulong--main.zip-2ea44f?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AoGuSun/youtulong/archive/refs/heads/main.zip)

> 解压后得到 `youtulong-main` 文件夹，再按下面步骤 Load unpacked。

1. 打开 `chrome://extensions/`，开启「开发者模式」。
2. 「加载已解压的扩展程序」→ 本仓库**根目录**（含 `manifest.json`）。
3. 打开任意 YouTube 视频；无侧栏则**刷新**。
4. 「选项」填写 API Key 并选模型（建议先试 **DeepSeek**）。

```text
Load unpacked → 打开视频 → 右侧出摘要 → 需要时切 QA / 双语字幕
```

---

## 它能做什么

```text
侧栏顶栏：  [ 摘要 ]  [ QA ]  [ 字幕 ]   ← 互斥切换
               │         │        │
               ▼         ▼        ▼
            结构摘要   对话追问   双语对照
```

| 视图 | 作用 | 场景 |
| --- | --- | --- |
| **摘要** | 稳定字幕 → 结构与重点 | 长视频 30 秒判断看不看 |
| **问答** | 基于本支视频继续问 | 步骤 / 结论 / 有没有提到 X |
| **字幕** | 段落化 + 双语对照 | 外语学习、摘录、核对依据 |

**支持：** 自定义提示词 · 自定义 API · 数据面板（速度 / 成功率）

---

## 核心能力（示意）

### 1. 双路抓取字幕 → 更稳

摘要、问答、双语都吃字幕。双路并行/备援，降低「有字幕却抓不到」的概率。

```text
                 YouTube 视频
                      │
            ┌─────────┴─────────┐
            ▼                   ▼
       路径 A 抓取           路径 B 抓取
         （主路）              （备路）
            │                   │
            └─────────┬─────────┘
                      ▼
               更稳定的字幕文本
                      │
            ┌─────────┼─────────┐
            ▼         ▼         ▼
          摘要       问答     字幕/双语
```

> 提高的是「有字幕时」的获取稳定性；视频本身无字幕时仍无法凭空生成。

### 2. 对视频内容对话问答

```text
  {本视频字幕/上下文}  +  {你的问题}
                │
                ▼
           QA 视图作答
          （可继续追问）
```

围绕**当前视频**问概念、步骤、结论、人物与工具，而不是无关的泛聊天。

### 3. 字幕双语对照翻译

```text
┌─ 字幕视图 ─────────────────────────────┐
│  00:12  {原文…}                        │
│         {译文…}                        │
│  00:18  {原文…}                        │
│         {译文…}                        │
└────────────────────────────────────────┘
        对照读，而不是只看一层语言
```

### 4. 多槽提示词，支持自定义

```text
提示词槽（摘要风格，可切换）

  [ 默认 ] [ 自定义1 ] [ 自定义2 ] … [ 自定义5 ]
      │         │
      │         └─ 你写的 prompt（学习笔记 / 犀利吐槽 / 投资视角…）
      └─ 系统默认

切换槽位 ──► 按「提示词上下文」匹配缓存
              （学习笔记 ≠ 嘴毒模式 旧结果）
```

适合：同一支视频先「快筛」，再换风格深挖，无需反复改一整段主 prompt。

### 5. 多大模型 API

在选项页选择 Provider、填写 **你自己的 API Key**、挑选模型。

```text
                    ┌─ DeepSeek      ★ 推荐
                    ├─ Qwen
  YoutuLong ────────┼─ Kimi
                    ├─ MiniMax
                    ├─ OpenAI
                    ├─ Gemini
                    └─ 自定义 API
```

| Provider | 说明 |
| --- | --- |
| **DeepSeek** | 优先推荐；适合长字幕与复杂提示词 |
| **Qwen** | 阿里云百炼兼容接口 |
| **Kimi** | Moonshot API |
| **MiniMax** | MiniMax API |
| **OpenAI** | 官方 API |
| **Gemini** | Google AI Studio / Gemini API |
| **自定义 API** | OpenAI 兼容：自填请求地址、模型名与 API Key |

> 具体可选模型名随各家更新；以选项页当前列表为准。另可能保留部分 Web/兼容入口，日常自备 Key 场景以上表为主。

### 6. 数据面板：速度与成功率

选项页 → **数据面板**，用本机样本观察链路是否健康（不是「内容是否属实」打分）。

```text
┌─ 数据面板（示意）──────────────────────────────┐
│  最近 30 / 100 条窗口                          │
│                                                │
│  字幕到达速度     中位 · 最近 30 / 100           │
│  摘要抵达速度     中位 · 最近 30 / 100           │
│                                                │
│  字幕抓取率       {xx%}                        │
│  摘要成功率       {xx%}   ← 链路跑通，≠ 事实分  │
│                                                │
│  路径统计：谁参与、谁抢先成功、失败/跳过…       │
└────────────────────────────────────────────────┘
```

| 你关心的 | 面板上大致对应 |
| --- | --- |
| 字幕快不快 | 最近 30 / 100 **字幕到达速度**（含中位等） |
| 摘要出得慢不慢 | 最近 30 / 100 **摘要抵达速度** |
| 稳不稳 | **字幕抓取率**、**摘要成功率**、路径参与/获胜 |

---

## 适合谁

- 课程 / 教程：摘要建结构，问答抠细节
- 外语视频：双语字幕 + 摘要
- 访谈 / 播客 / 发布会：先筛再完整看
- 创作者：拆结构、换提示词风格对比
- 在意字幕稳定性、想自备多 Provider 的重度用户

---

## 常见问题

<details>
<summary>面板没有出现？</summary>

加载或更新扩展后请刷新 YouTube。扩展加载前已打开的标签，通常需重新进入页面。
</details>

<details>
<summary>没有生成摘要？</summary>

常见原因：无可用字幕、未配置 Provider/Key、请求失败或网络问题。双路抓取提高「有字幕时」的成功率，但无字幕视频仍无法生成。先查选项页再刷新。
</details>

<details>
<summary>摘要质量不稳定？</summary>

受字幕、语言、模型、提示词影响。请配合 QA 与双语字幕原文；也可换提示词槽或换 Provider 对比。
</details>

<details>
<summary>切换提示词后为何像重新生成？</summary>

缓存按提示词上下文隔离，避免风格串味；切换后重新生成是预期行为。
</details>

<details>
<summary>字幕翻译 / 双语不可用？</summary>

取决于是否有可用字幕，以及翻译相关能力是否可用。部分视频没有干净字幕数据。
</details>

<details>
<summary>服务商报错？</summary>

检查 Provider、模型与 API Key；并考虑额度、网络与模型是否可用。数据面板可辅助看近期成功率与耗时。
</details>

---

## 已知限制

- YouTube 改版时，侧栏与抓取路径可能需要扩展更新。
- 双路抓取 ≠ 无字幕也能出内容。
- 效果依赖字幕质量与所选模型。
- 数据面板指标描述**链路**（速度/成功率），**不是**内容事实准确率。
- 各家 API 速度、额度、上下文与稳定性不同；模型列表以选项页为准。

---

## 隐私与数据

完整政策见 [PRIVACY.md](./PRIVACY.md)。

```text
[YouTube 字幕/上下文] → [YoutuLong] → [你配置的 AI API]
                         │
                         └→ chrome.storage（本机 Key / 提示词 / 偏好 / 诊断样本）
```

- Key、提示词等在本机 `chrome.storage`。
- 摘要/问答会把相关文本发到**你配置的**服务商。
- 无 YoutuLong 账号；源码不含你的 Key。
- 导出备份可能含 Key，**勿**公开分享或提交仓库。

---

## 开发与测试

见 [DEVELOPMENT.md](./DEVELOPMENT.md)。

```bash
node --test tests/
```

仓库已含可 Load unpacked 的运行时文件。

---

## 许可证

[MIT](./LICENSE)
