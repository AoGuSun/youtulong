const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const inject = fs.readFileSync(path.join(__dirname, '..', 'subtitle', 'inject.js'), 'utf8')

test('inject marks live skip diag and does not bootstrap race on live', () => {
  assert.match(inject, /function markLiveSkipDiag/)
  assert.match(inject, /if \(isLiveStream\(videoId\)\) \{\s*markLiveSkipDiag\(videoId\)/)
  assert.match(inject, /detectPlayerResponseLiveFlag/)
  assert.match(inject, /noSubtitle: true/)
  assert.match(inject, /gscAttemptState: 'not_invoked'/)
})
