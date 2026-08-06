const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache-options-ui.js'),
  'utf8',
)

test('summary cache model priority defaults are derived from real API provider config instead of stale hardcoded providers', () => {
  assert.match(
    source,
    /function getCachePriorityProviderOptions\(cfg\)/,
    'expected cache settings to resolve priority providers from current provider config',
  )
  assert.doesNotMatch(
    source,
    /const defaultProviders = \['deepseek', 'moonshot', 'qwen', 'zhipu', 'minimax', 'doubao', 'glarity'\]/,
    'expected stale hardcoded cache priority providers to be removed',
  )
})

test('summary cache model priority filters stale saved providers before rendering and saving', () => {
  assert.match(
    source,
    /filterCachePriorityProviders\(cfg\.modelPriority/,
    'expected saved cache modelPriority values to be filtered before rendering',
  )
  assert.match(
    source,
    /saveImmediateCacheSetting\(cache, \{ modelPriority: filterCachePriorityProviders\(providers, cfg\) \}, msgEl\)/,
    'expected cache priority order changes to persist only filtered provider priority values immediately',
  )
  for (const provider of ['zhipu', 'doubao', 'glarity', 'chatgpt', 'azure', 'claudeWeb', 'claudeweb']) {
    assert.match(
      source,
      new RegExp(`CACHE_PRIORITY_HIDDEN_PROVIDERS[\\s\\S]*'${provider}'`),
      `expected ${provider} to remain hidden from cache model priority UI`,
    )
  }
})

test('summary cache model priority is capped to the six visible API providers', () => {
  assert.match(
    source,
    /CACHE_PRIORITY_ALLOWED_PROVIDERS\s*=\s*\['openai', 'deepseek', 'moonshot', 'qwen', 'google', 'minimax'\]/,
    'expected cache priority UI to use the same six provider keys as API settings',
  )
  assert.match(
    source,
    /const allowed = new Set\(CACHE_PRIORITY_ALLOWED_PROVIDERS\)/,
    'expected cache priority filtering to cap provider keys to the visible API provider set',
  )
})

test('summary cache model priority displays brand labels while saving internal provider keys', () => {
  assert.match(
    source,
    /CACHE_PRIORITY_PROVIDER_LABELS[\s\S]*moonshot:\s*'Kimi'/,
    'expected moonshot internal key to display as Kimi',
  )
  assert.match(
    source,
    /CACHE_PRIORITY_PROVIDER_LABELS[\s\S]*google:\s*'Gemini'/,
    'expected google internal key to display as Gemini',
  )
  assert.match(
    source,
    /function getCachePriorityProviderLabel\(provider\)/,
    'expected priority list rendering to resolve display labels separately from saved keys',
  )
  assert.match(
    source,
    /getCachePriorityProviderLabel\(name\)/,
    'expected priority list item text to use display labels',
  )
  assert.match(
    source,
    /function getPriorityOrder\(ul\) \{ return ul\._data \|\| \[\]; \}/,
    'expected cache priority saves to keep internal provider keys',
  )
})

test('summary cache settings saves toggle and priority changes immediately', () => {
  assert.match(
    source,
    /function saveImmediateCacheSetting\(cache, patch, msgEl\)/,
    'expected cache settings to have a shared immediate save helper',
  )
  assert.match(
    source,
    /enabledToggle\.addEventListener\('change', \(\) => \{[\s\S]*saveImmediateCacheSetting\(cache, \{ enabled: enabledToggle\.checked \}, msgEl\)/,
    'expected enabling or disabling cache to save immediately',
  )
  assert.match(
    source,
    /buildPriorityList\(initProviders, \(providers\) => \{[\s\S]*saveImmediateCacheSetting\(cache, \{ modelPriority: filterCachePriorityProviders\(providers, cfg\) \}, msgEl\)/,
    'expected priority ordering changes to save immediately',
  )
  assert.doesNotMatch(
    source,
    /saveConfig\(\{[\s\S]*modelPriority:[\s\S]*enabled:/,
    'expected the bottom save button to stop saving enabled and modelPriority',
  )
})

test('summary cache clear section only keeps YouTube and all-cache actions', () => {
  assert.match(
    source,
    /const defs = \[\s*\{ key: 'youtube',\s+label: 'YouTube' \},\s*\{ key: 'all',\s+label: '\\u5168\\u90E8\\u6E05\\u7A7A' \},\s*\]/,
    'expected clear cache actions to keep only YouTube and all-cache buttons',
  )
  assert.doesNotMatch(
    source,
    /\{ key: 'bilibili', label: 'B\\u7AD9' \}/,
    'expected Bilibili clear button to be removed from cache options UI',
  )
  assert.doesNotMatch(
    source,
    /\{ key: 'twitter',\s+label: 'Twitter' \}/,
    'expected Twitter clear button to be removed from cache options UI',
  )
})

test('summary cache model priority unwraps chrome storage provider config instead of listing storage field names', () => {
  assert.match(
    source,
    /function normalizeCachePriorityProviderState\(value\)/,
    'expected cache priority UI to normalize chrome.storage provider config payloads',
  )
  assert.match(
    source,
    /if \(configs && configs\.configs && typeof configs\.configs === 'object'\) return configs/,
    'expected nested configs payloads to be unwrapped before reading provider names',
  )
  for (const fieldName of ['configs', 'provider', 'provider2', 'provider2Model', 'provider3', 'provider3Model']) {
    assert.match(
      source,
      new RegExp(`CACHE_PRIORITY_HIDDEN_PROVIDERS[\\s\\S]*'${fieldName}'`),
      `expected storage field name ${fieldName} to be hidden from cache model priority UI`,
    )
  }
})
