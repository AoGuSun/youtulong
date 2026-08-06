const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const runtimeSubtitleService = require('../subtitle/subtitle-content-service.js');

const fixtureCandidates = [
  path.join(
    __dirname,
    '..',
    '..',
    'design',
    '007字幕可读化引擎v2',
    'fixtures',
    'golden-samples.json',
  ),
  path.join(
    __dirname,
    '..',
    '..',
    'design',
    '归档',
    '007字幕可读化引擎v2',
    'fixtures',
    'golden-samples.json',
  ),
];

const fixturePath = fixtureCandidates.find((candidate) => fs.existsSync(candidate)) || fixtureCandidates[0];

function loadFixture() {
  return JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
}

function getPrimarySamples() {
  return loadFixture().samples.filter((sample) => sample.evaluationScope === 'primary');
}

function toNormalizedEntries(rawEvents) {
  return rawEvents.map((event) => ({
    start: String(event.start),
    duration: String(event.duration),
    text: event.text,
    time: event.start * 1000,
  }));
}

function getExpectedTexts(sample) {
  return sample.expectedSegments.map((segment) => segment.text);
}

function getActualTexts(entries) {
  return entries.map((entry) => entry.text);
}

function compactText(text) {
  return String(text || '').replace(/\s+/g, '');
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
  ];
}

function assertEnglishVisibleBoundaryRepaired(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.ok(
    texts.includes('It will convict you of jaywalking and take money out of your bank account with no intermediating judiciary at all and show a picture of you to the people in the neighborhood so they know that you have jaywalked and reduce your social credit score.'),
    'same-timestamp that-continuation should be merged for the visible Sub panel',
  );
  assert.ok(
    texts.includes("They laid out plans to assess people's financial credit, introduce social credit codes like social security numbers or tax file numbers, and create public databases to look up whether a business you were dealing with was dodgy."),
    'comma-ended row should merge with and-continuation',
  );
  assert.ok(texts.includes('Sounds dramatic, but it is the party line.'));
  assert.ok(texts.includes('Pilot programs for a national social credit system are already underway.'));
  assert.equal(
    texts.some((text) => text.includes('safe two hundred and sixty character repair limit') && text.includes('this continuation would make')),
    false,
    'boundary repair must not merge rows past the safe 260-character ceiling',
  );
  assert.ok(texts.includes('This visible subtitle row describes a manufacturing process with enough details about materials, operators, testing, and production capacity'));
  assert.ok(texts.includes('Another independent sentence starts here and should remain separate even if the previous row has no final punctuation.'));
  assert.equal(
    texts.some((text) => text.includes('production capacity Another independent sentence')),
    false,
    'plain no-terminal rows should not be loosely merged into 220-260 character blocks',
  );
  assert.ok(
    texts.includes('Market analysts keep pointing at the same scattered evidence from factories, suppliers, charging networks, and battery labs, because the data suggests we are seeing a lot of investment in this area before the public conversation fully catches up.'),
    'strong bad-tail rows should still merge with a tight lowercase continuation',
  );
  assert.ok(
    texts.includes('But >> back at home it is now clear.'),
    'single-word bad tail should merge across a speaker marker when the marker text continues the sentence',
  );
  assert.ok(
    texts.includes("But here it does seem like we're seeing a lot of >> very very large cars launching."),
    'strong bad tail should merge across speaker marker before a lowercase continuation',
  );
  assert.ok(
    texts.includes('I hope it does sell well but >> my view is that people are probably looking for those slightly bigger cars.'),
    'but-tail rows should merge with a pronoun continuation after a speaker marker',
  );
  assert.ok(
    texts.includes('Matt McRae, former executive at DroneShield, says, quote, "Data centers are secondary targets right after obvious military sites."'),
    'quote-intro comma tail should merge with the quoted continuation',
  );
  assert.ok(
    texts.includes("Rick Falfiner's article, the original text is now gone."),
    'proper-name fragments should merge with possessive name continuations',
  );
  assert.ok(
    texts.includes('Now, that is exactly the same kind of system that Western countries call a credit score or a credit report. you know this one'),
    'closed colloquial endings like this one should not be classified as strong bad tails',
  );
  assert.ok(
    texts.includes('that begins a different explanation and should not be merged just because the previous row ends with this one'),
    'false bad-tail rows should leave the following explanation separate',
  );
  assert.equal(
    texts.some((text) => text.includes('you know this one that begins a different explanation')),
    false,
    'false bad-tail rows should not merge just because the next row starts with that',
  );
  assert.ok(
    texts.includes('This is a long ASR line without punctuation but it reads as a complete thought for the viewer even though the source transcript gives us no final punctuation'),
    'plain no-terminal long rows should stay separate before an uppercase independent start',
  );
  assert.ok(
    texts.includes('The next section starts a different topic and must remain separate.'),
    'uppercase independent starts should remain separate after plain no-terminal rows',
  );
  assert.equal(
    entries.every((entry) => entry.text.length <= 320),
    true,
    'visible Sub panel rows should stay under the display hard cap',
  );

  const repairedThat = entries.find((entry) => entry.text.includes('so they know that you have jaywalked'));
  assert.ok(repairedThat);
  assert.equal(repairedThat.time, '01:34');
  assert.equal(repairedThat.start, 94);
  assert.equal(repairedThat.end, 100);
  assert.equal(repairedThat.cueStartIndex, 0);
  assert.equal(repairedThat.cueEndIndex, 1);
  assert.ok(repairedThat.boundaryInfo?.reasons?.includes('readability.visible_boundary_repair'));

  const repairedComma = entries.find((entry) => entry.text.includes('tax file numbers, and create public databases'));
  assert.ok(repairedComma);
  assert.equal(repairedComma.time, '17:39');
  assert.equal(repairedComma.start, 1059);
  assert.equal(repairedComma.end, 1063);
  assert.equal(repairedComma.cueStartIndex, 2);
  assert.equal(repairedComma.cueEndIndex, 3);
  assert.ok(repairedComma.boundaryInfo?.reasons?.includes('readability.visible_boundary_repair'));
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
  ];
}

function assertJapaneseVisibleBoundaryRepaired(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.ok(
    texts.includes('自分がなんかゴミだなとかクズだなみたいな過激な考えが当時本当にあって9年にわる引きこもり生活の苦しい'),
    'Japanese adjectival and te-form continuations should merge into one visible row',
  );
  assert.ok(
    texts.includes('現実親たちも対応に苦悩をしています困ってるのがねあの私以外の人と交われない引きこもりは最新の水計でおよそ146万人さらに増加するという味方'),
    'Japanese polite suffixes, negative continuations, and orphan numbers should merge forward',
  );
  assert.equal(texts.includes('146'), false, 'orphan numeric Japanese subtitle blocks should not remain alone');
  assert.equal(texts.some((text) => /^[。！？、，,]/.test(text)), false, 'visible Japanese rows should not start with punctuation');
  assert.ok(texts.includes('7日に発表した新型AIです。このミュトスについて日本経済新聞に聞きました。'));
  assert.ok(texts.includes('国家が会人を強めていく可能性は十分にあると思います。'));
  assert.ok(texts.includes('で、その時に、え、アメリカ国民としては'));
  assert.equal(
    texts.some((text) => text.includes('思います。で、その時に')),
    false,
    'complete Japanese sentences should not merge with a new discourse segment',
  );
  assert.equal(
    entries.every((entry) => entry.text.length <= 120),
    true,
    `expected every visible Japanese row to stay <= 120 chars, got ${entries.map((entry) => entry.text.length).join(', ')}`,
  );

  const repairedPolite = entries.find((entry) => entry.text.includes('苦悩をしています困ってる'));
  assert.ok(repairedPolite);
  assert.equal(repairedPolite.time, '00:14');
  assert.equal(repairedPolite.start, 14);
  assert.equal(repairedPolite.end, 34);
  assert.equal(repairedPolite.cueStartIndex, 3);
  assert.equal(repairedPolite.cueEndIndex, 8);
  assert.ok(repairedPolite.boundaryInfo?.reasons?.includes('readability.japanese_visible_boundary_repair'));
}

function createJapaneseVisiblePrefixRepairFixture() {
  return [
    {
      start: '64',
      duration: '8',
      time: 64000,
      text: 'アンソロピックのAIの性能を試したところかなり脅威となるレベルが上がっているという発表が',
    },
    {
      start: '72',
      duration: '6',
      time: 72000,
      text: 'ありました。で、合わせて今回ですね、OENAIも最近サイバー能力の高いモデルを出しました。',
    },
    {
      start: '90',
      duration: '4',
      time: 90000,
      text: 'はい。',
    },
    {
      start: '94',
      duration: '4',
      time: 94000,
      text: 'ここからは別の話題として整理します。',
    },
    {
      start: '110',
      duration: '4',
      time: 110000,
      text: '先週の市場では関係者が想定していたよりも長い時間をかけて価格形成の前提を確認していました',
    },
    {
      start: '114',
      duration: '4',
      time: 114000,
      text: '、LMEの価格が急変したことで各社の調達判断にも影響が出ています。',
    },
    {
      start: '140',
      duration: '3',
      time: 140000,
      text: 'アルミは比較的その切り返しやすいと思うんですが',
    },
    {
      start: '158',
      duration: '4',
      time: 158000,
      text: '、思っていたんですけれども実はそうではありませんでした。',
    },
  ];
}

function assertJapaneseVisiblePrefixRepaired(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.ok(
    texts.includes('アンソロピックのAIの性能を試したところかなり脅威となるレベルが上がっているという発表がありました。'),
    'strong Japanese bad tails should pull only the short completion prefix from the next visible row',
  );
  assert.ok(
    texts.includes('で、合わせて今回ですね、OENAIも最近サイバー能力の高いモデルを出しました。'),
    'the remaining right-side Japanese discourse row should stay visible instead of being swallowed',
  );
  assert.equal(
    texts.some((text) => text.includes('ありました。で、合わせて')),
    false,
    'prefix repair should not merge a completed clause with the following discourse sentence',
  );
  assert.ok(
    texts.includes('はい。'),
    'standalone Japanese acknowledgements should remain independent before a new topic',
  );
  assert.ok(
    texts.includes('ここからは別の話題として整理します。'),
    'new Japanese topic starts should remain independent after a short acknowledgement',
  );
  assert.ok(
    texts.includes('先週の市場では関係者が想定していたよりも長い時間をかけて価格形成の前提を確認していました、'),
    'leading Japanese comma punctuation should move back even when whole-row merge would be too long',
  );
  assert.ok(
    texts.includes('LMEの価格が急変したことで各社の調達判断にも影響が出ています。'),
    'the right row should keep its text after leading punctuation is returned',
  );
  assert.ok(
    texts.includes('アルミは比較的その切り返しやすいと思うんですが、'),
    'leading comma punctuation should return across a longer ASR timestamp gap',
  );
  assert.ok(
    texts.includes('思っていたんですけれども実はそうではありませんでした。'),
    'the long-gap right row should continue without the leading comma',
  );
  assert.equal(texts.some((text) => /^[。！？、，,]/.test(text)), false);

  const repaired = entries.find((entry) => entry.text.endsWith('という発表がありました。'));
  assert.ok(repaired);
  assert.equal(repaired.cueStartIndex, 0);
  assert.ok(repaired.boundaryInfo?.reasons?.includes('readability.japanese_visible_boundary_repair'));
}

function createJapaneseRawCueAwareComfortFixture() {
  return [
    { start: '0', duration: '2', time: 0, text: 'ひきこもり支援の現場では家族だけで抱え込ませない地域の相談体制について' },
    { start: '2', duration: '2', time: 2000, text: '専門家が長い時間をかけて詳しく話しました。' },
    { start: '4', duration: '2', time: 4000, text: '。さらに行政と学校が連携して支援を' },
    { start: '6', duration: '2', time: 6000, text: 'してい' },
    { start: '8', duration: '2', time: 8000, text: 'ます。家庭だけで抱え込まない仕組みづくりが必要です。' },
  ];
}

function assertJapaneseRawCueAwareComfortRebalanced(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.equal(
    texts.some((text) => text.includes('話しました。さらに行政')),
    false,
    'Japanese repaired visible rows should split at a reliable raw-cue sentence boundary',
  );
  assert.equal(
    texts.some((text) => /^[。！？、，,]/.test(text)),
    false,
    'right-side Japanese rows should not keep leading punctuation after raw-cue split',
  );

  const first = entries.find((entry) => entry.text === 'ひきこもり支援の現場では家族だけで抱え込ませない地域の相談体制について専門家が長い時間をかけて詳しく話しました。');
  assert.ok(first);
  assert.equal(first.time, '00:00');
  assert.equal(first.start, 0);
  assert.equal(first.end, 4);
  assert.equal(first.cueStartIndex, 0);
  assert.equal(first.cueEndIndex, 1);
  assert.ok(first.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'));

  const second = entries.find((entry) => entry.text === 'さらに行政と学校が連携して支援をしています。家庭だけで抱え込まない仕組みづくりが必要です。');
  assert.ok(second);
  assert.equal(second.time, '00:04');
  assert.equal(second.start, 4);
  assert.equal(second.end, 10);
  assert.equal(second.cueStartIndex, 2);
  assert.equal(second.cueEndIndex, 4);
  assert.ok(second.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'));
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
  ];
}

function assertJapaneseInternalSentenceComfortRebalanced(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.equal(
    texts.some((text) => text.includes('新型AIです。システムの弱点')),
    false,
    'Japanese long visible rows should split at a reliable sentence boundary inside a raw cue',
  );

  const first = entries.find((entry) => entry.text === 'アンソロピックの新型AIミュートスは先月7日に発表された新型AIです。');
  assert.ok(first);
  assert.equal(first.time, '00:09');
  assert.equal(first.start, 9);
  assert.equal(first.cueStartIndex, 0);
  assert.equal(first.cueEndIndex, 0);
  assert.ok(Number(first.end) > 9 && Number(first.end) < 19);
  assert.ok(first.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'));

  const second = entries.find((entry) => entry.text === 'システムの弱点を特定する性能が極めて高い一方でサイバー攻撃に悪用されるという指摘もあり一般向けには非公開とされています。');
  assert.ok(second);
  assert.equal(second.cueStartIndex, 0);
  assert.equal(second.cueEndIndex, 1);
  assert.ok(Number(second.start) > 9 && Number(second.start) < 19);
  assert.equal(second.end, 27);
  assert.ok(second.boundaryInfo?.reasons?.includes('readability.japanese_visible_comfort_rebalance'));
}

function isExactMatch(actual, expected) {
  return actual.length === expected.length && actual.every((text, index) => text === expected[index]);
}

async function loadReadabilityV2Module() {
  const moduleUrl = pathToFileURL(
    path.join(__dirname, '..', 'src', 'subtitle', 'readability', 'index.ts'),
  ).href;
  return import(moduleUrl);
}

test('golden samples fixture covers first-stage languages and keeps expected text traceable', () => {
  const fixture = loadFixture();
  const primarySamples = getPrimarySamples();
  const primarySegmentCount = primarySamples.reduce(
    (sum, sample) => sum + sample.expectedSegments.length,
    0,
  );

  assert.equal(fixture.project, '007字幕可读化引擎v2');
  assert.equal(primarySamples.length, 6);
  assert.equal(primarySegmentCount, fixture.primarySampleSegmentCount);
  assert.ok(primarySegmentCount >= 20);
  assert.ok(primarySegmentCount <= 40);
  assert.deepEqual(
    [...new Set(primarySamples.map((sample) => sample.language))].sort(),
    ['en', 'ja', 'ko', 'zh'],
  );

  for (const sample of primarySamples) {
    assert.ok(sample.id, 'sample id is required');
    assert.ok(sample.source?.title, `${sample.id} needs a title`);
    assert.ok(sample.source?.sourceKind, `${sample.id} needs sourceKind`);
    assert.ok(sample.rawEvents.length > 0, `${sample.id} needs rawEvents`);
    assert.ok(sample.expectedSegments.length > 0, `${sample.id} needs expectedSegments`);

    const rawText = sample.rawEvents.map((event) => event.text).join(' ');
    const expectedText = sample.expectedSegments.map((segment) => segment.text).join(' ');
    assert.equal(
      compactText(expectedText),
      compactText(rawText),
      `${sample.id} expectedSegments must cover rawEvents without dropping subtitle text`,
    );
    for (const segment of sample.expectedSegments) {
      assert.ok(
        rawText.includes(segment.text) || compactText(rawText).includes(compactText(segment.text)),
        `${sample.id} expected segment must be traceable to rawEvents: ${segment.text.slice(0, 40)}`,
      );
      assert.equal(typeof segment.cueStartIndex, 'number');
      assert.equal(typeof segment.cueEndIndex, 'number');
      assert.ok(segment.cueStartIndex <= segment.cueEndIndex);
    }
  }
});

test('runtime display builder matches readability v2 golden samples after integration', () => {
  for (const sample of getPrimarySamples()) {
    const actual = runtimeSubtitleService.buildDisplayTranscriptEntries(
      toNormalizedEntries(sample.rawEvents),
      { language: sample.language },
    );
    const expectedTexts = getExpectedTexts(sample);

    assert.deepEqual(
      getActualTexts(actual),
      expectedTexts,
      `${sample.id} runtime display builder should match v2 golden expectedSegments`,
    );
    assert.equal(actual.length, sample.expectedSegments.length);
    actual.forEach((entry, index) => {
      const expected = sample.expectedSegments[index];
      assert.equal(entry.start, expected.start, `${sample.id} runtime entry ${index} start`);
      assert.equal(entry.cueStartIndex, expected.cueStartIndex, `${sample.id} runtime entry ${index} cueStartIndex`);
      assert.equal(entry.cueEndIndex, expected.cueEndIndex, `${sample.id} runtime entry ${index} cueEndIndex`);
      assert.ok(entry.boundaryInfo, `${sample.id} runtime entry ${index} needs boundaryInfo`);
    });
  }
});

test('readability v2 builds expected display segments with cue trace metadata', async () => {
  const readability = await loadReadabilityV2Module();

  assert.equal(typeof readability.buildReadableTranscriptEntries, 'function');

  for (const sample of getPrimarySamples()) {
    const actual = readability.buildReadableTranscriptEntries(toNormalizedEntries(sample.rawEvents), {
      language: sample.language,
      sampleId: sample.id,
    });
    const expectedTexts = getExpectedTexts(sample);

    assert.deepEqual(
      getActualTexts(actual),
      expectedTexts,
      `${sample.id} should match golden expectedSegments`,
    );

    assert.equal(actual.length, sample.expectedSegments.length);
    actual.forEach((entry, index) => {
      const expected = sample.expectedSegments[index];
      assert.equal(entry.start, expected.start, `${sample.id} entry ${index} start`);
      assert.equal(entry.cueStartIndex, expected.cueStartIndex, `${sample.id} entry ${index} cueStartIndex`);
      assert.equal(entry.cueEndIndex, expected.cueEndIndex, `${sample.id} entry ${index} cueEndIndex`);
      assert.ok(entry.boundaryInfo, `${sample.id} entry ${index} needs boundaryInfo`);
      assert.equal(typeof entry.boundaryInfo.score, 'number');
      assert.ok(Array.isArray(entry.boundaryInfo.reasons));
    });
  }
});

test('English visible Sub panel repairs incomplete display row boundaries without touching independent rows', async () => {
  const readability = await loadReadabilityV2Module();
  const entries = readability.buildReadableTranscriptEntries(
    createEnglishVisibleBoundaryRepairFixture(),
    { language: 'en' },
  );

  assertEnglishVisibleBoundaryRepaired(entries);
});

test('runtime display builder repairs English visible Sub panel boundaries like the TS owner', () => {
  const entries = runtimeSubtitleService.buildDisplayTranscriptEntries(
    createEnglishVisibleBoundaryRepairFixture(),
    { language: 'en' },
  );

  assertEnglishVisibleBoundaryRepaired(entries);
});

test('Japanese visible Sub panel repairs incomplete display row boundaries without touching new discourse rows', async () => {
  const readability = await loadReadabilityV2Module();
  const entries = readability.buildReadableTranscriptEntries(
    createJapaneseVisibleBoundaryRepairFixture(),
    { language: 'ja' },
  );

  assertJapaneseVisibleBoundaryRepaired(entries);
});

test('runtime display builder repairs Japanese visible Sub panel boundaries like the TS owner', () => {
  const entries = runtimeSubtitleService.buildDisplayTranscriptEntries(
    createJapaneseVisibleBoundaryRepairFixture(),
    { language: 'ja' },
  );

  assertJapaneseVisibleBoundaryRepaired(entries);
});

test('Japanese visible Sub panel pulls short completions without swallowing the next discourse row', async () => {
  const readability = await loadReadabilityV2Module();
  const entries = readability.buildReadableTranscriptEntries(
    createJapaneseVisiblePrefixRepairFixture(),
    { language: 'ja' },
  );

  assertJapaneseVisiblePrefixRepaired(entries);
});

test('runtime display builder pulls Japanese short completions like the TS owner', () => {
  const entries = runtimeSubtitleService.buildDisplayTranscriptEntries(
    createJapaneseVisiblePrefixRepairFixture(),
    { language: 'ja' },
  );

  assertJapaneseVisiblePrefixRepaired(entries);
});

test('Japanese visible Sub panel rebalances repaired raw-cue rows at reliable sentence boundaries', async () => {
  const readability = await loadReadabilityV2Module();
  const entries = readability.buildReadableTranscriptEntries(
    createJapaneseRawCueAwareComfortFixture(),
    { language: 'ja' },
  );

  assertJapaneseRawCueAwareComfortRebalanced(entries);
});

test('runtime display builder rebalances Japanese repaired raw-cue rows like the TS owner', () => {
  const entries = runtimeSubtitleService.buildDisplayTranscriptEntries(
    createJapaneseRawCueAwareComfortFixture(),
    { language: 'ja' },
  );

  assertJapaneseRawCueAwareComfortRebalanced(entries);
});

test('Japanese visible Sub panel rebalances long rows at internal sentence boundaries inside a raw cue', async () => {
  const readability = await loadReadabilityV2Module();
  const entries = readability.buildReadableTranscriptEntries(
    createJapaneseInternalSentenceComfortFixture(),
    { language: 'ja' },
  );

  assertJapaneseInternalSentenceComfortRebalanced(entries);
});

test('runtime display builder rebalances Japanese internal sentence rows like the TS owner', () => {
  const entries = runtimeSubtitleService.buildDisplayTranscriptEntries(
    createJapaneseInternalSentenceComfortFixture(),
    { language: 'ja' },
  );

  assertJapaneseInternalSentenceComfortRebalanced(entries);
});
