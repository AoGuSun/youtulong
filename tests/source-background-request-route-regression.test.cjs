const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const runtimeModuleUrl = pathToFileURL(
  path.join(__dirname, '..', 'src', 'background', 'runtime.js'),
).href

async function loadRuntime() {
  return import(runtimeModuleUrl)
}

test('source background request-route helpers preserve named summary payloads and cache eligibility semantics', async () => {
  const runtime = await loadRuntime()

  assert.equal(typeof runtime.createNamedSummaryPortBridge, 'function')
  assert.equal(typeof runtime.resolveSummaryCacheEligibility, 'function')
  assert.equal(typeof runtime.resolveSummaryCacheType, 'function')
  assert.equal(typeof runtime.resolveFinalSummaryText, 'function')

  assert.equal(
    runtime.resolveSummaryCacheEligibility({ requestName: 'mainSummary' }),
    true,
  )
  assert.equal(
    runtime.resolveSummaryCacheEligibility({ requestName: 'summary_custom2' }),
    true,
  )
  assert.equal(
    runtime.resolveSummaryCacheEligibility({ requestName: 'qaSummary' }),
    true,
  )
  assert.equal(
    runtime.resolveSummaryCacheEligibility({ requestName: 'faqList' }),
    true,
  )
  assert.equal(
    runtime.resolveSummaryCacheEligibility({ requestName: 'aiAsk' }),
    false,
  )
  assert.equal(
    runtime.resolveSummaryCacheType({ requestData: { summaryType: 'faq_summary' } }),
    'faq_summary',
  )
  assert.equal(
    runtime.resolveSummaryCacheType({ requestData: {} }),
    'youtube_summary',
  )

  const posted = []
  const bridge = runtime.createNamedSummaryPortBridge({
    port: {
      postMessage(payload) {
        posted.push(payload)
      },
    },
    name: 'summary_custom2',
  })

  bridge.postCacheHit('cached summary')
  bridge.postAnswer({ text: 'live text', conversationId: 'conv-1' })
  bridge.postError('boom')
  bridge.postFinalText('final text')
  bridge.postDone()

  assert.deepEqual(posted, [
    { text: 'cached summary', messageId: 'cache', conversationId: 'cache', name: 'summary_custom2' },
    { text: 'live text', conversationId: 'conv-1', name: 'summary_custom2' },
    { error: 'boom', name: 'summary_custom2' },
    { text: 'final text', messageId: 'final', conversationId: 'final', name: 'summary_custom2' },
    { event: 'DONE', name: 'summary_custom2' },
  ])

  assert.equal(
    runtime.resolveFinalSummaryText({ result: 'final summary' }),
    'final summary',
  )
  assert.equal(
    runtime.resolveFinalSummaryText({ data: { choices: [{ message: { content: 'final from choices' } }] } }),
    'final from choices',
  )
})
