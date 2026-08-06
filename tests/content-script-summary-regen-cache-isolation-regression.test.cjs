const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const contentScript = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

const cachePage = fs.readFileSync(
  path.join(__dirname, '..', 'youtulong-cache-page.js'),
  'utf8',
)

function extractQzaSource() {
  const start = contentScript.indexOf('Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{')
  const end = contentScript.indexOf('},ort=(0,bG.memo)(Qza)});', start)
  return start >= 0 && end > start ? contentScript.slice(start, end) : ''
}

test('summary refresh regeneration disables content-side old-cache fast paths', () => {
  const qzaSource = extractQzaSource()

  assert.match(
    qzaSource,
    /glarityQzaIsRegenActive=\(\)=>!!\(window\.__glarityIsRegenActive&&window\.__glarityIsRegenActive\(\)\)/,
    'expected Qza to read the page-level regeneration flag',
  )
  assert.match(
    qzaSource,
    /isRegenerating:glarityQzaIsRegenActive/,
    'expected Qza to pass the regeneration flag into the summary session adapter',
  )
  assert.match(
    qzaSource,
    /glarityQzaSkipCache=!!\(NC1\|\|glarityQzaIsRegenActive\(\)\)/,
    'expected Qza to treat force refresh and regeneration as cache-skip states',
  )
  assert.match(
    qzaSource,
    /cV1\[cK1\]&&!glarityQzaSkipCache/,
    'expected Qza local summary cache fast path to be disabled while regenerating',
  )
  assert.match(
    qzaSource,
    /Z==="done"&&!\(b!=null&&b\.text\)&&!glarityQzaIsRegenActive\(\).*trySharedCacheFallback\(\)/s,
    'expected Qza shared-cache fallback to be disabled while regenerating',
  )
})

test('regen marker preserves previous visible text across repeated refresh marks', () => {
  assert.match(
    cachePage,
    /const alreadyActive = isRegenActive\(\)/,
    'expected markRegenActive to detect an existing regeneration session',
  )
  assert.match(
    cachePage,
    /if \(!alreadyActive \|\| !window\.__glarity_regen_prev_text\) \{/,
    'expected repeated markRegenActive calls to preserve the old-summary baseline when present',
  )
  assert.match(
    cachePage,
    /if \(!alreadyActive\) \{\s*window\.__glarity_regen_stream_started = false;\s*\}/,
    'expected repeated markRegenActive calls not to reset stream-start state after regeneration has begun',
  )
})
