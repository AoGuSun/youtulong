const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

async function loadSourceSubtitleModule(entry = 'content-service.ts') {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, '..', 'src', 'subtitle', entry),
  ).href
  return import(moduleUrl)
}

function createStorage(initialEntries = {}) {
  const data = new Map(
    Object.entries(initialEntries).map(([key, value]) => [
      key,
      typeof value === 'string' ? value : JSON.stringify(value),
    ]),
  )
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
    removeItem(key) {
      data.delete(key)
    },
  }
}

function loadPageRuntime() {
  const runtimePath = path.join(__dirname, '..', 'subtitle', 'subtitle-runtime.js')
  delete globalThis.GlaritySubtitlePageRuntime
  delete require.cache[runtimePath]
  return require(runtimePath)
}

function createEnglishDisplaySentenceGapFixture() {
  return [
    {
      start: '0',
      duration: '17',
      time: 0,
      text: "China has reportedly got more than 700 million CCTV cameras these days. Across the country, cameras and spyware are watching. That's one camera for every two citizens. China has long been a surveillance state.",
    },
    {
      start: '17',
      duration: '22',
      time: 17000,
      text: 'Now big brother meets big data. For the last decade or so, Western media has been talking about how the Chinese government is pioneering technology which allows them to keep tabs on their entire population. What you do, say, and even think is being monitored and marked against you. Back in 2018, we were being',
    },
    {
      start: '39',
      duration: '21',
      time: 39000,
      text: "told that they were on the verge of being able to assign everyone in China a social credit score, which could radically affect the lives of people with a low rating. Sounds dramatic, but it's the party line. Pilot programs for a national social credit system are already underway. By 2020, the official",
    },
    {
      start: '60',
      duration: '15',
      time: 60000,
      text: 'outline boasts it will allow the trustworthy to roam freely under heaven while making it hard for the discredited to take a single step. This system has been discussed widely in Western media and politics for more than a decade now.',
    },
  ]
}

function assertEnglishDisplaySentenceGapFixed(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.equal(texts.some((text) => /\bwe were being$/i.test(text)), false)
  assert.equal(texts.some((text) => /\bthe official$/i.test(text)), false)
  assert.ok(texts.some((text) => text.includes('Back in 2018, we were being told that they were on the verge')))
  assert.ok(texts.some((text) => text.includes('By 2020, the official outline boasts it will allow')))

  const backIn2018 = entries.find((entry) => entry.text.includes('Back in 2018, we were being told'))
  assert.ok(backIn2018)
  assert.equal(backIn2018.time, '00:17')
  assert.equal(backIn2018.start, 17)
  assert.equal(backIn2018.cueStartIndex, 1)
  assert.equal(backIn2018.cueEndIndex, 2)
  assert.ok(backIn2018.boundaryInfo)

  const by2020 = entries.find((entry) => entry.text.includes('By 2020, the official outline boasts'))
  assert.ok(by2020)
  assert.equal(by2020.time, '00:39')
  assert.equal(by2020.start, 39)
  assert.equal(by2020.cueStartIndex, 2)
  assert.equal(by2020.cueEndIndex, 3)
  assert.ok(by2020.boundaryInfo)
}

function createEnglishDisplayContinuationFixture() {
  return [
    { start: '0', duration: '2', time: 0, text: 'Western media spread the story across the political spectrum.' },
    { start: '2', duration: '2', time: 2000, text: 'just the latest in this everexpanding surveillance state.' },
    { start: '10', duration: '2', time: 10000, text: 'This policy was written.' },
    { start: '12', duration: '2', time: 12000, text: 'in Chinese for local officials.' },
    { start: '26', duration: '2', time: 26000, text: 'This place is beautiful.' },
    { start: '38', duration: '2', time: 38000, text: 'we finally made it to the top.' },
  ]
}

function assertEnglishDisplayContinuationFixed(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.ok(texts.some((text) => text === 'Western media spread the story across the political spectrum. just the latest in this everexpanding surveillance state.'))
  assert.ok(texts.some((text) => text === 'This policy was written. in Chinese for local officials.'))
  assert.ok(texts.includes('This place is beautiful.'))
  assert.ok(texts.includes('we finally made it to the top.'))
}

function createEnglishDisplayShortCueSentenceFixture() {
  return [
    { start: '17', duration: '2', time: 17000, text: 'Now big brother meets big data. For the last' },
    { start: '19', duration: '2', time: 19000, text: 'decade or so, Western media has been talking' },
    { start: '21', duration: '2', time: 21000, text: 'about how the Chinese government is pioneering' },
    { start: '23', duration: '2', time: 23000, text: 'technology which allows them to keep tabs on' },
    { start: '25', duration: '2', time: 25000, text: 'their entire population. What you do, say,' },
    { start: '27', duration: '2', time: 27000, text: 'and even think is being monitored and marked' },
    { start: '29', duration: '2', time: 29000, text: 'against you. Back in 2018, we were being' },
    { start: '31', duration: '2', time: 31000, text: 'told that they were on the verge of being' },
    { start: '33', duration: '2', time: 33000, text: 'able to assign everyone in China a social' },
    { start: '35', duration: '2', time: 35000, text: 'credit score, which could radically affect the' },
    { start: '37', duration: '2', time: 37000, text: 'lives of people with a low rating. Sounds dramatic,' },
    { start: '39', duration: '2', time: 39000, text: "but it's the party line." },
  ]
}

function createEnglishDisplayMultiCueLongFixture() {
  return [
    { start: '0', duration: '4', time: 0, text: 'Automatic captions sometimes arrive as many short fragments without enough punctuation' },
    { start: '4', duration: '4', time: 4000, text: 'and the readable display builder can merge those fragments into one very tall subtitle card' },
    { start: '8', duration: '4', time: 8000, text: 'that becomes difficult to scan when translation is shown underneath on a small laptop screen' },
    { start: '12', duration: '4', time: 12000, text: 'so the final display row still needs a local length cap even when it came from several raw cues' },
    { start: '16', duration: '4', time: 16000, text: 'because the user sees the merged row as one block rather than separate source caption fragments' },
  ]
}

function assertEnglishDisplayShortCueSentencesSplit(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.ok(texts.includes('Now big brother meets big data.'))
  assert.ok(texts.some((text) => text.startsWith('For the last decade or so, Western media has been talking')))
  assert.ok(texts.some((text) => text.startsWith('What you do, say, and even think is being monitored')))
  assert.ok(texts.some((text) => text.startsWith('Back in 2018, we were being told')))
  assert.equal(
    texts.some((text) => text.includes('Now big brother meets big data') && text.includes('Back in 2018')),
    false,
  )
  assert.equal(entries.every((entry) => entry.text.length <= 320), true)
}

function assertEnglishDisplayLongRowsCapped(entries) {
  assert.ok(entries.length > 1, 'long visible English rows should be split for the subtitle panel')
  assert.equal(
    entries.every((entry) => entry.text.length <= 320),
    true,
    `expected every visible row to be <= 320 chars, got ${entries.map((entry) => entry.text.length).join(', ')}`,
  )
  assert.equal(entries[0].time, '00:00')
  assert.ok(entries.every((entry) => entry.boundaryInfo), 'split rows should keep boundary metadata')
  assert.equal(
    entries.some((entry) => /^to\b/i.test(entry.text)),
    false,
    'length split should avoid opening a visible row with a dangling preposition',
  )
}

function createEnglishVisibleBoundaryRepairFixture() {
  return [
    {
      start: '94',
      duration: '8',
      time: 94000,
      text: 'It will convict you of jaywalking and take money out of your bank account with no intermediating judiciary at all and show a picture of you to the people in the neighborhood so they know',
    },
    {
      start: '94',
      duration: '6',
      time: 94000,
      text: 'that you have jaywalked and reduce your social credit score.',
    },
    {
      start: '1059',
      duration: '4',
      time: 1059000,
      text: "They laid out plans to assess people's financial credit, introduce social credit codes like social security numbers or tax file numbers,",
    },
    {
      start: '1059',
      duration: '4',
      time: 1059000,
      text: 'and create public databases to look up whether a business you were dealing with was dodgy.',
    },
    {
      start: '2000',
      duration: '5',
      time: 2000000,
      text: 'Sounds dramatic, but it is the party line.',
    },
    {
      start: '2005',
      duration: '5',
      time: 2005000,
      text: 'Pilot programs for a national social credit system are already underway.',
    },
    {
      start: '3000',
      duration: '4',
      time: 3000000,
      text: 'This is a deliberately long unfinished row that should not be merged because the combined visible subtitle text would move beyond the safe two hundred and sixty character repair limit even though the ending is dangling',
    },
    {
      start: '3004',
      duration: '4',
      time: 3004000,
      text: 'and this continuation would make the visible row too long for the injected Sub panel and should therefore stay separate.',
    },
    {
      start: '4000',
      duration: '3',
      time: 4000000,
      text: 'This visible subtitle row describes a manufacturing process with enough details about materials, operators, testing, and production capacity',
    },
    {
      start: '4003',
      duration: '3',
      time: 4003000,
      text: 'Another independent sentence starts here and should remain separate even if the previous row has no final punctuation.',
    },
    {
      start: '4010',
      duration: '2',
      time: 4010000,
      text: 'Market analysts keep pointing at the same scattered evidence from factories, suppliers, charging networks, and battery labs, because the data suggests we are seeing a lot of',
    },
    {
      start: '4011',
      duration: '2',
      time: 4011000,
      text: 'investment in this area before the public conversation fully catches up.',
    },
    {
      start: '5000',
      duration: '1',
      time: 5000000,
      text: 'But',
    },
    {
      start: '5001',
      duration: '2',
      time: 5001000,
      text: '>> back at home it is now clear.',
    },
    {
      start: '5010',
      duration: '2',
      time: 5010000,
      text: "But here it does seem like we're seeing a lot of",
    },
    {
      start: '5012',
      duration: '2',
      time: 5012000,
      text: '>> very very large cars launching.',
    },
    {
      start: '5020',
      duration: '2',
      time: 5020000,
      text: 'I hope it does sell well but',
    },
    {
      start: '5022',
      duration: '2',
      time: 5022000,
      text: '>> my view is that people are probably looking for those slightly bigger cars.',
    },
    {
      start: '5030',
      duration: '2',
      time: 5030000,
      text: 'Matt McRae, former executive at DroneShield, says, quote,',
    },
    {
      start: '5032',
      duration: '2',
      time: 5032000,
      text: '"Data centers are secondary targets right after obvious military sites."',
    },
    {
      start: '5040',
      duration: '1',
      time: 5040000,
      text: 'Rick',
    },
    {
      start: '5041',
      duration: '2',
      time: 5041000,
      text: "Falfiner's article, the original text is now gone.",
    },
    {
      start: '5050',
      duration: '2',
      time: 5050000,
      text: 'Now, that is exactly the same kind of system that Western countries call a credit score or a credit report. you know this one',
    },
    {
      start: '5052',
      duration: '2',
      time: 5052000,
      text: 'that begins a different explanation and should not be merged just because the previous row ends with this one',
    },
    {
      start: '5060',
      duration: '3',
      time: 5060000,
      text: 'This is a long ASR line without punctuation but it reads as a complete thought for the viewer even though the source transcript gives us no final punctuation',
    },
    {
      start: '5063',
      duration: '2',
      time: 5063000,
      text: 'The next section starts a different topic and must remain separate.',
    },
  ]
}

function assertEnglishVisibleBoundaryRepaired(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.ok(texts.includes('It will convict you of jaywalking and take money out of your bank account with no intermediating judiciary at all and show a picture of you to the people in the neighborhood so they know that you have jaywalked and reduce your social credit score.'))
  assert.ok(texts.includes("They laid out plans to assess people's financial credit, introduce social credit codes like social security numbers or tax file numbers, and create public databases to look up whether a business you were dealing with was dodgy."))
  assert.ok(texts.includes('Sounds dramatic, but it is the party line.'))
  assert.ok(texts.includes('Pilot programs for a national social credit system are already underway.'))
  assert.equal(
    texts.some((text) => text.includes('safe two hundred and sixty character repair limit') && text.includes('this continuation would make')),
    false,
  )
  assert.ok(texts.includes('This visible subtitle row describes a manufacturing process with enough details about materials, operators, testing, and production capacity'))
  assert.ok(texts.includes('Another independent sentence starts here and should remain separate even if the previous row has no final punctuation.'))
  assert.equal(
    texts.some((text) => text.includes('production capacity Another independent sentence')),
    false,
  )
  assert.ok(texts.includes('Market analysts keep pointing at the same scattered evidence from factories, suppliers, charging networks, and battery labs, because the data suggests we are seeing a lot of investment in this area before the public conversation fully catches up.'))
  assert.ok(texts.includes('But >> back at home it is now clear.'))
  assert.ok(texts.includes("But here it does seem like we're seeing a lot of >> very very large cars launching."))
  assert.ok(texts.includes('I hope it does sell well but >> my view is that people are probably looking for those slightly bigger cars.'))
  assert.ok(texts.includes('Matt McRae, former executive at DroneShield, says, quote, "Data centers are secondary targets right after obvious military sites."'))
  assert.ok(texts.includes("Rick Falfiner's article, the original text is now gone."))
  assert.ok(texts.includes('Now, that is exactly the same kind of system that Western countries call a credit score or a credit report. you know this one'))
  assert.ok(texts.includes('that begins a different explanation and should not be merged just because the previous row ends with this one'))
  assert.equal(
    texts.some((text) => text.includes('you know this one that begins a different explanation')),
    false,
  )
  assert.ok(texts.includes('This is a long ASR line without punctuation but it reads as a complete thought for the viewer even though the source transcript gives us no final punctuation'))
  assert.ok(texts.includes('The next section starts a different topic and must remain separate.'))

  const repairedThat = entries.find((entry) => entry.text.includes('so they know that you have jaywalked'))
  assert.ok(repairedThat)
  assert.equal(repairedThat.time, '01:34')
  assert.equal(repairedThat.cueStartIndex, 0)
  assert.equal(repairedThat.cueEndIndex, 1)
  assert.ok(repairedThat.boundaryInfo?.reasons?.includes('readability.visible_boundary_repair'))

  const repairedComma = entries.find((entry) => entry.text.includes('tax file numbers, and create public databases'))
  assert.ok(repairedComma)
  assert.equal(repairedComma.time, '17:39')
  assert.equal(repairedComma.cueStartIndex, 2)
  assert.equal(repairedComma.cueEndIndex, 3)
  assert.ok(repairedComma.boundaryInfo?.reasons?.includes('readability.visible_boundary_repair'))
}

function createJapaneseVisibleBoundaryRepairFixture() {
  return [
    { start: '1', duration: '4', time: 1000, text: '自分がなんかゴミだなとかクズだなみたい' },
    { start: '5', duration: '4', time: 5000, text: 'な過激な考えが当時本当にあっ' },
    { start: '9', duration: '5', time: 9000, text: 'て9年にわる引きこもり生活の苦しい' },
    { start: '14', duration: '5', time: 14000, text: '現実親たちも対応に苦悩をしてい' },
    { start: '19', duration: '4', time: 19000, text: 'ます困ってるのがねあの私以外の人と' },
    { start: '23', duration: '2', time: 23000, text: '交われ' },
    { start: '25', duration: '4', time: 25000, text: 'ない引きこもりは最新の水計でおよそ' },
    { start: '29', duration: '2', time: 29000, text: '146' },
    { start: '31', duration: '3', time: 31000, text: '万人さらに増加するという味方' },
    { start: '60', duration: '3', time: 60000, text: '国家が会人を強めていく可能性は十分にあると思います。' },
    { start: '63', duration: '4', time: 63000, text: 'で、その時に、え、アメリカ国民としては' },
    { start: '80', duration: '3', time: 80000, text: '7日に発表した新型AIです。' },
    { start: '83', duration: '3', time: 83000, text: '。このミュトスについて日本経済新聞に聞きました。' },
  ]
}

function assertJapaneseVisibleBoundaryRepaired(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.ok(texts.includes('自分がなんかゴミだなとかクズだなみたいな過激な考えが当時本当にあって9年にわる引きこもり生活の苦しい'))
  assert.ok(texts.includes('現実親たちも対応に苦悩をしています困ってるのがねあの私以外の人と交われない引きこもりは最新の水計でおよそ146万人さらに増加するという味方'))
  assert.equal(texts.includes('146'), false)
  assert.equal(texts.some((text) => /^[。！？、，,]/.test(text)), false)
  assert.ok(texts.includes('7日に発表した新型AIです。このミュトスについて日本経済新聞に聞きました。'))
  assert.ok(texts.includes('国家が会人を強めていく可能性は十分にあると思います。'))
  assert.ok(texts.includes('で、その時に、え、アメリカ国民としては'))
  assert.equal(texts.some((text) => text.includes('思います。で、その時に')), false)

  const repairedPolite = entries.find((entry) => entry.text.includes('苦悩をしています困ってる'))
  assert.ok(repairedPolite)
  assert.equal(repairedPolite.time, '00:14')
  assert.equal(repairedPolite.cueStartIndex, 3)
  assert.equal(repairedPolite.cueEndIndex, 8)
  assert.ok(repairedPolite.boundaryInfo?.reasons?.includes('readability.japanese_visible_boundary_repair'))
}

function createJapaneseRawCueAwareComfortFixture() {
  return [
    { start: '0', duration: '2', time: 0, text: 'ひきこもり支援の現場では家族だけで抱え込ませない地域の相談体制について' },
    { start: '2', duration: '2', time: 2000, text: '専門家が長い時間をかけて詳しく話しました。' },
    { start: '4', duration: '2', time: 4000, text: '。さらに行政と学校が連携して支援を' },
    { start: '6', duration: '2', time: 6000, text: 'してい' },
    { start: '8', duration: '2', time: 8000, text: 'ます。家庭だけで抱え込まない仕組みづくりが必要です。' },
  ]
}

function assertJapaneseRawCueAwareComfortRebalanced(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.equal(
    texts.some((text) => text.includes('話しました。さらに行政')),
    false,
    'Japanese repaired visible rows should split at a reliable raw-cue sentence boundary',
  )
  assert.equal(
    texts.some((text) => /^[。！？、，,]/.test(text)),
    false,
    'right-side Japanese rows should not keep leading punctuation after raw-cue split',
  )

  const first = entries.find((entry) => entry.text === 'ひきこもり支援の現場では家族だけで抱え込ませない地域の相談体制について専門家が長い時間をかけて詳しく話しました。')
  assert.ok(first)
  assert.equal(first.time, '00:00')
  assert.equal(first.start, 0)
  assert.equal(first.end, 4)
  assert.equal(first.cueStartIndex, 0)
  assert.equal(first.cueEndIndex, 1)
  assert.ok(first.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'))

  const second = entries.find((entry) => entry.text === 'さらに行政と学校が連携して支援をしています。家庭だけで抱え込まない仕組みづくりが必要です。')
  assert.ok(second)
  assert.equal(second.time, '00:04')
  assert.equal(second.start, 4)
  assert.equal(second.end, 10)
  assert.equal(second.cueStartIndex, 2)
  assert.equal(second.cueEndIndex, 4)
  assert.ok(second.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'))
}

function createJapaneseInternalSentenceComfortFixture() {
  return [
    {
      start: '9',
      duration: '10',
      time: 9000,
      text: 'アンソロピックの新型AIミュートスは先月7日に発表された新型AIです。システムの弱点を特定する性能が極めて高い一方で',
    },
    {
      start: '19',
      duration: '8',
      time: 19000,
      text: 'サイバー攻撃に悪用されるという指摘もあり一般向けには非公開とされています。',
    },
  ]
}

function assertJapaneseInternalSentenceComfortRebalanced(entries) {
  const texts = entries.map((entry) => entry.text)
  assert.equal(
    texts.some((text) => text.includes('新型AIです。システムの弱点')),
    false,
    'Japanese long visible rows should split at a reliable sentence boundary inside a raw cue',
  )

  const first = entries.find((entry) => entry.text === 'アンソロピックの新型AIミュートスは先月7日に発表された新型AIです。')
  assert.ok(first)
  assert.equal(first.time, '00:09')
  assert.equal(first.start, 9)
  assert.equal(first.cueStartIndex, 0)
  assert.equal(first.cueEndIndex, 0)
  assert.ok(Number(first.end) > 9 && Number(first.end) < 19)
  assert.ok(first.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'))

  const second = entries.find((entry) => entry.text === 'システムの弱点を特定する性能が極めて高い一方でサイバー攻撃に悪用されるという指摘もあり一般向けには非公開とされています。')
  assert.ok(second)
  assert.equal(second.cueStartIndex, 0)
  assert.equal(second.cueEndIndex, 1)
  assert.ok(Number(second.start) > 9 && Number(second.start) < 19)
  assert.equal(second.end, 27)
  assert.ok(second.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'))
}

test('source subtitle content service prefers the phase-1 bucket before the legacy compatibility slot', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const runtime = loadPageRuntime()
  const storage = createStorage({
    __subtitleContent__: {
      videoId: 'other-video',
      timestamp: Date.now(),
      events: [{ tStartMs: 0, dDurationMs: 500, text: 'legacy wrong video' }],
    },
  })

  runtime.bumpEpoch('video-1')
  const ctx = new runtime.RequestContext('video-1', 'A')
  runtime.commitSubtitle(
    ctx,
    [{ tStartMs: 0, dDurationMs: 1200, text: 'Hello from source bucket' }],
    {},
    { storage },
  )

  const diagCalls = []
  const entries = subtitleService.readSubtitleCache('video-1', {
    storage,
    nowMs: Date.now(),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch })
    },
  })

  assert.equal(entries.length, 1)
  assert.equal(entries[0].text, 'Hello from source bucket')
  assert.equal(diagCalls.at(-1).patch.gsc, 'hit')
})

test('source subtitle content service exports cache read helpers without retry helpers', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const subtitleIndex = await loadSourceSubtitleModule('index.ts')
  const runtime = loadPageRuntime()
  const storage = createStorage()
  runtime.bumpEpoch('video-1')
  const ctx = new runtime.RequestContext('video-1', 'A')
  runtime.commitSubtitle(
    ctx,
    [
      { tStartMs: 0, dDurationMs: 1200, text: 'Hello' },
      { tStartMs: 1200, dDurationMs: 900, text: 'world' },
    ],
    {},
    { storage },
  )
  const diagCalls = []
  const entries = subtitleService.readSubtitleCache('video-1', {
    storage,
    nowMs: 2_000,
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch })
    },
  })

  assert.equal(entries.length, 2)
  assert.equal(typeof subtitleService.retrySubtitleBody, 'undefined')
  assert.equal(typeof subtitleService.shouldRetrySubtitleBody, 'undefined')
  assert.equal(typeof subtitleIndex.readSubtitleCache, 'function')
  assert.equal(typeof subtitleIndex.readDisplaySubtitleCache, 'function')
  assert.equal(typeof subtitleIndex.buildDisplayTranscriptEntries, 'function')
  assert.equal(diagCalls.at(-1).patch.gsc, 'hit')
})

test('source subtitle content service prefers rawEvents for display reads while preserving compressed summary reads', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const runtime = loadPageRuntime()
  const storage = createStorage()
  runtime.bumpEpoch('video-display-source')
  const ctx = new runtime.RequestContext('video-display-source', 'A')
  const compressedEvents = [
    { tStartMs: 0, dDurationMs: 60_000, text: 'compressed source body' },
  ]
  const rawEvents = [
    { tStartMs: 0, dDurationMs: 1000, text: 'source raw 0' },
    { tStartMs: 4000, dDurationMs: 1000, text: 'source raw 4' },
    { tStartMs: 8000, dDurationMs: 1000, text: 'source raw 8' },
  ]

  runtime.commitSubtitle(ctx, compressedEvents, {}, { storage, rawEvents })

  const summaryEntries = subtitleService.readSubtitleCache('video-display-source', {
    storage,
    nowMs: 2_000,
  })
  const displayEntries = subtitleService.readDisplaySubtitleCache('video-display-source', {
    storage,
    nowMs: 2_000,
  })
  const displayTranscript = subtitleService.buildDisplayTranscriptEntries(displayEntries)

  assert.equal(summaryEntries.length, 1)
  assert.equal(summaryEntries[0].text, 'compressed source body')
  assert.deepEqual(
    displayEntries.map((entry) => entry.start),
    ['0', '4', '8'],
  )
  assert.deepEqual(
    displayTranscript.map((entry) => entry.time),
    ['00:00'],
  )
  assert.equal(displayTranscript[0].text, 'source raw 0 source raw 4 source raw 8')
  assert.ok(displayTranscript[0].boundaryInfo)
})

test('source subtitle content service builds readable sentence segments with raw cue trace metadata', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '1', text: '大家好，我是娜娜', time: 0 },
    { start: '1.2', duration: '1', text: '最近硅谷AI圈有个', time: 1200 },
    { start: '2.4', duration: '1', text: '非常反常的动作。', time: 2400 },
    { start: '4', duration: '1', text: 'Dr.', time: 4000 },
    { start: '4.8', duration: '1', text: 'Smith measured 3.14 on example.com.', time: 4800 },
  ])

  assert.deepEqual(
    entries.map((entry) => entry.text),
    [
      '大家好，我是娜娜 最近硅谷AI圈有个 非常反常的动作。',
      'Dr. Smith measured 3.14 on example.com.',
    ],
  )
  assert.deepEqual(
    entries.map(({ start, end, cueStartIndex, cueEndIndex }) => ({
      start,
      end,
      cueStartIndex,
      cueEndIndex,
    })),
    [
      { start: 0, end: 3.4, cueStartIndex: 0, cueEndIndex: 2 },
      { start: 4, end: 5.8, cueStartIndex: 3, cueEndIndex: 4 },
    ],
  )
})

test('source subtitle content service keeps incomplete English display rows across cue time gaps', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplaySentenceGapFixture(),
    { language: 'en' },
  )

  assertEnglishDisplaySentenceGapFixed(entries)
})

test('source subtitle content service applies English sentence-first continuation rules to visible rows', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplayContinuationFixture(),
    { language: 'en' },
  )

  assertEnglishDisplayContinuationFixed(entries)
})

test('source subtitle content service caps oversized English visible rows for small subtitle panels', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const longText = [
    'This is a deliberately long generated transcript cue without useful punctuation because automatic captions sometimes arrive as a single dense spoken block that keeps growing inside the visible subtitle panel',
    'and the reader should not be forced to scan one huge card with translation underneath on a small laptop screen',
    'so the display builder needs to split at a stable local boundary before the block becomes taller than the useful reading area',
  ].join(' ')
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '18', text: longText, time: 0 },
  ], { language: 'en' })

  assertEnglishDisplayLongRowsCapped(entries)
})

test('source subtitle content service splits short ASR cues at internal English sentence boundaries', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplayShortCueSentenceFixture(),
    { language: 'en' },
  )

  assertEnglishDisplayShortCueSentencesSplit(entries)
})

test('source subtitle content service caps oversized English rows merged from multiple raw cues', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplayMultiCueLongFixture(),
    { language: 'en' },
  )

  assertEnglishDisplayLongRowsCapped(entries)
})

test('source subtitle content service repairs incomplete English visible Sub panel row boundaries', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishVisibleBoundaryRepairFixture(),
    { language: 'en' },
  )

  assertEnglishVisibleBoundaryRepaired(entries)
})

test('source subtitle content service repairs incomplete Japanese visible Sub panel row boundaries', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createJapaneseVisibleBoundaryRepairFixture(),
    { language: 'ja' },
  )

  assertJapaneseVisibleBoundaryRepaired(entries)
})

test('source subtitle content service rebalances Japanese repaired raw-cue rows at reliable sentence boundaries', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createJapaneseRawCueAwareComfortFixture(),
    { language: 'ja' },
  )

  assertJapaneseRawCueAwareComfortRebalanced(entries)
})

test('source subtitle content service rebalances Japanese long rows at internal sentence boundaries inside a raw cue', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createJapaneseInternalSentenceComfortFixture(),
    { language: 'ja' },
  )

  assertJapaneseInternalSentenceComfortRebalanced(entries)
})

test('source subtitle content service ignores the legacy compatibility slot during phase-2 reads', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const diagCalls = []
  const entries = subtitleService.readSubtitleCache('video-1', {
    storage: createStorage({
      __subtitleContent__: {
        videoId: 'video-1',
        timestamp: Date.now(),
        events: [{ tStartMs: 0, dDurationMs: 800, text: 'legacy current video' }],
      },
    }),
    nowMs: Date.now(),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch })
    },
  })

  assert.equal(entries, null)
  assert.equal(diagCalls.at(-1).patch.gsc, 'miss')
})

test('source subtitle content service no longer exposes retry helpers', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  assert.equal(typeof subtitleService.shouldRetrySubtitleBody, 'undefined')
  assert.equal(typeof subtitleService.retrySubtitleBody, 'undefined')
})

test('source subtitle content service probes watch page metadata and builds youtube other', async () => {
  const subtitleService = await loadSourceSubtitleModule()
  const diagCalls = []
  const metadata = await subtitleService.probeWatchPage('abc123', {
    nowSeconds: 1_700_000_000,
    fetchImpl: async () => ({
      text: async () => `
        <html>
          <head>
            <meta itemprop="genre" content="Education" />
            <script>
              var ytInitialPlayerResponse = {"videoDetails":{"lengthSeconds":"245"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"name":{"simpleText":"English"},"baseUrl":"https://www.youtube.com/api/timedtext?v=abc123&lang=en","languageCode":"en"}]}}};
            </script>
            <script type="application/ld+json">{"keywords":"ai,coding","uploadDate":"2026-04-07","description":"ignore"}</script>
          </head>
          <body>
            "ownerChannelName":"Test Channel"
            "shortDescription":"Line one with enough detail to keep.\\nLine two keeps the cleaned description alive."
          </body>
        </html>
      `,
    }),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch })
    },
  })

  const other = subtitleService.buildYoutubeOther(metadata, {
    documentRef: {
      querySelector(selector) {
        if (selector === '.ytp-time-duration') return null
        if (selector === 'video.html5-main-video' || selector === 'video') {
          return { duration: 245 }
        }
        return null
      },
    },
  })

  assert.equal(metadata.subtitleState, 'tracks_ready')
  assert.equal(metadata.transcriptLangOptionsWithLink[0].languageCode, 'en')
  assert.equal(other.duration, '4:05')
  assert.equal(other.keywords, 'ai, coding')
  assert.equal(diagCalls.at(-1).patch.qo0, 'tracks')
})
