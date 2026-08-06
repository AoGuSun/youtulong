const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(
  path.join(__dirname, '..', 'content-script.js'),
  'utf8',
)

function extractQzaSource() {
  const start = source.indexOf('Qza=({summaryContent:e,mode:a,model:r,autoRequest:i,onStatusChange:o,onOutput:d,activeKey:u,nowKey:I,getContentStatusValue:m})=>{')
  const end = source.indexOf('},ort=(0,bG.memo)(Qza)});', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

function extractPzaSource() {
  const start = source.indexOf('Pza=({summaryContent:e,setSummaryContent:a,getContentStatusValue:r,setQueryStatus:i,setSummaryResult:o,limitRequest:d,handleRefresh:hR,loading:lD,queryStatus:qS,summaryResult:sR})=>{')
  const end = source.indexOf('},lO0=Pza});', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

function extractYoutubeSummaryShellSource() {
  const start = source.indexOf('function qza(){')
  const end = source.indexOf('}var o3,oO0,vQ,hrt,mc,sO0,dO0=A(()=>{"use strict";', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

function extractAeaSource() {
  const start = source.indexOf('function AEa(e){')
  const end = source.indexOf('var TT0,qR,LEa,QEa,UT0,_T0=A(()=>{"use strict";', start)
  return start >= 0 && end > start ? source.slice(start, end) : ''
}

test('provider summary request trigger does not hard-block fresh requests when fpId and userBehaviorId are both absent', () => {
  const qzaSource = extractQzaSource()

  assert.doesNotMatch(
    qzaSource,
    /let t1=E\|\|M6\("userBehaviorId"\);if\(J\(!1\),!t1\)return;/,
    'expected Qza to stop returning before request dispatch when fpId and userBehaviorId are both absent',
  )
  assert.match(
    qzaSource,
    /let t1=E\|\|M6\("userBehaviorId"\);try\{J\(!1\);let glarityQzaSkipCache=!!\(NC1\|\|glarityQzaIsRegenActive\(\)\),cK1=glarityQzaBuildCacheKey\(\),cV1=\(yield crt\.default\.storage\.local\.get\(cK1\)\)\|\|\{\};/,
    'expected Qza to keep computing the legacy token hint and continue into buildCacheKey and cache lookup',
  )
})

test('provider summary request trigger still syncs autoRequest prop into the local request gate', () => {
  const qzaSource = extractQzaSource()

  assert.match(
    qzaSource,
    /\(0,bG\.useEffect\)\(\(\)=>\{i&&J\(!0\)\},\[i\]\)/,
    'expected Qza to preserve the autoRequest -> local gate sync effect',
  )
})

test('youtube provider summary auto request honors manual trigger mode', () => {
  const pzaSource = extractPzaSource()

  assert.match(
    pzaSource,
    /autoRequest:I\.triggerMode==="always"&&!!\(\(q=\(T=e==null\?void 0:e\.data\)==null\?void 0:T\.content\)!=null&&q\.length\)/,
    'expected YouTube provider summary autoRequest to require triggerMode==="always" as well as source content',
  )
})

test('youtube summary shell uses freshly loaded triggerMode when enabling initial auto request', () => {
  const youtubeShellSource = extractYoutubeSummaryShellSource()

  assert.doesNotMatch(
    youtubeShellSource,
    /b\.triggerMode==="always"&&!et&&Y1\(!0\)/,
    'expected initial YouTube auto request gate not to read the pre-load default triggerMode from store state',
  )
  assert.match(
    youtubeShellSource,
    /A1\.triggerMode==="always"&&!et&&Y1\(!0\)/,
    'expected initial YouTube auto request gate to use the freshly loaded triggerMode',
  )
})

test('main summary request trigger does not hard-block fresh requests when fpId and userBehaviorId are both absent', () => {
  const aeaSource = extractAeaSource()

  assert.doesNotMatch(
    aeaSource,
    /if\(!\(k\|\|M6\("userBehaviorId"\)\)\)return;/,
    'expected AEa to stop returning before request dispatch when fpId and userBehaviorId are both absent',
  )
  assert.match(
    aeaSource,
    /let s1=uKt\(r==null\?void 0:r\.name\);/,
    'expected AEa to continue into the fresh main-summary request path',
  )
})

test('main summary auto request no longer requires getContentStatusValue to equal success before dispatch', () => {
  const aeaSource = extractAeaSource()

  assert.doesNotMatch(
    aeaSource,
    /y&&\(o\(!0\),b==="success"&&\(p1=r==null\?void 0:r\.data\)!=null&&p1\.content&&\(W\(!1\),t1\(\)\)\)/,
    'expected AEa to stop hard-gating summary dispatch on getContentStatusValue==="success"',
  )
  assert.match(
    aeaSource,
    /y&&\(o\(!0\),\(p1=r==null\?void 0:r\.data\)!=null&&p1\.content&&\(W\(!1\),t1\(\)\)\)/,
    'expected AEa to dispatch once summaryContent data is present during auto-trigger',
  )
})
