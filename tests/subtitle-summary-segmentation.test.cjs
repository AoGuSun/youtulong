const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeService = require('../subtitle/subtitle-content-service.js')

async function loadSourceContentService() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, '..', 'src', 'subtitle', 'content-service.ts'),
  ).href
  return import(moduleUrl)
}

async function loadSourceRuntime() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, '..', 'src', 'subtitle', 'runtime.js'),
  ).href
  return import(moduleUrl)
}

function makeEntry(start, text, duration = 4) {
  return {
    start: String(start),
    duration: String(duration),
    text,
    time: Number(start) * 1000,
  }
}

function compact(text) {
  return String(text || '').replace(/\s+/g, ' ').trim()
}

function compactWithoutSpaces(text) {
  return String(text || '').replace(/\s+/g, '')
}

function assertNoTextLoss(chunks, entries) {
  assert.equal(
    compactWithoutSpaces(chunks.map((chunk) => chunk.text).join(' ')),
    compactWithoutSpaces(entries.map((entry) => entry.text).join(' ')),
    'summary chunking must not drop or reorder subtitle text',
  )
}

function parseTimestampSeconds(value) {
  const parts = String(value || '').split(':').map((part) => Number(part))
  if (parts.length === 3) return (parts[0] * 3600) + (parts[1] * 60) + parts[2]
  return (parts[0] * 60) + parts[1]
}

function parseSampleMarkdownTranscript(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => {
      const match = line.match(/^\((\d{2}:\d{2}(?::\d{2})?)\)\s+(.*)$/)
      if (!match) return null
      const start = parseTimestampSeconds(match[1])
      return makeEntry(start, match[2])
    })
    .filter(Boolean)
}

function countSuspiciousEnglishBreaks(texts) {
  const unsafeEndPattern = /\b(?:and|but|or|because|so|while|although|that|which|who|where|when|if|whether|of|in|on|at|by|for|from|to|with|into|through|between|during|after|before|the|a|an|this|these|those|our|their|your|his|her|its)\s*$/i
  let count = 0
  for (let index = 0; index < texts.length - 1; index += 1) {
    const text = compact(texts[index])
    if (!text) continue
    if (!/[.!?]["')\]]*$/.test(text) || unsafeEndPattern.test(text) || /[,;:]\s*$/.test(text)) {
      count += 1
    }
  }
  return count
}

function firstEnglishWord(text) {
  const match = compact(text).match(/^["'“”‘’(\[>{\s-]*([A-Za-z][A-Za-z'.-]*)/)
  return match ? match[1].toLowerCase().replace(/['’]s$/, '') : ''
}

function lastEnglishWord(text) {
  const match = compact(text).match(/([A-Za-z][A-Za-z'.-]*)["'“”‘’)\]}\s]*$/)
  return match ? match[1].toLowerCase().replace(/['’]s$/, '') : ''
}

function countStrongEnglishBreaks(texts) {
  const unsafeEndWords = new Set('and but or because so though although if when while where which who whom whose that what why how than then as after before until since unless whether nor for from to of in on at by with into through over under between among across around about against during without within beyond near via per plus minus the a an this these those our their his her its my your we you they he she it i is are was were be been being have has had do does did can could should would may might must will shall not no'.split(' '))
  const continuationStarts = new Set('and but or because so though although if when while where which who whom whose that what why how than then as after before until since unless whether nor for from to of in on at by with into through over under between among across around about against during without within beyond near via the a an this these those our their his her its my your is are was were be been being have has had do does did can could should would may might must will shall not no'.split(' '))
  let count = 0
  for (let index = 0; index < texts.length - 1; index += 1) {
    const text = compact(texts[index])
    const next = compact(texts[index + 1])
    if (!text || /[.!?]["')\]]*$/.test(text)) continue
    const unsafeEnd = /[,;:]\s*$/.test(text) || unsafeEndWords.has(lastEnglishWord(text))
    const startsLower = /^[^A-Za-z]*[a-z]/.test(next)
    const continuationStart = continuationStarts.has(firstEnglishWord(next))
    if (unsafeEnd || startsLower || continuationStart) count += 1
  }
  return count
}

const protectedEnglishPhrasePairs = new Set([
  'most countries',
  'fossil fuel',
  'difficult terrains',
  'weather events',
  'online selling',
  'working towards',
  'feels like',
  'big questions',
  'theyre feeling',
  'really natural',
  'camp life',
  'new directions',
  'bigger picture',
  'folding laundry',
  'really painful',
  'social credit',
  'financial credit',
  'industrial chemicals',
  'baby formula',
  'credit score',
  'supply chain',
  'government document',
])

function countProtectedEnglishPhraseBreaks(texts) {
  let count = 0
  for (let index = 0; index < texts.length - 1; index += 1) {
    const pair = `${lastEnglishWord(texts[index])} ${firstEnglishWord(texts[index + 1])}`.replace(/['’]/g, '')
    if (protectedEnglishPhrasePairs.has(pair)) count += 1
  }
  return count
}

function summarizeChunkQuality(items) {
  const texts = items.map((item) => compact(item.text))
  const lengths = texts.map((text) => text.length)
  return {
    count: items.length,
    over280: lengths.filter((length) => length > 280).length,
    over320: lengths.filter((length) => length > 320).length,
    max: lengths.length ? Math.max(...lengths) : 0,
    average: lengths.length ? Math.round(lengths.reduce((sum, length) => sum + length, 0) / lengths.length) : 0,
    suspiciousBreaks: countSuspiciousEnglishBreaks(texts),
    strongBreaks: countStrongEnglishBreaks(texts),
    protectedPhraseBreaks: countProtectedEnglishPhraseBreaks(texts),
  }
}

const serviceLoaders = [
  ['runtime package', async () => runtimeService],
  ['source content service', loadSourceContentService],
  ['source runtime bridge', loadSourceRuntime],
]

test('English sample documents improve quality statistics without losing text', async (context) => {
  const sampleDir = path.join(__dirname, '..', '..', '字幕切分', 'English', '实测文档')
  if (!fs.existsSync(sampleDir)) {
    context.skip('local English sample documents are not present')
    return
  }

  const sampleNames = [
    'A01字幕纠正-舒服-英.md',
    'B01字幕纠正-勉强-英.md',
    'C01字幕纠正-问题-英语.md',
  ]
  const reports = {}

  for (const sampleName of sampleNames) {
    const entries = parseSampleMarkdownTranscript(fs.readFileSync(path.join(sampleDir, sampleName), 'utf8'))
    assert.ok(entries.length > 0, `${sampleName} should contain timestamped transcript entries`)

    const chunks = await runtimeService.chunkTranscriptEntries(entries)
    assertNoTextLoss(chunks, entries)

    reports[sampleName] = {
      raw: summarizeChunkQuality(entries),
      chunked: summarizeChunkQuality(chunks),
    }
  }

  const c01 = reports['C01字幕纠正-问题-英语.md']
  assert.ok(c01.chunked.over280 < c01.raw.over280, 'C01 should reduce over-280 character chunks')
  assert.ok(c01.chunked.suspiciousBreaks < c01.raw.suspiciousBreaks, 'C01 should reduce suspicious broken sentence boundaries')
  assert.ok(c01.chunked.strongBreaks <= 150, 'C01 should reduce strong broken sentence boundaries with local scoring')
  assert.equal(c01.chunked.protectedPhraseBreaks, 0, 'C01 should not split protected English phrase pairs')
  assert.ok(c01.chunked.count <= Math.ceil(c01.raw.count * 1.5), 'C01 should not become heavily over-fragmented')

  const a01 = reports['A01字幕纠正-舒服-英.md']
  assert.ok(a01.chunked.count <= a01.raw.count, 'A01 comfortable sample should not become more fragmented')
})

for (const [name, loadService] of serviceLoaders) {
  test(`${name} chunks dense English summary input by sentence and soft length`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'The Pentagon just inked a deal with several big tech companies to use their AI tools.'),
      makeEntry(5, 'Seven in all, including Microsoft to open AI, Google, and SpaceX, but not looped into that deal.'),
      makeEntry(10, "Anthropic, it's been blacklisted by the Trump administration over the company's demand for the Pentagon to include certain safety guard rails when using AI in warfare."),
      makeEntry(15, "Let's get more now from CNN AI."),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)
    const texts = chunks.map((chunk) => compact(chunk.text))

    assert.deepEqual(
      texts,
      [
        'The Pentagon just inked a deal with several big tech companies to use their AI tools. Seven in all, including Microsoft to open AI, Google, and SpaceX, but not looped into that deal.',
        "Anthropic, it's been blacklisted by the Trump administration over the company's demand for the Pentagon to include certain safety guard rails when using AI in warfare. Let's get more now from CNN AI.",
      ],
    )
    assert.ok(texts.every((text) => text.length <= 220), 'English summary chunks should stay in the comfortable range when sentence boundaries are available')
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} restores incomplete English sentences across long cue pauses`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(12, 'The UAE has long'),
      makeEntry(34, "disagreed with Saudi Arabia over oil production quotas and says it's leaving the group to focus on national interest."),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      [
        "The UAE has long disagreed with Saudi Arabia over oil production quotas and says it's leaving the group to focus on national interest.",
      ],
    )
    assert.deepEqual(chunks.map((chunk) => chunk.start), [12])
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} keeps connective and preposition fragments attached to the completed sentence`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'Countries can build energy supply at home because most countries'),
      makeEntry(18, 'have plenty of sun and wind.'),
      makeEntry(42, 'The package was written in'),
      makeEntry(55, 'Chinese for local supermarkets.'),
      makeEntry(78, 'People should not feel like they are just part of a'),
      makeEntry(92, 'political tribe.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      [
        'Countries can build energy supply at home because most countries have plenty of sun and wind.',
        'The package was written in Chinese for local supermarkets.',
        'People should not feel like they are just part of a political tribe.',
      ],
    )
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} keeps English proper-name fragments together across cue boundaries`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'The meeting in Santa'),
      makeEntry(12, 'Marta is taking place today.'),
      makeEntry(30, 'The United'),
      makeEntry(43, 'States responded later.'),
      makeEntry(65, 'There is no contest Isaac'),
      makeEntry(80, 'Newton comes close.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      [
        'The meeting in Santa Marta is taking place today.',
        'The United States responded later.',
        'There is no contest Isaac Newton comes close.',
      ],
    )
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} keeps slow English speech as separate short summary chunks`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'They had this disagreement with the Pentagon.'),
      makeEntry(9, 'The Pentagon then labeled them a supply chain risk.'),
      makeEntry(19, 'They are fighting that out in court right now.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      entries.map((entry) => entry.text),
    )
    assert.deepEqual(
      chunks.map((chunk) => chunk.start),
      [0, 9, 19],
    )
  })

  test(`${name} keeps reliable complete English sentences standalone before the next sentence`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'The system was a mess and ripe for exploitation by frauds, scammers, and other untrustworthy types.'),
      makeEntry(4, 'Its primary purpose was to help people track industrial chemicals in baby formula.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      entries.map((entry) => entry.text),
    )
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} merges short complete English sentences forward when timing is continuous`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'Most of that comes down to paperwork.'),
      makeEntry(3, 'Western governments use records to keep basic public systems accountable.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      [
        'Most of that comes down to paperwork. Western governments use records to keep basic public systems accountable.',
      ],
    )
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} keeps lowercase English continuation fragments attached backward`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'Western media spread the story across the political spectrum.'),
      makeEntry(3, 'just the latest in this everexpanding surveillance state.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      [
        'Western media spread the story across the political spectrum. just the latest in this everexpanding surveillance state.',
      ],
    )
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} protects English initials and abbreviations inside summary chunks`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, 'The U.S. defense team met Dr. Smith in Washington.'),
      makeEntry(7, 'Then the briefing moved to the next issue.'),
      makeEntry(18, 'GPT-4.5 scored higher than the previous model.'),
      makeEntry(25, 'The model is available at chat.deepseek.com for direct testing.'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.deepEqual(
      chunks.map((chunk) => compact(chunk.text)),
      [
        'The U.S. defense team met Dr. Smith in Washington.',
        'Then the briefing moved to the next issue.',
        'GPT-4.5 scored higher than the previous model.',
        'The model is available at chat.deepseek.com for direct testing.',
      ],
    )
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} rebalances discourse markers after quoted sentence endings`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(
        0,
        `Mm. Um, on Monday, you tweeted climate change headlines from around the world writing, "We might be in the middle of wars, but the climate crisis takes no break." I mean, you've got the US state of Georgia declaring a state of emergency after wildfires burned over 39,000 acres and destroyed more than 120 homes in the Great Plains, and tense drought is threatening winter wheat harvest.`,
      ),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)
    const texts = chunks.map((chunk) => compact(chunk.text))

    assert.equal(
      texts[0],
      'Mm. Um, on Monday, you tweeted climate change headlines from around the world writing, "We might be in the middle of wars, but the climate crisis takes no break."',
    )
    assert.ok(texts[1].startsWith("I mean, you've got the US state of Georgia"), 'discourse marker should move to the following chunk')
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} avoids splitting known prefix plus proper-name phrases during hard cuts`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(
        0,
        "This was both because a number of OPEC members, including the UAE, and Kazakhstan, were cheating the cartel, in other words, pumping out a lot more than their allotted quotota, and because a rise in non OPEC production, including from Canada, Brazil, and Guyana, undermined OPEC's ability to control the market.",
      ),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)
    const texts = chunks.map((chunk) => compact(chunk.text))

    assert.ok(texts.some((text) => text.includes('non OPEC production')), 'non OPEC production should stay in one chunk')
    assert.ok(!texts.some((text) => /\bnon$/i.test(text)), 'hard cuts should not leave non as a dangling prefix')
    assert.ok(texts.every((text) => text.length <= 280), 'hard limit should still be preserved')
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} avoids splitting protected English phrase pairs during hard cuts`, async () => {
    const service = await loadService()
    const repeatedPrefix = Array(31).fill('policy').join(' ')
    const entries = [
      makeEntry(
        0,
        `${repeatedPrefix} fossil fuel producers today but the transition remains complicated because countries need jobs revenue infrastructure and public support while the market keeps changing quickly across regions and industries`,
      ),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)
    const texts = chunks.map((chunk) => compact(chunk.text))

    assert.ok(texts.some((text) => text.includes('fossil fuel')), 'fossil fuel should stay in one chunk')
    assert.equal(countProtectedEnglishPhraseBreaks(texts), 0, 'protected phrase pairs should not be split across summary chunks')
    assert.ok(texts.every((text) => text.length <= 280), 'hard limit should still be preserved')
    assertNoTextLoss(chunks, entries)
  })

  test(`${name} leaves non-English summary chunking on the legacy path`, async () => {
    const service = await loadService()
    const entries = [
      makeEntry(0, '大家好，今天我们继续看能源问题。'),
      makeEntry(10, '这部分先讲背景，然后再看影响。'),
      makeEntry(20, '最后讨论可能的风险。'),
    ]

    const chunks = await service.chunkTranscriptEntries(entries)

    assert.equal(chunks.length, 1)
    assert.equal(
      compact(chunks[0].text),
      '大家好，今天我们继续看能源问题。 这部分先讲背景，然后再看影响。 最后讨论可能的风险。',
    )
  })
}
