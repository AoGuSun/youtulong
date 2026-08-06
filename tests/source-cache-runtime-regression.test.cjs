const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'cache', 'runtime.js'),
).href

async function loadRuntimeBridge() {
  return import(runtimeModuleUrl)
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

test('source cache runtime bridge exports prompt-aware cache helpers compatible with the source layer contract', async () => {
  const runtime = await loadRuntimeBridge()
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

  assert.deepEqual(runtime.resolveYouTubePromptContext(storage), {
    promptProfile: 'custom2',
    promptText: 'current prompt',
    promptHashSource: 'current prompt',
    source: 'youtube-profile',
  })
  assert.equal(runtime.getPromptProfile(storage), 'custom2')
  assert.equal(runtime.getPromptText(storage, 'custom2'), 'current prompt')

  const entry = await runtime.resolvePromptAwareCacheEntry({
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

test('source cache runtime bridge exports panel height helpers compatible with the source layer contract', async () => {
  const runtime = await loadRuntimeBridge()
  const card = createCard({ minimized: false })
  const player = { offsetHeight: 420 }

  runtime.applyPanelHeight(player, card, {
    getComputedStyleImpl: () => ({ paddingBottom: '12px' }),
  })

  assert.equal(card.style.height, '420px')
  assert.equal(card.style.maxHeight, '420px')
  assert.equal(card.__parts.stretchBox.style.height, '420px')
  assert.equal(card.__parts.innerCard.style.height, '420px')
  assert.equal(card.__parts.container.style.height, '248px')
  assert.equal(card.__parts.container.style.maxHeight, '248px')
  assert.equal(card.__parts.container.style.overflowY, 'auto')

  runtime.clearPanelHeight(card)
  assert.equal(card.style.height, '')
  assert.equal(card.style.maxHeight, '')
  assert.equal(card.__parts.stretchBox.style.height, '')
  assert.equal(card.__parts.innerCard.style.height, '')
  assert.equal(card.__parts.container.style.height, '')
  assert.equal(card.__parts.container.style.maxHeight, '')
  assert.equal(card.__parts.container.style.overflowY, '')
})
