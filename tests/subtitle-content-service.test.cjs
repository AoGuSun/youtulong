const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const subtitleService = require('../subtitle/subtitle-content-service.js');
const runtimePath = path.join(__dirname, '..', 'subtitle', 'subtitle-runtime.js');

function createStorage(initialEntries = {}) {
  const data = new Map(
    Object.entries(initialEntries).map(([key, value]) => [
      key,
      typeof value === 'string' ? value : JSON.stringify(value),
    ]),
  );
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function loadPageRuntime() {
  delete globalThis.GlaritySubtitlePageRuntime;
  delete require.cache[runtimePath];
  return require(runtimePath);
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
  ];
}

function assertEnglishDisplaySentenceGapFixed(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.equal(texts.some((text) => /\bwe were being$/i.test(text)), false);
  assert.equal(texts.some((text) => /\bthe official$/i.test(text)), false);
  assert.ok(
    texts.some((text) => text.includes('Back in 2018, we were being told that they were on the verge')),
    'display rows should keep the Back in 2018 sentence together',
  );
  assert.ok(
    texts.some((text) => text.includes('By 2020, the official outline boasts it will allow')),
    'display rows should keep the By 2020 sentence together',
  );

  const backIn2018 = entries.find((entry) => entry.text.includes('Back in 2018, we were being told'));
  assert.ok(backIn2018, 'expected the Back in 2018 sentence row');
  assert.equal(backIn2018.time, '00:17');
  assert.equal(backIn2018.start, 17);
  assert.equal(backIn2018.cueStartIndex, 1);
  assert.equal(backIn2018.cueEndIndex, 2);
  assert.ok(backIn2018.boundaryInfo, 'display row should keep boundaryInfo for follow/translation runtime');

  const by2020 = entries.find((entry) => entry.text.includes('By 2020, the official outline boasts'));
  assert.ok(by2020, 'expected the By 2020 sentence row');
  assert.equal(by2020.time, '00:39');
  assert.equal(by2020.start, 39);
  assert.equal(by2020.cueStartIndex, 2);
  assert.equal(by2020.cueEndIndex, 3);
  assert.ok(by2020.boundaryInfo, 'display row should keep boundaryInfo for follow/translation runtime');
}

function createEnglishDisplayContinuationFixture() {
  return [
    {
      start: '0',
      duration: '2',
      time: 0,
      text: 'Western media spread the story across the political spectrum.',
    },
    {
      start: '2',
      duration: '2',
      time: 2000,
      text: 'just the latest in this everexpanding surveillance state.',
    },
    {
      start: '10',
      duration: '2',
      time: 10000,
      text: 'This policy was written.',
    },
    {
      start: '12',
      duration: '2',
      time: 12000,
      text: 'in Chinese for local officials.',
    },
    {
      start: '26',
      duration: '2',
      time: 26000,
      text: 'This place is beautiful.',
    },
    {
      start: '38',
      duration: '2',
      time: 38000,
      text: 'we finally made it to the top.',
    },
  ];
}

function assertEnglishDisplayContinuationFixed(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.ok(
    texts.some((text) => text === 'Western media spread the story across the political spectrum. just the latest in this everexpanding surveillance state.'),
    'short lowercase continuation should attach to the previous visible row',
  );
  assert.ok(
    texts.some((text) => text === 'This policy was written. in Chinese for local officials.'),
    'short unsafe preposition start should attach to the previous visible row',
  );
  assert.ok(
    texts.includes('This place is beautiful.'),
    'long-gap complete sentence should remain standalone',
  );
  assert.ok(
    texts.includes('we finally made it to the top.'),
    'long-gap lowercase sentence should not be forced into the previous row',
  );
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
  ];
}

function createEnglishDisplayMultiCueLongFixture() {
  return [
    { start: '0', duration: '4', time: 0, text: 'Automatic captions sometimes arrive as many short fragments without enough punctuation' },
    { start: '4', duration: '4', time: 4000, text: 'and the readable display builder can merge those fragments into one very tall subtitle card' },
    { start: '8', duration: '4', time: 8000, text: 'that becomes difficult to scan when translation is shown underneath on a small laptop screen' },
    { start: '12', duration: '4', time: 12000, text: 'so the final display row still needs a local length cap even when it came from several raw cues' },
    { start: '16', duration: '4', time: 16000, text: 'because the user sees the merged row as one block rather than separate source caption fragments' },
  ];
}

function assertEnglishDisplayShortCueSentencesSplit(entries) {
  const texts = entries.map((entry) => entry.text);
  assert.ok(texts.includes('Now big brother meets big data.'));
  assert.ok(texts.some((text) => text.startsWith('For the last decade or so, Western media has been talking')));
  assert.ok(texts.some((text) => text.startsWith('What you do, say, and even think is being monitored')));
  assert.ok(texts.some((text) => text.startsWith('Back in 2018, we were being told')));
  assert.equal(
    texts.some((text) => text.includes('Now big brother meets big data') && text.includes('Back in 2018')),
    false,
  );
  assert.equal(entries.every((entry) => entry.text.length <= 320), true);
}

function assertEnglishDisplayLongRowsCapped(entries) {
  assert.ok(entries.length > 1, 'long visible English rows should be split for the subtitle panel');
  assert.equal(
    entries.every((entry) => entry.text.length <= 320),
    true,
    `expected every visible row to be <= 320 chars, got ${entries.map((entry) => entry.text.length).join(', ')}`,
  );
  assert.equal(entries[0].time, '00:00');
  assert.ok(entries.every((entry) => entry.boundaryInfo), 'split rows should keep boundary metadata');
  assert.equal(
    entries.some((entry) => /^to\b/i.test(entry.text)),
    false,
    'length split should avoid opening a visible row with a dangling preposition',
  );
}

test('readSubtitleCache prefers the phase-1 bucket before the legacy compatibility slot', () => {
  const runtime = loadPageRuntime();
  const storage = createStorage({
    __subtitleContent__: {
      videoId: 'other-video',
      timestamp: Date.now(),
      events: [{ tStartMs: 0, dDurationMs: 500, text: 'legacy wrong video' }],
    },
  });

  runtime.bumpEpoch('video-1');
  const ctx = new runtime.RequestContext('video-1', 'A');
  runtime.commitSubtitle(
    ctx,
    [{ tStartMs: 0, dDurationMs: 1200, text: 'Hello from bucket' }],
    {},
    { storage },
  );

  const diagCalls = [];
  const entries = subtitleService.readSubtitleCache('video-1', {
    storage,
    nowMs: Date.now(),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    },
  });

  assert.equal(entries.length, 1);
  assert.equal(entries[0].text, 'Hello from bucket');
  assert.equal(diagCalls.at(-1).patch.gsc, 'hit');
});

test('readSubtitleCache returns normalized transcript entries from the phase-2 bucket for the current video', () => {
  const runtime = loadPageRuntime();
  const storage = createStorage();
  runtime.bumpEpoch('video-1');
  const ctx = new runtime.RequestContext('video-1', 'A');
  runtime.commitSubtitle(
    ctx,
    [
      { tStartMs: 0, dDurationMs: 1200, text: 'Hello' },
      { tStartMs: 1200, dDurationMs: 900, text: 'world' },
    ],
    {},
    { storage },
  );

  const diagCalls = [];
  const entries = subtitleService.readSubtitleCache('video-1', {
    storage,
    nowMs: 2_000,
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    }
  });

  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], {
    start: '0',
    duration: '1.2',
    text: 'Hello',
    time: 0
  });
  assert.equal(diagCalls.at(-1).patch.gsc, 'hit');
  assert.equal(diagCalls.at(-1).patch.gscAttemptState, 'success');
});

test('readDisplaySubtitleCache prefers rawEvents while readSubtitleCache keeps compressed events', () => {
  const runtime = loadPageRuntime();
  const storage = createStorage();
  runtime.bumpEpoch('video-display');
  const ctx = new runtime.RequestContext('video-display', 'A');
  const compressedEvents = [
    { tStartMs: 0, dDurationMs: 60_000, text: 'compressed summary body' },
  ];
  const rawEvents = [
    { tStartMs: 0, dDurationMs: 1000, text: 'raw zero' },
    { tStartMs: 4000, dDurationMs: 1000, text: 'raw four' },
    { tStartMs: 8000, dDurationMs: 1000, text: 'raw eight' },
  ];

  runtime.commitSubtitle(ctx, compressedEvents, {}, { storage, rawEvents });

  const summaryEntries = subtitleService.readSubtitleCache('video-display', {
    storage,
    nowMs: 2_000,
  });
  const displayEntries = subtitleService.readDisplaySubtitleCache('video-display', {
    storage,
    nowMs: 2_000,
  });

  assert.equal(summaryEntries.length, 1);
  assert.equal(summaryEntries[0].text, 'compressed summary body');
  assert.equal(displayEntries.length, 3);
  assert.deepEqual(
    displayEntries.map((entry) => entry.start),
    ['0', '4', '8'],
  );
})

test('readDisplaySubtitleCache falls back to events for old buckets without rawEvents', () => {
  const runtime = loadPageRuntime();
  const storage = createStorage();
  runtime.bumpEpoch('video-old-cache');
  const ctx = new runtime.RequestContext('video-old-cache', 'A');
  runtime.commitSubtitle(
    ctx,
    [
      { tStartMs: 0, dDurationMs: 20_000, text: 'old event 0' },
      { tStartMs: 20_000, dDurationMs: 20_000, text: 'old event 20' },
    ],
    {},
    { storage },
  );

  const displayEntries = subtitleService.readDisplaySubtitleCache('video-old-cache', {
    storage,
    nowMs: 2_000,
  });

  assert.equal(displayEntries.length, 2);
  assert.deepEqual(
    displayEntries.map((entry) => entry.start),
    ['0', '20'],
  );
});

test('buildDisplayTranscriptEntries preserves raw cue starts while capping oversized single-cue rows', () => {
  const longText = 'word '.repeat(80).trim();
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '4', text: longText, time: 0 },
    { start: '4', duration: '4', text: 'next line', time: 4000 },
    { start: '8', duration: '4', text: 'third line', time: 8000 },
  ]);

  assert.equal(entries[0].time, '00:00');
  assert.deepEqual(
    entries.map((entry) => entry.start),
    [0, 0, 4],
  );
  assert.equal(
    entries.every((entry) => entry.text.length <= 320),
    true,
  );
});

test('buildDisplayTranscriptEntries does not split dense raw cues into duplicate visible timestamps', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '0.4', text: 'alpha '.repeat(40), time: 0 },
    { start: '0.4', duration: '0.4', text: 'beta '.repeat(40), time: 400 },
    { start: '0.8', duration: '0.4', text: 'gamma '.repeat(40), time: 800 },
    { start: '2', duration: '1', text: 'next visible timestamp', time: 2000 },
  ]);

  assert.equal(
    entries.filter((entry) => entry.time === '00:00').length,
    1,
  );
  assert.deepEqual(
    entries.map((entry) => entry.time),
    ['00:00', '00:02'],
  );
});

test('buildDisplayTranscriptEntries merges short Chinese cues into readable sentence segments with cue trace', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '1', text: '大家好，我是娜娜', time: 0 },
    { start: '1.2', duration: '1', text: '最近硅谷AI圈有个', time: 1200 },
    { start: '2.4', duration: '1', text: '非常反常的动作。', time: 2400 },
    { start: '4', duration: '1', text: '全球顶流的AI公司Anthropic', time: 4000 },
    { start: '5.2', duration: '1', text: '突然上线了一个全新的招聘计划。', time: 5200 },
  ]);

  assert.deepEqual(
    entries.map((entry) => entry.text),
    [
      '大家好，我是娜娜 最近硅谷AI圈有个 非常反常的动作。',
      '全球顶流的AI公司Anthropic 突然上线了一个全新的招聘计划。',
    ],
  );
  assert.deepEqual(
    entries.map(({ time, start, end, cueStartIndex, cueEndIndex }) => ({
      time,
      start,
      end,
      cueStartIndex,
      cueEndIndex,
    })),
    [
      { time: '00:00', start: 0, end: 3.4, cueStartIndex: 0, cueEndIndex: 2 },
      { time: '00:04', start: 4, end: 6.2, cueStartIndex: 3, cueEndIndex: 4 },
    ],
  );
});

test('buildDisplayTranscriptEntries respects English sentence boundaries without splitting abbreviations decimals or urls', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '0.8', text: 'Dr.', time: 0 },
    { start: '0.8', duration: '0.8', text: 'Smith measured 3.14 on', time: 800 },
    { start: '1.6', duration: '0.8', text: 'example.com.', time: 1600 },
    { start: '2.4', duration: '0.8', text: 'Then the model stopped.', time: 2400 },
  ]);

  assert.deepEqual(
    entries.map((entry) => entry.text),
    [
      'Dr. Smith measured 3.14 on example.com.',
      'Then the model stopped.',
    ],
  );
  assert.deepEqual(
    entries.map(({ start, end, cueStartIndex, cueEndIndex }) => ({
      start,
      end,
      cueStartIndex,
      cueEndIndex,
    })),
    [
      { start: 0, end: 2.4, cueStartIndex: 0, cueEndIndex: 2 },
      { start: 2.4, end: 3.2, cueStartIndex: 3, cueEndIndex: 3 },
    ],
  );
});

test('buildDisplayTranscriptEntries keeps incomplete English display rows across cue time gaps', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplaySentenceGapFixture(),
    { language: 'en' },
  );

  assertEnglishDisplaySentenceGapFixed(entries);
});

test('buildDisplayTranscriptEntries applies English sentence-first continuation rules to visible rows', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplayContinuationFixture(),
    { language: 'en' },
  );

  assertEnglishDisplayContinuationFixed(entries);
});

test('buildDisplayTranscriptEntries caps oversized English visible rows for small subtitle panels', () => {
  const longText = [
    'This is a deliberately long generated transcript cue without useful punctuation because automatic captions sometimes arrive as a single dense spoken block that keeps growing inside the visible subtitle panel',
    'and the reader should not be forced to scan one huge card with translation underneath on a small laptop screen',
    'so the display builder needs to split at a stable local boundary before the block becomes taller than the useful reading area',
  ].join(' ');
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '18', text: longText, time: 0 },
  ], { language: 'en' });

  assertEnglishDisplayLongRowsCapped(entries);
});

test('buildDisplayTranscriptEntries splits short ASR cues at internal English sentence boundaries', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplayShortCueSentenceFixture(),
    { language: 'en' },
  );

  assertEnglishDisplayShortCueSentencesSplit(entries);
});

test('buildDisplayTranscriptEntries caps oversized English rows merged from multiple raw cues', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries(
    createEnglishDisplayMultiCueLongFixture(),
    { language: 'en' },
  );

  assertEnglishDisplayLongRowsCapped(entries);
});

test('buildDisplayTranscriptEntries splits CJK and Arabic punctuation while preserving original text', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '1', text: '今日はいい天気です。', time: 0 },
    { start: '1', duration: '1', text: '明日も晴れます。', time: 1000 },
    { start: '2', duration: '1', text: 'هل هذا صحيح؟', time: 2000 },
    { start: '3', duration: '1', text: 'نعم هذا صحيح.', time: 3000 },
  ]);

  assert.deepEqual(
    entries.map((entry) => entry.text),
    [
      '今日はいい天気です。',
      '明日も晴れます。',
      'هل هذا صحيح؟',
      'نعم هذا صحيح.',
    ],
  );
  assert.deepEqual(
    entries.map(({ cueStartIndex, cueEndIndex }) => ({ cueStartIndex, cueEndIndex })),
    [
      { cueStartIndex: 0, cueEndIndex: 0 },
      { cueStartIndex: 1, cueEndIndex: 1 },
      { cueStartIndex: 2, cueEndIndex: 2 },
      { cueStartIndex: 3, cueEndIndex: 3 },
    ],
  );
});

test('buildDisplayTranscriptEntries falls back to time and length blocks for unpunctuated Thai cues', () => {
  const entries = subtitleService.buildDisplayTranscriptEntries([
    { start: '0', duration: '2', text: 'นี่คือข้อความภาษาไทยที่ไม่มีช่องว่างชัดเจน', time: 0 },
    { start: '2', duration: '2', text: 'และยังคงต่อเนื่องเพื่อทดสอบการรวมคำบรรยาย', time: 2000 },
    { start: '18', duration: '2', text: 'ช่วงใหม่ควรถูกแยกด้วยเวลาห่าง', time: 18000 },
  ]);

  assert.equal(entries.length, 2);
  assert.equal(
    entries[0].text,
    'นี่คือข้อความภาษาไทยที่ไม่มีช่องว่างชัดเจน และยังคงต่อเนื่องเพื่อทดสอบการรวมคำบรรยาย',
  );
  assert.equal(entries[1].text, 'ช่วงใหม่ควรถูกแยกด้วยเวลาห่าง');
  assert.deepEqual(
    entries.map(({ start, cueStartIndex, cueEndIndex }) => ({ start, cueStartIndex, cueEndIndex })),
    [
      { start: 0, cueStartIndex: 0, cueEndIndex: 1 },
      { start: 18, cueStartIndex: 2, cueEndIndex: 2 },
    ],
  );
});

test('readSubtitleCache ignores the legacy compatibility slot even for the same video', () => {
  const diagCalls = [];
  const entries = subtitleService.readSubtitleCache('video-2', {
    storage: createStorage({
      __subtitleContent__: {
        videoId: 'video-2',
        timestamp: Date.now(),
        events: [{ tStartMs: 0, dDurationMs: 500, text: 'legacy current video' }]
      },
    }),
    nowMs: Date.now(),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    }
  });

  assert.equal(entries, null);
  assert.equal(diagCalls.at(-1).patch.gsc, 'miss');
  assert.equal(diagCalls.at(-1).patch.gscAttemptState, 'failed');
});

test('readSubtitleCache no longer emits wrong-video from the legacy compatibility slot', () => {
  const diagCalls = [];
  const entries = subtitleService.readSubtitleCache('video-2', {
    storage: createStorage({
      __subtitleContent__: {
        videoId: 'video-1',
        timestamp: Date.now(),
        events: [{ tStartMs: 0, dDurationMs: 500, text: 'stale' }]
      },
    }),
    nowMs: Date.now(),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    }
  });

  assert.equal(entries, null);
  assert.equal(diagCalls.at(-1).patch.gsc, 'miss');
  assert.equal(diagCalls.at(-1).patch.gscAttemptState, 'failed');
});

test('subtitle content service no longer exposes retry helpers', () => {
  assert.equal(typeof subtitleService.shouldRetrySubtitleBody, 'undefined');
  assert.equal(typeof subtitleService.retrySubtitleBody, 'undefined');
});

test('probeWatchPage parses caption tracks and metadata from watch html', async () => {
  const diagCalls = [];
  const result = await subtitleService.probeWatchPage('abc123', {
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
      `
    }),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    }
  });

  assert.equal(result.transcriptLangOptionsWithLink.length, 1);
  assert.equal(result.subtitleState, 'tracks_ready');
  assert.equal(result.transcriptLangOptionsWithLink[0].languageCode, 'en');
  assert.equal(result.category, 'Education');
  assert.equal(result.duration, '4:05');
  assert.equal(result.uploadDate, '2026-04-07');
  assert.equal(result.ownerChannelName, 'Test Channel');
  assert.equal(
    result.description,
    'Line one with enough detail to keep.\nLine two keeps the cleaned description alive.'
  );
  assert.equal(diagCalls.at(-1).patch.qo0, 'tracks');
  assert.equal(diagCalls.at(-1).patch.qo0AttemptState, 'success');
  assert.equal(diagCalls.at(-1).patch.subtitleState, 'tracks_ready');
});

test('probeWatchPage marks empty caption tracks as no_subtitle', async () => {
  const diagCalls = [];
  const result = await subtitleService.probeWatchPage('no-tracks-video', {
    nowSeconds: 1_700_000_000,
    fetchImpl: async () => ({
      text: async () => `
        <html>
          <head>
            <script>
              var ytInitialPlayerResponse = {"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[]}}};
            </script>
          </head>
        </html>
      `
    }),
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    }
  });

  assert.equal(result.subtitleState, 'no_subtitle');
  assert.deepEqual(result.transcriptLangOptionsWithLink, []);
  assert.equal(diagCalls.at(-1).patch.qo0, 'empty');
  assert.equal(diagCalls.at(-1).patch.qo0AttemptState, 'failed');
  assert.equal(diagCalls.at(-1).patch.subtitleState, 'no_subtitle');
});

test('probeWatchPage marks transport failures as failed subtitle state', async () => {
  const diagCalls = [];
  const result = await subtitleService.probeWatchPage('fetch-fail-video', {
    fetchImpl: async () => {
      throw new Error('network down');
    },
    patchDiag(videoId, patch) {
      diagCalls.push({ videoId, patch });
    }
  });

  assert.equal(result.subtitleState, 'failed');
  assert.deepEqual(result.transcriptLangOptionsWithLink, []);
  assert.equal(diagCalls.at(-1).patch.qo0, 'fetch-fail');
  assert.equal(diagCalls.at(-1).patch.qo0AttemptState, 'failed');
  assert.equal(diagCalls.at(-1).patch.subtitleState, 'failed');
});

test('buildYoutubeOther falls back to player duration when metadata duration is missing', () => {
  const other = subtitleService.buildYoutubeOther(
    {
      category: 'Education',
      keywords: ['ai', 'coding'],
      duration: '',
      uploadDate: '2026-04-07',
      ownerChannelName: 'Test Channel',
      description: 'A long enough description to keep after cleanup.'
    },
    {
      documentRef: {
        querySelector(selector) {
          if (selector === '.ytp-time-duration') {
            return null;
          }
          if (selector === 'video.html5-main-video' || selector === 'video') {
            return { duration: 245 };
          }
          return null;
        }
      }
    }
  );

  assert.equal(other.category, 'Education');
  assert.equal(other.keywords, 'ai, coding');
  assert.equal(other.duration, '4:05');
  assert.equal(other.uploadDate, '2026-04-07');
  assert.equal(other.ownerChannelName, 'Test Channel');
});
