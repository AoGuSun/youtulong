const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

function extractRequestAssemblySource() {
  const marker = '__glarityCreateSummaryRequestAssembly='
  const start = source.indexOf(marker)

  return start >= 0 ? source.slice(start, start + 4200) : ''
}

const qzaStart = source.indexOf(
  'Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{',
)
const qzaEnd = source.indexOf('},ort=(0,bG.memo)(Qza)});', qzaStart)
const qzaSource = qzaStart >= 0 && qzaEnd > qzaStart ? source.slice(qzaStart, qzaEnd) : ''
const requestAssemblySource = extractRequestAssemblySource()

test('content-script second-cut request assembly defines a unified Qza request-assembly helper boundary', () => {
  assert.match(
    source,
    /__glarityCreateSummaryRequestAssembly=/,
    'expected content-script to define a dedicated request-assembly helper boundary for the second cut',
  )
  assert.match(
    requestAssemblySource,
    /__glarityCreateSummaryRequestAssembly=e=>\{void _glarityLoadSourceContentScriptRuntime\(\);/,
    'expected request-assembly helper creation to lazy-load the source runtime while preserving synchronous fallback behavior',
  )
  assert.match(
    requestAssemblySource,
    /resolvePromptContext:\(\)=>\{let [a-zA-Z0-9_$]+=_glarityGetSourceContentScriptRuntimeSync\(\);return [a-zA-Z0-9_$]+&&typeof [a-zA-Z0-9_$]+\.resolveSummaryPromptContext=="function"\?[a-zA-Z0-9_$]+\.resolveSummaryPromptContext\(\{userConfig:[a-zA-Z0-9_$]+,siteKind:[a-zA-Z0-9_$]+\}\):/,
    'expected the helper boundary to prefer source runtime prompt-context resolution before falling back to the inline path',
  )
  assert.match(
    requestAssemblySource,
    /resolvePromptHash:\(\)=>\{let [a-zA-Z0-9_$]+=_glarityGetSourceContentScriptRuntimeSync\(\);if\([a-zA-Z0-9_$]+&&typeof [a-zA-Z0-9_$]+\.resolveSummaryPromptHash=="function"\)return [a-zA-Z0-9_$]+\.resolveSummaryPromptHash\(\{cache:[a-zA-Z0-9_$]+,promptContext:[a-zA-Z0-9_$]+\.resolvePromptContext\(\)\}\);/,
    'expected the helper boundary to prefer source runtime prompt-hash resolution before falling back to the inline path',
  )
  assert.match(
    requestAssemblySource,
    /buildCacheKey:\(\{runtimeBridge:[a-zA-Z0-9_$]+\}=\{\}\)=>\{let [a-zA-Z0-9_$]+=_glarityGetSourceContentScriptRuntimeSync\(\);if\([a-zA-Z0-9_$]+&&typeof [a-zA-Z0-9_$]+\.buildSummaryCacheKey=="function"\)return [a-zA-Z0-9_$]+\.buildSummaryCacheKey\(\{runtimeBridge:[a-zA-Z0-9_$]+,promptSignature:[a-zA-Z0-9_$]+\.resolvePromptSignature\(\),mode:[a-zA-Z0-9_$]+,model:[a-zA-Z0-9_$]+,pathname:[a-zA-Z0-9_$]+\}\);/,
    'expected the helper boundary to prefer source runtime cache-key assembly before falling back to the inline path',
  )
  assert.match(
    qzaSource,
    /glarityQzaRequestAssembly=__glarityCreateSummaryRequestAssembly\(\{userConfig:O,siteKind:R,mode:a,model:r,pathname:window\.location\.pathname,cache:window\.GlarityCache\}\)/,
    'expected Qza to build one request-assembly helper bundle instead of repeating the wrappers inline',
  )
  assert.match(
    qzaSource,
    /glarityQzaResolvePromptContext=glarityQzaRequestAssembly\.resolvePromptContext/,
    'expected Qza to consume prompt-context resolution through the unified helper bundle',
  )
  assert.match(
    qzaSource,
    /glarityQzaResolvePromptSignature=glarityQzaRequestAssembly\.resolvePromptSignature/,
    'expected Qza to consume prompt-signature resolution through the unified helper bundle',
  )
  assert.match(
    qzaSource,
    /glarityQzaResolvePromptHash=glarityQzaRequestAssembly\.resolvePromptHash/,
    'expected Qza to consume prompt-hash resolution through the unified helper bundle',
  )
  assert.match(
    qzaSource,
    /glarityQzaBuildCacheKey=\(\)=>glarityQzaRequestAssembly\.buildCacheKey\(\{runtimeBridge:glarityQzaPageBridge\}\)/,
    'expected Qza to consume cache-key assembly through the unified helper bundle',
  )
})
