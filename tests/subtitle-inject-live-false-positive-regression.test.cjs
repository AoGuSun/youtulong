const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const inject = fs.readFileSync(path.join(__dirname, '..', 'subtitle', 'inject.js'), 'utf8')
const liveDetect = fs.readFileSync(path.join(__dirname, '..', 'src', 'cache', 'youtube-live-detect.js'), 'utf8')
const contentService = fs.readFileSync(path.join(__dirname, '..', 'subtitle', 'subtitle-content-service.js'), 'utf8')

test('inject live detection requires visible live chrome, not mere .ytp-live existence', () => {
  assert.match(inject, /function hasVisiblePlayerLiveControl/)
  assert.match(inject, /function isVisibleLiveEl/)
  assert.doesNotMatch(
    inject,
    /if \(document\.querySelector\('#movie_player \.ytp-live'\)\) return true/,
  )
  assert.match(inject, /detectPlayerResponseLiveFlag\(pr, expected\)/)
  assert.match(inject, /if \(expectedVideoId\) \{\s*if \(!vd\.videoId || String\(vd\.videoId\) !== String\(expectedVideoId\)\) return false/)
})

test('live-detect and gSC helpers reject hidden leftover live nodes via visibility', () => {
  assert.match(liveDetect, /isElementVisibleLoose/)
  assert.match(liveDetect, /ytp-time-display\.ytp-live/)
  assert.doesNotMatch(liveDetect, /'#movie_player \.ytp-live'/)
  assert.match(contentService, /function isVisibleLiveEl/)
  assert.doesNotMatch(
    contentService,
    /if \(document\.querySelector\('#movie_player \.ytp-live'\)\) return true/,
  )
})
