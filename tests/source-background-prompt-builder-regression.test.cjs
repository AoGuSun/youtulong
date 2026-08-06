const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const promptBuilderModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'background', 'runtime.js'),
).href

async function loadPromptBuilderRuntime() {
  return import(promptBuilderModuleUrl)
}

test('background prompt builder runtime preserves the videoPrompt prompt precedence and output channel', async () => {
  const runtime = await loadPromptBuilderRuntime()
  const payload = runtime.buildVideoPromptPayload({
    requestData: {
      title: 'A Deep Video - YouTube',
      prompt: 'request scoped prompt',
      siteName: 'youtube',
    },
    config: {
      prompt: 'global fallback prompt',
    },
    model: 'gpt-4o-mini',
    transcript: 'Line 1\nLine 2',
    language: 'zh-CN',
    claudePrompt: 'claude fallback prompt',
    defaultPrompt: 'default fallback prompt',
    buildPrompt: ({ title, prompt, transcript, language }) =>
      JSON.stringify({ title, prompt, transcript, language }),
  })

  assert.deepEqual(JSON.parse(payload.promptText), {
    title: 'A Deep Video',
    prompt: 'request scoped prompt',
    transcript: 'Line 1\nLine 2',
    language: 'zh-CN',
  })
  assert.equal(payload.channelName, 'summary_youtube')
})

test('background prompt builder runtime appends metadata into the transcript and falls back from request prompt to config/default prompts', async () => {
  const runtime = await loadPromptBuilderRuntime()
  const payload = runtime.buildVideoPromptPayload({
    requestData: {
      title: 'Video B - YouTube',
      siteName: 'youtube',
    },
    other: {
      duration: '12:34',
      category: 'Science',
      keywords: 'ai, coding',
      uploadDate: '2026-04-17',
      ownerChannelName: 'Glarity Lab',
      description: 'A useful description',
    },
    config: {
      prompt: 'global fallback prompt',
    },
    model: 'claude-3-7-sonnet',
    transcript: 'Transcript body',
    language: 'en-US',
    claudePrompt: 'claude fallback prompt',
    defaultPrompt: 'default fallback prompt',
    buildPrompt: ({ title, prompt, transcript, language }) =>
      ({ title, prompt, transcript, language }),
  })

  assert.deepEqual(payload.promptText, {
    title: 'Video B',
    prompt: 'global fallback prompt',
    transcript: [
      'Duration: 12:34 (m:ss)',
      'Category: Science',
      'Keywords: ai, coding',
      'Upload: 2026-04-17',
      'Channel: Glarity Lab',
      'Description: A useful description',
      'Transcript body',
    ].join('\n'),
    language: 'en-US',
  })

  const defaultOnly = runtime.buildVideoPromptPayload({
    requestData: {
      title: 'Video C - YouTube',
      siteName: 'youtube',
    },
    config: {},
    model: 'gpt-4o-mini',
    transcript: 'Only transcript',
    language: 'en-US',
    claudePrompt: 'claude fallback prompt',
    defaultPrompt: 'default fallback prompt',
    buildPrompt: ({ prompt }) => prompt,
  })

  assert.equal(defaultOnly.promptText, 'default fallback prompt')
  assert.equal(defaultOnly.channelName, 'summary_youtube')
})
