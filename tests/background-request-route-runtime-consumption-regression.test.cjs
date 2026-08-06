const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'background.js'),
  'utf8',
)

const vbStart = source.indexOf('function VB(l){')
const vbEnd = source.indexOf('function wJ(l){', vbStart)
const vbSource = vbStart >= 0 && vbEnd > vbStart ? source.slice(vbStart, vbEnd) : ''

test('background request-route first cut prefers source runtime helpers before inline fallback remains as L1', () => {
  assert.match(
    vbSource,
    /_gcRouteRuntime=\(yield _glarityLoadBackgroundRuntime\(\)\)\|\|\{\}/,
    'expected requestGpt route helper cut to lazy-load the source runtime once the main route starts',
  )
  assert.match(
    vbSource,
    /typeof _gcRouteRuntime\.createNamedSummaryPortBridge=="function"\?_gcRouteRuntime\.createNamedSummaryPortBridge\(\{port:I,name:F\.name\}\):/,
    'expected requestGpt route helper cut to prefer the source named port bridge before using the inline fallback bridge',
  )
  assert.match(
    vbSource,
    /typeof _gcRouteRuntime\.resolveSummaryCacheEligibility=="function"\?_gcRouteRuntime\.resolveSummaryCacheEligibility\(\{requestName:_gcRequestName\}\):/,
    'expected requestGpt cache gate to prefer the source cache-eligibility helper before the inline fallback remains as L1',
  )
  assert.match(
    vbSource,
    /typeof _gcRouteRuntime\.resolveFinalSummaryText=="function"\?_gcRouteRuntime\.resolveFinalSummaryText\(_gcRunResult\):_gcResolveFinalText\(_gcRunResult\)/,
    'expected requestGpt final-text recovery to prefer the source runtime helper before the inline fallback remains as L1',
  )
  assert.match(
    vbSource,
    /_gcRequestBridge\.postCacheHit\(_gcHit\.summary\)/,
    'expected requestGpt cache-hit branch to route named cache payloads through the summary port bridge',
  )
  assert.match(
    vbSource,
    /_gcRequestBridge\.postAnswer\(v\.data\)/,
    'expected requestGpt live answer branch to route named payloads through the summary port bridge',
  )
  assert.match(
    vbSource,
    /_gcRequestBridge\.postDone\(\)/,
    'expected requestGpt DONE events to route through the summary port bridge',
  )
  assert.match(
    vbSource,
    /_gcRequestBridge\.postFinalText\(_gcFinalText\)/,
    'expected requestGpt final-text recovery to route the synthesized final payload through the summary port bridge',
  )
  assert.match(
    vbSource,
    /_gcResolveFinalText=function\(_gcCandidate\)/,
    'expected requestGpt route helper cut to retain the old inline final-text resolver as the L1 fallback path',
  )
  assert.match(
    vbSource,
    /typeof _gcRouteRuntime\.resolveSummaryCacheEligibility=="function"\?_gcRouteRuntime\.resolveSummaryCacheEligibility\(\{requestName:_gcRequestName\}\):/,
    'expected requestGpt route helper cut to prefer the runtime cache-eligibility helper before the inline fallback path',
  )
  assert.match(
    source,
    /function _glarityCreateBackgroundRuntimeFallback\(\)/,
    'expected requestGpt route helper cut to provide a background runtime fallback when source runtime import fails',
  )
  assert.match(
    source,
    /_gcRequestName==="mainSummary"\|\|_gcRequestName==="qaSummary"\|\|_gcRequestName==="faqList"\|\|String\(_gcRequestName\)\.indexOf\("summary_"\)===0/,
    'expected background runtime fallback cache eligibility to include default Q-A request names',
  )
  assert.doesNotMatch(
    source,
    /_gcRequestName==="aiAsk"/,
    'expected background runtime fallback to keep aiAsk out of the persistent-cache fallback path',
  )
})
