#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdtemp, rm } from 'node:fs/promises'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const extensionRoot = path.resolve(__dirname, '..')

const DEFAULT_VIDEO_URL = 'https://www.youtube.com/watch?v=Ps0Si4FhOPM'

const visiblePanelProblemFixture = [
  {
    start: '17',
    duration: '31',
    time: 17000,
    text: 'Now big brother meets big data. For the last decade or so, Western media has been talking about how the Chinese government is pioneering technology which allows them to keep tabs on their entire population. What you do, say, and even think is being monitored and marked against you. Back in 2018, we were being told that they were on the verge of being able to assign everyone in China a social credit score, which could radically affect the lives of people',
  },
  {
    start: '48',
    duration: '25',
    time: 48000,
    text: "with a low rating. Sounds dramatic, but it's the party line. Pilot programs for a national social credit system are already underway.",
  },
]

function parseArgs(argv) {
  const result = {
    browser: false,
    json: false,
    videoUrl: DEFAULT_VIDEO_URL,
    chromePath: process.env.CHROME_PATH || '',
    extensionDir: extensionRoot,
    timeoutMs: 45_000,
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--browser') result.browser = true
    else if (arg === '--local') result.browser = false
    else if (arg === '--json') result.json = true
    else if (arg === '--video-url') result.videoUrl = argv[++index] || result.videoUrl
    else if (arg === '--chrome') result.chromePath = argv[++index] || ''
    else if (arg === '--extension') result.extensionDir = path.resolve(argv[++index] || result.extensionDir)
    else if (arg === '--timeout-ms') result.timeoutMs = Number(argv[++index]) || result.timeoutMs
  }

  return result
}

function hasTerminalBoundary(text) {
  return /[.!?。？！]["'”’)\]]*$/.test(String(text || '').trim())
}

function countSentenceTerminators(text) {
  return (String(text || '').match(/[.!?。？！]/g) || []).length
}

function analyzeRows(rows) {
  const normalized = (rows || []).map((row, index) => ({
    index,
    time: row.time || '',
    text: String(row.text || '').replace(/\s+/g, ' ').trim(),
  })).filter((row) => row.text)

  const longRows = normalized
    .filter((row) => row.text.length > 320)
    .map((row) => ({
      index: row.index,
      time: row.time,
      length: row.text.length,
      sentenceTerminators: countSentenceTerminators(row.text),
      text: row.text,
    }))

  const nonTerminalRows = normalized
    .filter((row) => !hasTerminalBoundary(row.text))
    .map((row) => ({
      index: row.index,
      time: row.time,
      length: row.text.length,
      text: row.text,
    }))

  const suspectSocialCreditRow = normalized.find((row) => (
    row.text.includes('Now big brother meets big data.')
    && row.text.includes('Back in 2018')
  ))

  return {
    totalRows: normalized.length,
    maxLength: normalized.reduce((max, row) => Math.max(max, row.text.length), 0),
    longRowCount: longRows.length,
    nonTerminalRowCount: nonTerminalRows.length,
    suspectSocialCreditRow: suspectSocialCreditRow ? {
      index: suspectSocialCreditRow.index,
      time: suspectSocialCreditRow.time,
      length: suspectSocialCreditRow.text.length,
      sentenceTerminators: countSentenceTerminators(suspectSocialCreditRow.text),
      text: suspectSocialCreditRow.text,
    } : null,
    longRows,
    nonTerminalRows,
    rows: normalized,
  }
}

function checkVisiblePanelSplit(rows) {
  const analysis = analyzeRows(rows)
  const texts = analysis.rows.map((row) => row.text)
  const checks = {
    noHugeRows: analysis.longRowCount === 0,
    socialCreditIntroSplit: (
      texts.includes('Now big brother meets big data.')
      && texts.some((text) => text.startsWith('For the last decade or so, Western media has been talking'))
      && texts.some((text) => text.startsWith('What you do, say, and even think is being monitored'))
      && texts.some((text) => text.startsWith('Back in 2018, we were being told'))
    ),
    noDanglingSocialCreditIntro: !analysis.suspectSocialCreditRow,
  }

  return {
    ok: Object.values(checks).every(Boolean),
    checks,
    analysis,
  }
}

async function runLocalBuilderVerification(extensionDir) {
  const legacyService = require(path.join(extensionDir, 'subtitle', 'subtitle-content-service.js'))
  const sourceRuntime = await import(pathToFileURL(path.join(extensionDir, 'src', 'subtitle', 'runtime.js')).href)

  const legacyRows = legacyService.buildDisplayTranscriptEntries(visiblePanelProblemFixture, { language: 'en' })
  const sourceRows = sourceRuntime.buildDisplayTranscriptEntries(visiblePanelProblemFixture, { language: 'en' })

  return {
    fixture: {
      id: 'visible-social-credit-00-17',
      inputRows: visiblePanelProblemFixture.map((row) => ({
        time: row.start,
        length: row.text.length,
        text: row.text,
      })),
    },
    legacyService: checkVisiblePanelSplit(legacyRows),
    sourceRuntime: checkVisiblePanelSplit(sourceRows),
  }
}

function runBundleChainVerification(extensionDir) {
  const source = fs.readFileSync(path.join(extensionDir, 'content-script.js'), 'utf8')
  const markers = {
    readsDisplaySubtitleCache: /readDisplaySubtitleCache/.test(source),
    buildsDisplayTranscriptEntries: /buildDisplayTranscriptEntries/.test(source),
    returnsDisplayTranscriptToSubTab: /transcript:glarityDisplayTranscriptList/.test(source),
    topTabRendersCurrentTranscriptByDefault: /Q12,\{showOrigin:e1,originTranscript:q,currentTranscript:E,switchTranscriptIsLoading:x\}/.test(source),
    hasOriginalTranscriptToggleBranch: /r\?\(0,od\.jsx\)\("div",\{className:"glarity--content"[\s\S]{0,220}i\.length>0\?i\.map/.test(source),
    sourceRuntimeImportCacheBusted: /chrome\.runtime\.getURL\('src\/subtitle\/runtime\.js'\)\s*\+\s*'\?glarityReadableRuntime='/.test(source),
    languageSwitchUsesDisplayTranscriptList: /transcriptList:H1,displayTranscriptList:glarityManualDisplayTranscriptList,rawTranscript:E1\}=yield kO1[\s\S]{0,900}Y\(glarityManualDisplayTranscriptList&&glarityManualDisplayTranscriptList\.length\?glarityManualDisplayTranscriptList:H1\)/.test(source),
    languageSwitchStillUsesCompressedTranscriptList: /let\{transcriptList:H1,rawTranscript:E1\}=yield kO1/.test(source),
  }

  return {
    ok: markers.readsDisplaySubtitleCache
      && markers.buildsDisplayTranscriptEntries
      && markers.returnsDisplayTranscriptToSubTab
      && markers.topTabRendersCurrentTranscriptByDefault
      && markers.hasOriginalTranscriptToggleBranch
      && markers.sourceRuntimeImportCacheBusted
      && markers.languageSwitchUsesDisplayTranscriptList
      && !markers.languageSwitchStillUsesCompressedTranscriptList,
    markers,
    warnings: [
      markers.languageSwitchStillUsesCompressedTranscriptList
        ? 'Manual language switching still appears to feed transcriptList into the visible Sub panel instead of displayTranscriptList.'
        : '',
    ].filter(Boolean),
  }
}

function findChromeExecutable(explicitPath) {
  const candidates = [
    explicitPath,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ].filter(Boolean)

  return candidates.find((candidate) => fs.existsSync(candidate)) || ''
}

async function waitForHttp(url, timeoutMs) {
  const startedAt = Date.now()
  let lastError = null
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url)
      if (response.ok) return response
      lastError = new Error(`HTTP ${response.status}`)
    } catch (error) {
      lastError = error
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw lastError || new Error(`Timed out waiting for ${url}`)
}

class CdpClient {
  constructor(webSocketUrl) {
    if (typeof WebSocket !== 'function') {
      throw new Error('This Node runtime does not expose a global WebSocket. Use local verification or install a browser automation dependency.')
    }
    this.nextId = 1
    this.pending = new Map()
    this.socket = new WebSocket(webSocketUrl)
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data || '{}'))
      if (!message.id) return
      const pending = this.pending.get(message.id)
      if (!pending) return
      this.pending.delete(message.id)
      if (message.error) pending.reject(new Error(message.error.message || JSON.stringify(message.error)))
      else pending.resolve(message.result)
    })
  }

  async open() {
    if (this.socket.readyState === WebSocket.OPEN) return
    await new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true })
      this.socket.addEventListener('error', reject, { once: true })
    })
  }

  send(method, params = {}) {
    const id = this.nextId++
    const payload = JSON.stringify({ id, method, params })
    const promise = new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
    })
    this.socket.send(payload)
    return promise
  }

  close() {
    try {
      this.socket.close()
    } catch {}
  }
}

async function createPageTarget(port, url) {
  const endpoint = `http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`
  let response = await fetch(endpoint, { method: 'PUT' })
  if (!response.ok) response = await fetch(endpoint)
  if (!response.ok) throw new Error(`Failed to create Chrome target: HTTP ${response.status}`)
  return response.json()
}

async function evaluate(client, expression, options = {}) {
  const result = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: !!options.awaitPromise,
    returnByValue: true,
  })
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Runtime.evaluate failed')
  }
  return result.result?.value
}

async function waitFor(client, expression, timeoutMs, intervalMs = 500) {
  const startedAt = Date.now()
  let lastValue = null
  while (Date.now() - startedAt < timeoutMs) {
    lastValue = await evaluate(client, expression)
    if (lastValue) return lastValue
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }
  return lastValue
}

async function runBrowserDomVerification(options) {
  const chromePath = findChromeExecutable(options.chromePath)
  if (!chromePath) {
    throw new Error('Chrome executable not found. Pass --chrome /path/to/chrome or set CHROME_PATH.')
  }

  const profileDir = await mkdtemp(path.join(os.tmpdir(), 'glarity-visible-subtitle-'))
  const port = 9222 + Math.floor(Math.random() * 1000)
  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--disable-extensions-except=${options.extensionDir}`,
    `--load-extension=${options.extensionDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-popup-blocking',
    '--window-size=1400,1000',
    'about:blank',
  ], {
    stdio: ['ignore', 'ignore', 'ignore'],
  })

  try {
    await waitForHttp(`http://127.0.0.1:${port}/json/version`, 10_000)
    const target = await createPageTarget(port, options.videoUrl)
    const client = new CdpClient(target.webSocketDebuggerUrl)
    await client.open()
    await client.send('Runtime.enable')
    await client.send('Page.enable')
    await waitFor(client, 'document.readyState === "complete" || document.readyState === "interactive"', options.timeoutMs)

    await waitFor(client, '!!document.querySelector("section.glarity--custom__summary,#glarity--custom__summary")', options.timeoutMs)
    await evaluate(client, `(() => {
      const candidates = [...document.querySelectorAll('.glarity--segmented-item,button,[role="tab"],[class*="segmented"]')];
      const sub = candidates.find((node) => /\\bSub\\b|字幕|transcript/i.test(node.textContent || '') || node.querySelector('img[src*="sub"]'));
      if (sub) {
        sub.click();
        return true;
      }
      return false;
    })()`)

    await waitFor(client, '!!document.querySelector(".glarity--tabs-gpt--transcript .glarity--transcript,.glarity--transcript-scroll .glarity--transcript")', options.timeoutMs)
    const domSnapshot = await evaluate(client, `(() => {
      const tab = document.querySelector('.glarity--tabs-gpt--transcript') || document;
      const rows = [...tab.querySelectorAll('.glarity--transcript')].map((row, index) => {
        const timeNode = row.querySelector('.transcript--time');
        const textNode = row.querySelector('.transcript--text');
        const time = (timeNode && timeNode.textContent || '').replace(/\\s+/g, ' ').trim();
        const text = (textNode && textNode.textContent || '').replace(/\\s+/g, ' ').trim();
        return { index, time, text };
      }).filter((row) => row.text);
      return {
        href: location.href,
        title: document.title,
        hasPanel: !!document.querySelector('section.glarity--custom__summary,#glarity--custom__summary'),
        hasTranscriptTab: !!document.querySelector('.glarity--tabs-gpt--transcript'),
        topTabText: [...document.querySelectorAll('.glarity--segmented-item,[role="tab"],button')].slice(0, 12).map((node) => (node.textContent || '').replace(/\\s+/g, ' ').trim()).filter(Boolean),
        rows,
      };
    })()`)
    client.close()

    return {
      ok: checkVisiblePanelSplit(domSnapshot.rows).ok,
      dom: {
        ...domSnapshot,
        visiblePanel: checkVisiblePanelSplit(domSnapshot.rows),
      },
    }
  } finally {
    chrome.kill('SIGTERM')
    await rm(profileDir, { recursive: true, force: true }).catch(() => {})
  }
}

function toReport(local, bundle, browser, extensionDir) {
  const ok = local.legacyService.ok
    && local.sourceRuntime.ok
    && bundle.ok
    && (!browser || browser.ok)

  return {
    ok,
    checkedAt: new Date().toISOString(),
    extensionRoot: extensionDir,
    local,
    bundle,
    browser: browser || null,
  }
}

function printHuman(report) {
  const line = (label, value) => console.log(`${label}: ${value}`)
  line('overall', report.ok ? 'ok' : 'failed')
  line('extension', report.extensionRoot)
  line('local legacy service', report.local.legacyService.ok ? 'ok' : 'failed')
  line('local source runtime', report.local.sourceRuntime.ok ? 'ok' : 'failed')
  line('bundle chain', report.bundle.ok ? 'ok' : 'failed')
  if (report.bundle.warnings.length) {
    console.log('warnings:')
    report.bundle.warnings.forEach((warning) => console.log(`- ${warning}`))
  }
  if (report.browser) {
    line('browser DOM', report.browser.ok ? 'ok' : 'failed')
    const visible = report.browser.dom.visiblePanel.analysis
    line('browser rows', visible.totalRows)
    line('browser max length', visible.maxLength)
    line('browser long rows', visible.longRowCount)
    if (visible.suspectSocialCreditRow) {
      console.log('suspect row:')
      console.log(JSON.stringify(visible.suspectSocialCreditRow, null, 2))
    }
  } else {
    line('browser DOM', 'not run; pass --browser to load Chrome and inspect the real panel')
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const local = await runLocalBuilderVerification(options.extensionDir)
  const bundle = runBundleChainVerification(options.extensionDir)
  const browser = options.browser ? await runBrowserDomVerification(options) : null
  const report = toReport(local, bundle, browser, options.extensionDir)

  if (options.json) console.log(JSON.stringify(report, null, 2))
  else printHuman(report)

  process.exitCode = report.ok ? 0 : 1
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error))
  process.exitCode = 1
})
