const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const cacheModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'cache', 'index.ts'),
).href

async function loadSourceCachePage() {
  return import(cacheModuleUrl)
}

function createCard({ minimized = false } = {}) {
  const stretchBox = { style: { height: '320px' } }
  const innerCard = {
    style: { height: '320px' },
    offsetHeight: 320,
    getBoundingClientRect: () => ({ top: 10 }),
  }
  const container = {
    style: { height: '240px', maxHeight: '240px', overflowY: 'auto' },
    getBoundingClientRect: () => ({ top: 70 }),
  }

  return {
    style: { height: '320px', maxHeight: '320px' },
    classList: { contains: (value) => minimized && value === 'glarity--minimized' },
    querySelector(selector) {
      if (selector === '#GlarityStretchableBox') return stretchBox
      if (selector === '.glarity---card') return innerCard
      if (selector === '.glarity--container') return container
      if (selector === '.glarity--header') return { offsetHeight: 55 }
      return null
    },
    __parts: { stretchBox, innerCard, container },
  }
}

test('source cache page clears panel height state while the summary host is minimized', async () => {
  const { clearPanelHeight, applyPanelHeight } = await loadSourceCachePage()
  const card = createCard({ minimized: true })
  const player = { offsetHeight: 400 }

  clearPanelHeight(card)
  assert.equal(card.style.height, '')
  assert.equal(card.style.maxHeight, '')
  assert.equal(card.__parts.stretchBox.style.height, '')
  assert.equal(card.__parts.innerCard.style.height, '')
  assert.equal(card.__parts.container.style.height, '')
  assert.equal(card.__parts.container.style.maxHeight, '')
  assert.equal(card.__parts.container.style.overflowY, '')

  card.style.height = '320px'
  card.style.maxHeight = '320px'
  card.__parts.stretchBox.style.height = '320px'
  card.__parts.innerCard.style.height = '320px'
  card.__parts.container.style.height = '240px'
  card.__parts.container.style.maxHeight = '240px'
  card.__parts.container.style.overflowY = 'auto'

  applyPanelHeight(player, card, {
    getComputedStyleImpl: () => ({ paddingBottom: '12px' }),
  })

  assert.equal(card.style.height, '')
  assert.equal(card.__parts.container.style.overflowY, '')
})

test('source cache page reapplies player-aligned height when the summary host is expanded', async () => {
  const { applyPanelHeight } = await loadSourceCachePage()
  const card = createCard({ minimized: false })
  const player = { offsetHeight: 420 }

  applyPanelHeight(player, card, {
    getComputedStyleImpl: () => ({ paddingBottom: '12px' }),
  })

  assert.equal(card.style.height, '420px')
  assert.equal(card.style.maxHeight, '420px')
  assert.equal(card.__parts.stretchBox.style.height, '420px')
  assert.equal(card.__parts.innerCard.style.height, '420px')
  assert.equal(card.__parts.container.style.height, '248px')
  assert.equal(card.__parts.container.style.maxHeight, '248px')
  assert.equal(card.__parts.container.style.overflowY, 'auto')
})

test('source cache page load-cache stays in the current youtube prompt namespace', async () => {
  const {
    resolveYouTubePromptContext,
    getPromptProfile,
    getPromptText,
    resolvePromptAwareCacheEntry,
  } = await loadSourceCachePage()

  const storage = {
    youtubePromptActiveSlot: 'custom2',
    youtubePromptProfiles: {
      custom2: { prompt: 'current prompt' },
    },
  }
  const calls = []
  const cache = {
    hashPrompt: (...args) => {
      calls.push(['hashPrompt', ...args])
      return 'prompt-hash-2'
    },
    getCacheByPriority: async (...args) => {
      calls.push(['getCacheByPriority', ...args])
      return { summary: 'cached' }
    },
  }

  assert.equal(getPromptProfile(storage), 'custom2')
  assert.equal(getPromptText(storage, 'custom2'), 'current prompt')
  assert.deepEqual(resolveYouTubePromptContext(storage), {
    promptProfile: 'custom2',
    promptText: 'current prompt',
    promptHashSource: 'current prompt',
    source: 'youtube-profile',
  })

  const entry = await resolvePromptAwareCacheEntry({
    url: 'https://www.youtube.com/watch?v=abc123',
    storage,
    cache,
  })

  assert.equal(entry.summary, 'cached')
  assert.deepEqual(calls, [
    ['hashPrompt', '', 'current prompt'],
    ['getCacheByPriority', 'https://www.youtube.com/watch?v=abc123', 'prompt-hash-2', 'youtube_summary'],
  ])
})

test('source cache page prompt context falls back to userConfig youtube profiles before global prompt', async () => {
  const { resolveYouTubePromptContext } = await loadSourceCachePage()

  const storage = {
    userConfig: {
      youtubePromptActiveSlot: 'custom3',
      youtubePromptProfiles: {
        custom3: { prompt: 'userConfig profile prompt' },
      },
      prompt: 'legacy global prompt',
    },
  }

  assert.deepEqual(resolveYouTubePromptContext(storage), {
    promptProfile: 'custom3',
    promptText: 'userConfig profile prompt',
    promptHashSource: 'userConfig profile prompt',
    source: 'youtube-profile',
  })
})

test('source cache page prompt context only falls back to global prompt as compatibility layer', async () => {
  const { resolveYouTubePromptContext } = await loadSourceCachePage()

  const storage = {
    youtubePromptActiveSlot: 'custom2',
    youtubePromptProfiles: {
      custom2: { prompt: '' },
    },
    prompt: 'legacy global prompt',
  }

  assert.deepEqual(resolveYouTubePromptContext(storage), {
    promptProfile: 'custom2',
    promptText: 'legacy global prompt',
    promptHashSource: 'legacy global prompt',
    source: 'global-fallback',
  })
})

test('source cache page never persists YouTube DOM summaries back into cache', async () => {
  const { shouldPersistDomSummary } = await loadSourceCachePage()

  assert.equal(
    shouldPersistDomSummary({
      url: 'https://www.youtube.com/watch?v=abc123',
      cache: { extractYouTubeId: () => 'abc123' },
    }),
    false,
  )
  assert.equal(
    shouldPersistDomSummary({
      url: 'https://example.com/article',
      cache: { extractYouTubeId: () => '' },
    }),
    true,
  )
})


test('source cache page applies limited height when the summary host is height-limited', async () => {
  const { applyPanelHeight } = await loadSourceCachePage()
  const card = createCard({ minimized: false })
  card.classList.contains = (value) => value === 'glarity--height-limited'
  const player = { offsetHeight: 420 }

  applyPanelHeight(player, card, {
    getComputedStyleImpl: () => ({ paddingBottom: '12px' }),
    limitedHeightPx: 320,
  })

  assert.equal(card.style.height, '320px')
  assert.equal(card.style.maxHeight, '320px')
  assert.equal(card.__parts.stretchBox.style.height, '320px')
  assert.equal(card.__parts.innerCard.style.height, '320px')
})
