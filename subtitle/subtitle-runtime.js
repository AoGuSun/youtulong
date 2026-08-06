;(function (root) {
  'use strict'

  const KEY_PREFIX = '__glaritySubtitleBucket__:'
  const INDEX_KEY = '__glaritySubtitleBucket__:__index__'
  const TTL_MS = 30 * 60 * 1000
  const MAX_BUCKETS = 16

  const session = {
    epoch: 0,
    videoId: null,
  }

  class RaceState {
    constructor() {
      this.won = new Map()
    }

    tryWin(videoId) {
      if (!videoId) return false
      if (this.won.get(videoId)) return false
      this.won.set(videoId, true)
      return true
    }

    reset(videoId) {
      if (!videoId) return
      this.won.delete(videoId)
    }
  }

  const raceState = new RaceState()

  class RequestContext {
    constructor(videoId, sourcePath) {
      this.videoId = videoId || null
      this.sourcePath = sourcePath || ''
      this.epoch = session.epoch
      this.createdAt = Date.now()
      Object.freeze(this)
    }

    isStale() {
      return this.videoId !== session.videoId || this.epoch !== session.epoch
    }
  }

  function bumpEpoch(videoId) {
    session.epoch += 1
    session.videoId = videoId || null
    raceState.reset(session.videoId)
    return {
      epoch: session.epoch,
      videoId: session.videoId,
    }
  }

  function bucketKey(videoId, epoch) {
    return `${KEY_PREFIX}${videoId}:${epoch}`
  }

  function readJson(storage, key, fallback) {
    if (!storage || typeof storage.getItem !== 'function') return fallback
    try {
      const raw = storage.getItem(key)
      return raw ? JSON.parse(raw) : fallback
    } catch (_) {
      return fallback
    }
  }

  function writeJson(storage, key, value) {
    if (!storage || typeof storage.setItem !== 'function') return false
    try {
      storage.setItem(key, JSON.stringify(value))
      return true
    } catch (_) {
      return false
    }
  }

  function removeItem(storage, key) {
    if (!storage || typeof storage.removeItem !== 'function') return
    try {
      storage.removeItem(key)
    } catch (_) {}
  }

  function normalizeIndex(storage, list, nowMs) {
    const now = Number(nowMs || Date.now())
    const sorted = Array.isArray(list)
      ? list.slice().sort((a, b) => Number(b?.timestamp || 0) - Number(a?.timestamp || 0))
      : []
    const seen = new Set()
    const keep = []

    sorted.forEach((item) => {
      if (!item || !item.key || seen.has(item.key)) return
      seen.add(item.key)
      const age = now - Number(item.timestamp || 0)
      if (age > TTL_MS) {
        removeItem(storage, item.key)
        return
      }
      if (keep.length >= MAX_BUCKETS) {
        removeItem(storage, item.key)
        return
      }
      keep.push({
        key: item.key,
        videoId: item.videoId || '',
        epoch: Number(item.epoch || 0),
        timestamp: Number(item.timestamp || 0),
      })
    })

    writeJson(storage, INDEX_KEY, keep)
    return keep
  }

  const bodyBucketStore = {
    put(videoId, epoch, entry, storage) {
      if (!videoId || !epoch || !entry || !storage) return false
      const key = bucketKey(videoId, epoch)
      const timestamp = Number(entry.timestamp || Date.now())
      const payload = {
        videoId,
        epoch,
        sourcePath: entry.sourcePath || '',
        timestamp,
        meta: entry.meta || {},
        events: Array.isArray(entry.events) ? entry.events : [],
        rawEvents: Array.isArray(entry.rawEvents) ? entry.rawEvents : [],
      }

      if (!writeJson(storage, key, payload)) return false

      const index = readJson(storage, INDEX_KEY, [])
      index.push({
        key,
        videoId,
        epoch,
        timestamp,
      })
      normalizeIndex(storage, index, timestamp)
      return true
    },

    getLatest(videoId, options = {}) {
      const storage = options.storage
      if (!videoId || !storage) return { status: 'miss', entry: null }

      const now = Number(options.nowMs || Date.now())
      const rawIndex = readJson(storage, INDEX_KEY, [])
      let sawExpired = false
      rawIndex.forEach((item) => {
        if (!item || item.videoId !== videoId) return
        if (now - Number(item.timestamp || 0) > TTL_MS) {
          sawExpired = true
        }
      })
      const index = normalizeIndex(storage, rawIndex, now)

      for (const item of index) {
        if (!item || item.videoId !== videoId) continue
        const age = now - Number(item.timestamp || 0)
        if (age > TTL_MS) {
          sawExpired = true
          removeItem(storage, item.key)
          continue
        }

        const entry = readJson(storage, item.key, null)
        if (!entry || entry.videoId !== videoId) continue
        if (!Array.isArray(entry.events) || !entry.events.length) continue
        return { status: 'hit', entry }
      }

      return { status: sawExpired ? 'expired' : 'miss', entry: null }
    },
  }

  function commitSubtitle(ctx, events, meta = {}, options = {}) {
    const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    if (!ctx || !events || !events.length) return false
    if (typeof ctx.isStale === 'function' && ctx.isStale()) return false
    if (!raceState.tryWin(ctx.videoId)) return false

    const timestamp = Date.now()
    const ok = bodyBucketStore.put(ctx.videoId, ctx.epoch, {
      events,
      rawEvents: Array.isArray(options.rawEvents) ? options.rawEvents : [],
      sourcePath: ctx.sourcePath,
      timestamp,
      meta,
    }, storage)

    if (!ok) return false

    try {
      storage.setItem('__glarityCaptionAvailable__', '1')
    } catch (_) {}

    return true
  }

  function patchDiag(videoId, patch, callback) {
    if (typeof callback === 'function') {
      callback(videoId, patch)
    }
  }

  function readSubtitle(videoId, options = {}) {
    const entry = readSubtitleEntry(videoId, options)
    return entry ? entry.events : null
  }

  function readSubtitleEntry(videoId, options = {}) {
    const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    const result = bodyBucketStore.getLatest(videoId, {
      nowMs: options.nowMs,
      storage,
    })

    if (result.status === 'hit') {
      patchDiag(videoId, {
        gsc: 'hit',
        gscAttemptState: 'success',
        winningPath: result.entry.sourcePath || 'none',
      }, options.patchDiag)
      return result.entry
    }

    if (result.status === 'expired') {
      patchDiag(videoId, {
        gsc: 'expired',
        gscAttemptState: 'failed',
      }, options.patchDiag)
      return null
    }

    patchDiag(videoId, {
      gsc: 'miss',
      gscAttemptState: 'failed',
    }, options.patchDiag)
    return null
  }

  const api = {
    bumpEpoch,
    RequestContext,
    commitSubtitle,
    readSubtitle,
    readSubtitleEntry,
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api
  }

  if (root) {
    root.GlaritySubtitlePageRuntime = api
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)
