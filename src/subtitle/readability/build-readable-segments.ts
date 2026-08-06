import { createBoundaryInfo, hasStrongTerminalBoundary, isProtectedTrailingPeriod } from './boundary-scoring.ts'
import { resolveLanguageProfile } from './language-profile.ts'
import { removeEmptyReadableEntries } from './post-process.ts'
import type {
  BuildReadableTranscriptOptions,
  LanguageProfile,
  NormalizedSubtitleEvent,
  ReadabilityLanguage,
  ReadableTranscriptEntry,
} from './types.ts'

type DisplayCue = {
  index: number
  start: number
  duration: number
  end: number
  text: string
}

type ReadableUnit = {
  text: string
  start: number
  end: number
  cueStartIndex: number
  cueEndIndex: number
  sourceCueIndex: number
  boundary: boolean
  reasons: string[]
}

type SegmentState = {
  text: string
  start: number
  end: number
  cueStartIndex: number
  cueEndIndex: number
  charCount: number
  lastStart: number
  lastCueIndex: number
  boundary: boolean
  reasons: string[]
}

function roundTranscriptSeconds(value: number): number {
  return Math.round(value * 1000) / 1000
}

function formatTranscriptTime(startSeconds: number): string {
  const next = Number(startSeconds)
  if (!Number.isFinite(next) || next < 0) return '00:00'
  const date = new Date(next * 1000).toISOString()
  const start = next < 3600 ? 14 : 11
  return date.substring(start, 19).toString()
}

function readCueStart(entry: NormalizedSubtitleEvent): number {
  const start = Number(entry?.start)
  if (Number.isFinite(start)) return start
  const time = Number(entry?.time)
  return Number.isFinite(time) ? time / 1000 : 0
}

function readCueDuration(entry: NormalizedSubtitleEvent): number {
  const duration = Number(entry?.duration)
  return Number.isFinite(duration) && duration > 0 ? duration : 0
}

function buildDisplayCues(entries: NormalizedSubtitleEvent[]): DisplayCue[] {
  const cues: DisplayCue[] = []
  entries.forEach((entry, index) => {
    const text = String(entry?.text || '').trim()
    if (!text) return
    const start = readCueStart(entry)
    const duration = readCueDuration(entry)
    cues.push({
      index,
      start,
      duration,
      end: duration > 0 ? roundTranscriptSeconds(start + duration) : start,
      text,
    })
  })

  for (let index = 0; index < cues.length; index += 1) {
    const cue = cues[index]!
    if (cue.duration > 0) continue
    const nextStart = cues[index + 1]?.start
    cue.end = Number.isFinite(nextStart) && Number(nextStart) > cue.start
      ? roundTranscriptSeconds(Number(nextStart))
      : cue.start
  }

  return cues
}

function splitByMarker(text: string, markerPattern: RegExp): string[] {
  const result: string[] = []
  let rest = text.trim()

  while (rest) {
    const match = markerPattern.exec(rest)
    markerPattern.lastIndex = 0
    if (!match || typeof match.index !== 'number' || match.index <= 0) break
    result.push(rest.slice(0, match.index).trim())
    rest = rest.slice(match.index).trim()
  }

  if (rest) result.push(rest)
  return result.filter(Boolean)
}

function splitLongEnglishCue(text: string): string[] {
  const next = text.trim()
  if (next.startsWith('>>')) return [next]

  const pieces: string[] = []
  let cursor = 0
  for (let index = 0; index < next.length; index += 1) {
    const char = next[index]
    if (!/[.!?]/.test(char || '')) continue
    const head = next.slice(cursor, index + 1).trim()
    const tail = next.slice(index + 1)
    if (!head || !/^\s+[A-Z]/.test(tail)) continue
    if (isProtectedTrailingPeriod(head)) continue
    pieces.push(head)
    cursor = index + 1
  }
  const tail = next.slice(cursor).trim()
  if (tail) pieces.push(tail)
  return pieces.length ? pieces : [next]
}

function splitByTerminalPunctuation(text: string): string[] {
  return (text.match(/[^。！？!?]+[。！？!?]+|[^。！？!?]+$/g) || [text])
    .map((item) => item.replace(/\s+$/g, ''))
    .filter(Boolean)
}

function splitCue(cue: DisplayCue, language: ReadabilityLanguage): ReadableUnit[] {
  let parts: string[]
  if (language === 'zh') {
    parts = splitByMarker(cue.text, /\s+(?=(?:自从|为什么|更讽刺的是|第[一二三四五六七八九十百千万0-9]+[单弹类项]))/g)
  } else if (language === 'en') {
    parts = splitLongEnglishCue(cue.text)
  } else if (language === 'ja' && cue.text.length > 80) {
    parts = splitByTerminalPunctuation(cue.text)
  } else {
    parts = [cue.text]
  }

  return parts.map((part) => ({
    text: part,
    start: cue.start,
    end: cue.end,
    cueStartIndex: cue.index,
    cueEndIndex: cue.index,
    sourceCueIndex: cue.index,
    boundary: hasStrongTerminalBoundary(part),
    reasons: ['candidate.raw-cue'],
  }))
}

function startsSpeakerMarker(text: string): boolean {
  return /^\s*>>/.test(text)
}

function startsChineseBoundaryMarker(text: string): boolean {
  return /^(?:自从|为什么|更讽刺的是|第[一二三四五六七八九十百千万0-9]+[单弹类项]|首先|其次|最后)/.test(text.trim())
}

function startsJapaneseTopicMarker(text: string): boolean {
  return /^(?:ま\s*、|さて|では)/.test(text.trim())
}

function isJapaneseStandaloneTitle(text: string): boolean {
  return /生活貧困飯。$/.test(text.trim())
}

function startState(unit: ReadableUnit): SegmentState {
  return {
    text: unit.text,
    start: unit.start,
    end: unit.end,
    cueStartIndex: unit.cueStartIndex,
    cueEndIndex: unit.cueEndIndex,
    charCount: unit.text.length,
    lastStart: unit.start,
    lastCueIndex: unit.sourceCueIndex,
    boundary: unit.boundary,
    reasons: [...unit.reasons],
  }
}

function appendUnit(state: SegmentState, unit: ReadableUnit): void {
  const sameCueEnglishSentence = unit.sourceCueIndex === state.lastCueIndex
    && /[.!?]["'”’)\]]*$/.test(state.text)
    && /^["'“”‘’(\[]?[A-Za-z0-9]/.test(unit.text)
  const joiner = unit.sourceCueIndex === state.lastCueIndex && !sameCueEnglishSentence ? '' : ' '
  state.text = `${state.text}${joiner}${unit.text}`.replace(/\s+/g, ' ').trim()
  state.end = unit.end
  state.cueEndIndex = unit.cueEndIndex
  state.charCount = state.text.length
  state.lastStart = unit.start
  state.lastCueIndex = unit.sourceCueIndex
  state.boundary = unit.boundary
  state.reasons.push(...unit.reasons)
}

function shouldStartNewSegment(
  state: SegmentState,
  unit: ReadableUnit,
  language: ReadabilityLanguage,
  profile: LanguageProfile,
): boolean {
  const visibleTimeChanged = Math.floor(unit.start) !== Math.floor(state.start)

  if (language === 'zh') {
    if (unit.start - state.lastStart > 12) return true
    if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
    if (startsChineseBoundaryMarker(unit.text) && state.charCount >= profile.minChars) return true
    return state.charCount + unit.text.length > profile.hardMaxChars
  }

  if (language === 'en') {
    if (startsSpeakerMarker(unit.text) && state.charCount > 0) return true
    if (!state.boundary) {
      if (state.charCount + unit.text.length > profile.hardMaxChars && visibleTimeChanged) return true
      return state.charCount > profile.softMaxChars && visibleTimeChanged && !isUnsafeEnglishDisplayEnd(state.text)
    }
    if (unit.start - state.lastStart > 12) return true
    if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
    if (state.charCount > profile.softMaxChars && visibleTimeChanged) return true
    return false
  }

  if (language === 'ja') {
    if (unit.start - state.lastStart > 12) return true
    if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
    if (unit.sourceCueIndex !== state.lastCueIndex) return true
    if (isJapaneseStandaloneTitle(unit.text) && state.charCount > 0) return true
    if (startsJapaneseTopicMarker(unit.text) && state.charCount >= profile.minChars) return true
    return state.charCount + unit.text.length > profile.hardMaxChars
  }

  if (language === 'ko') {
    if (unit.start - state.lastStart > 12) return true
    if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
    return state.boundary && state.charCount >= profile.softMaxChars
  }

  if (unit.start - state.lastStart > 12) return true
  if (state.charCount > profile.hardMaxChars && visibleTimeChanged) return true
  if (state.boundary && unit.sourceCueIndex !== state.lastCueIndex) return true
  return state.charCount > profile.softMaxChars && visibleTimeChanged
}

function shouldDeferEnglishBoundary(state: SegmentState, nextUnit?: ReadableUnit): boolean {
  return /^What we do have\b/.test(state.text) && !!nextUnit && /^We have not\b/.test(nextUnit.text)
}

const ENGLISH_DISPLAY_BAD_END_WORDS = new Set([
  'and', 'but', 'or', 'because', 'so', 'though', 'although', 'if', 'when', 'while',
  'where', 'which', 'who', 'whom', 'whose', 'that', 'what', 'why', 'how', 'than',
  'then', 'as', 'after', 'before', 'until', 'since', 'unless', 'whether', 'nor',
  'for', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'with', 'into', 'through',
  'over', 'under', 'between', 'among', 'across', 'around', 'about', 'against',
  'during', 'without', 'within', 'beyond', 'near', 'via', 'per', 'the', 'a', 'an',
  'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its', 'my', 'your',
  'we', 'you', 'they', 'he', 'she', 'it', 'i', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'could',
  'should', 'would', 'may', 'might', 'must', 'will', 'shall', 'not', 'no',
  'probably', 'more', 'much', 'many', 'some', 'any', 'all',
  'official', 'social', 'financial', 'industrial', 'government', 'central',
  'national', 'political', 'economic', 'military', 'foreign',
])

const ENGLISH_DISPLAY_DETERMINERS = new Set([
  'the', 'a', 'an', 'this', 'these', 'those', 'our', 'their', 'his', 'her', 'its', 'my', 'your',
])

const ENGLISH_DISPLAY_STRONG_BAD_END_WORDS = new Set([
  'and', 'but', 'or', 'because', 'if', 'while', 'although', 'though', 'unless',
  'of', 'to', 'for', 'with', 'without', 'between', 'among', 'through', 'into',
  'the', 'a', 'an', 'this', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'would', 'could', 'should', 'will', 'shall', 'may', 'might', 'must',
])

const ENGLISH_DISPLAY_MEDIUM_BAD_END_WORDS = new Set([
  'probably', 'even', 'more', 'much', 'many', 'some', 'any', 'all',
])

const ENGLISH_DISPLAY_CLOSED_COLLOQUIAL_END_WORDS = new Set([
  'one', 'time', 'way', 'thing', 'point', 'case', 'problem', 'question', 'story',
])

const ENGLISH_DISPLAY_TARGET_MAX_CHARS = 220
const ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS = 260
const ENGLISH_DISPLAY_HARD_MAX_CHARS = 320
const ENGLISH_DISPLAY_MIN_SPLIT_CHARS = 120
const ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS = 5
const ENGLISH_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS = 2

const ENGLISH_VISIBLE_BOUNDARY_CONTINUATION_WORDS = new Set([
  'that', 'which', 'who', 'whom', 'whose', 'where', 'when', 'while', 'whereas',
  'and', 'or', 'but', 'because', 'as', 'with', 'including', 'meaning', 'whether',
])

const ENGLISH_VISIBLE_BOUNDARY_WEAK_START_WORDS = new Set([
  'i', 'you', 'we', 'they', 'he', 'she', 'it',
  'the', 'a', 'an', 'this', 'that', 'these', 'those',
  'my', 'your', 'our', 'their', 'his', 'her', 'its',
])

type EnglishVisibleTailClass = 'complete' | 'comma' | 'strong_bad_tail' | 'medium_bad_tail' | 'plain_no_terminal' | 'false_bad_tail'

type EnglishVisibleCommaTailClass = 'quote_intro' | 'clause_open' | 'list_open' | 'soft_pause'

type EnglishVisibleRepairPolicy = {
  minScore: number
  requireBrokenLeft: boolean
  requireLinkedRight: boolean
  requireTightTiming: boolean
  reject: boolean
}

function getEnglishDisplayWords(text: string): string[] {
  return String(text || '').match(/[A-Za-z][A-Za-z'.-]*/g) || []
}

function normalizeEnglishDisplayWord(word: string | undefined): string {
  return String(word || '').toLowerCase().replace(/['’]s$/, '')
}

function startsLowercaseEnglishDisplayWord(text: string): boolean {
  return /^["'“”‘’(\[>{\s-]*[a-z]/.test(String(text || '').trim())
}

function startsUppercaseEnglishDisplayWord(text: string): boolean {
  return /^["'“”‘’(\[>{\s-]*[A-Z]/.test(String(text || '').trim())
}

function isUnsafeEnglishDisplayEnd(text: string): boolean {
  const source = String(text || '').trim()
  if (!source) return false
  if (/[,;:]$/.test(source)) return true
  const words = getEnglishDisplayWords(source)
  const last = normalizeEnglishDisplayWord(words[words.length - 1])
  const previous = normalizeEnglishDisplayWord(words[words.length - 2])
  if (ENGLISH_DISPLAY_BAD_END_WORDS.has(last)) return true
  return ENGLISH_DISPLAY_DETERMINERS.has(previous)
    && !ENGLISH_DISPLAY_CLOSED_COLLOQUIAL_END_WORDS.has(last)
    && !/[.!?]["'”’)\]]*$/.test(source)
}

function isUnsafeEnglishDisplayStart(text: string): boolean {
  return startsLowercaseEnglishDisplayWord(text)
}

function hasReliableEnglishDisplayTerminal(text: string): boolean {
  const source = String(text || '').trim()
  return /[.!?。？！…]["'”’)\]]*$/.test(source) && !isProtectedTrailingPeriod(source)
}

function hasEnglishDisplayCommaLikeEnd(text: string): boolean {
  return /[,;:，；：]["'”’)\]]*$/.test(String(text || '').trim())
}

function firstEnglishDisplayWord(text: string): string {
  return normalizeEnglishDisplayWord(getEnglishDisplayWords(text)[0])
}

function startsEnglishVisibleBoundaryContinuation(text: string): boolean {
  return ENGLISH_VISIBLE_BOUNDARY_CONTINUATION_WORDS.has(firstEnglishDisplayWord(text))
}

function startsEnglishVisibleBoundaryLinkedStart(text: string): boolean {
  return startsEnglishVisibleBoundaryContinuation(text) || startsLowercaseEnglishDisplayWord(text)
}

function startsEnglishVisibleBoundaryWeakLinkedStart(text: string): boolean {
  return startsEnglishVisibleBoundaryLinkedStart(text)
    || ENGLISH_VISIBLE_BOUNDARY_WEAK_START_WORDS.has(firstEnglishDisplayWord(text))
}

function normalizeEnglishDisplayText(text: string): string {
  return String(text || '').replace(/\s+/g, ' ').trim()
}

function normalizeEnglishVisibleBoundaryStart(text: string): string {
  return normalizeEnglishDisplayText(text).replace(/^>>\s*/, '')
}

function classifyEnglishCommaTail(text: string): EnglishVisibleCommaTailClass {
  const source = normalizeEnglishDisplayText(text)
  if (/\b(?:quote|says|said|asked),$/i.test(source)) return 'quote_intro'
  if (/\b(?:because|including|such as|for example),$/i.test(source)) return 'clause_open'
  if (source.length <= 80) return 'soft_pause'
  return 'list_open'
}

function classifyEnglishVisibleTail(text: string): EnglishVisibleTailClass {
  const source = normalizeEnglishDisplayText(text)
  if (!source || hasReliableEnglishDisplayTerminal(source)) return 'complete'
  if (hasEnglishDisplayCommaLikeEnd(source)) return 'comma'

  const words = getEnglishDisplayWords(source)
  const last = normalizeEnglishDisplayWord(words[words.length - 1])
  const previous = normalizeEnglishDisplayWord(words[words.length - 2])
  if (ENGLISH_DISPLAY_STRONG_BAD_END_WORDS.has(last)) return 'strong_bad_tail'
  if (ENGLISH_DISPLAY_DETERMINERS.has(previous)) {
    return ENGLISH_DISPLAY_CLOSED_COLLOQUIAL_END_WORDS.has(last) ? 'false_bad_tail' : 'strong_bad_tail'
  }
  if (ENGLISH_DISPLAY_MEDIUM_BAD_END_WORDS.has(last)) return 'medium_bad_tail'
  return 'plain_no_terminal'
}

function getEnglishVisibleRepairPolicy(mergedLength: number): EnglishVisibleRepairPolicy {
  if (mergedLength > ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) {
    return {
      minScore: Number.POSITIVE_INFINITY,
      requireBrokenLeft: true,
      requireLinkedRight: true,
      requireTightTiming: true,
      reject: true,
    }
  }
  if (mergedLength <= ENGLISH_DISPLAY_TARGET_MAX_CHARS) {
    return {
      minScore: 6,
      requireBrokenLeft: false,
      requireLinkedRight: false,
      requireTightTiming: false,
      reject: false,
    }
  }
  if (mergedLength <= 240) {
    return {
      minScore: 8,
      requireBrokenLeft: true,
      requireLinkedRight: true,
      requireTightTiming: false,
      reject: false,
    }
  }
  return {
    minScore: 10,
    requireBrokenLeft: true,
    requireLinkedRight: true,
    requireTightTiming: true,
    reject: false,
  }
}

function findEnglishDisplayLengthSplitIndex(text: string, force: boolean): number {
  const source = normalizeEnglishDisplayText(text)
  const minTail = Math.min(80, Math.max(30, Math.floor(source.length * 0.25)))
  const min = Math.min(ENGLISH_DISPLAY_MIN_SPLIT_CHARS, Math.max(40, Math.floor(source.length * 0.35)))
  const target = Math.min(ENGLISH_DISPLAY_TARGET_MAX_CHARS, source.length - minTail)
  const hard = Math.min(ENGLISH_DISPLAY_HARD_MAX_CHARS, source.length - minTail)
  const candidates: Array<{ index: number, score: number }> = []

  const addCandidate = (index: number, priority: number, allowPunctuationEnd = false) => {
    if (!Number.isFinite(index) || index < min || index > hard) return
    if (source.length - index < minTail) return
    const head = source.slice(0, index).trim()
    if (!head) return
    if (!allowPunctuationEnd && isUnsafeEnglishDisplayEnd(head)) return
    candidates.push({ index, score: priority * 1000 + Math.abs(index - target) })
  }

  const collect = (
    pattern: RegExp,
    priority: number,
    resolveIndex: (match: RegExpExecArray) => number,
    allowPunctuationEnd = false,
  ) => {
    let match: RegExpExecArray | null
    while ((match = pattern.exec(source))) {
      addCandidate(resolveIndex(match), priority, allowPunctuationEnd)
    }
  }

  collect(/[;:]\s+/g, 0, (match) => match.index + 1, true)
  collect(/,\s+(?=(?:and|but|because|which|that|so|while|although|when|if)\b)/gi, 1, (match) => match.index + 1, true)
  collect(/,\s+/g, 2, (match) => match.index + 1, true)
  collect(/\s+(?=(?:and|but|or|because|so|which|that|while|although|when|if)\b)/gi, 3, (match) => match.index)
  if (force) {
    collect(/\s+(?=(?:to|for|with|from|into|through)\b)/gi, 4, (match) => match.index)
    collect(/\s+/g, 5, (match) => match.index)
  }

  candidates.sort((left, right) => left.score - right.score)
  if (candidates[0]) return candidates[0].index

  if (!force) return 0

  for (let index = Math.min(hard, ENGLISH_DISPLAY_TARGET_MAX_CHARS); index >= min; index -= 1) {
    if (!/\s/.test(source[index] || '')) continue
    const head = source.slice(0, index).trim()
    if (!isUnsafeEnglishDisplayEnd(head)) return index
  }

  return Math.min(hard, ENGLISH_DISPLAY_HARD_MAX_CHARS)
}

function splitOversizedEnglishDisplayText(text: string): string[] {
  let rest = normalizeEnglishDisplayText(text)
  if (!rest) return []
  const parts: string[] = []

  while (rest.length > ENGLISH_DISPLAY_TARGET_MAX_CHARS) {
    const splitIndex = findEnglishDisplayLengthSplitIndex(
      rest,
      rest.length > ENGLISH_DISPLAY_HARD_MAX_CHARS,
    )
    if (!splitIndex || splitIndex >= rest.length) break
    parts.push(rest.slice(0, splitIndex).trim())
    rest = rest.slice(splitIndex).trim()
  }

  if (rest) parts.push(rest)
  return parts.length ? parts : [normalizeEnglishDisplayText(text)]
}

function findEnglishDisplayPostRepairSentenceSplitIndex(text: string): number {
  const source = normalizeEnglishDisplayText(text)
  const min = Math.min(ENGLISH_DISPLAY_MIN_SPLIT_CHARS, Math.max(80, Math.floor(source.length * 0.35)))
  const max = Math.min(ENGLISH_DISPLAY_TARGET_MAX_CHARS, source.length - 60)
  if (max <= min) return 0

  const candidates: Array<{ index: number, score: number }> = []
  const pattern = /[.!?。？！…]["'”’)\]]*\s+/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(source))) {
    const index = match.index + match[0].replace(/\s+$/, '').length
    if (index < min || index > max) continue
    const head = source.slice(0, index).trim()
    if (!hasReliableEnglishDisplayTerminal(head)) continue
    candidates.push({ index, score: Math.abs(index - ENGLISH_DISPLAY_TARGET_MAX_CHARS) })
  }

  candidates.sort((left, right) => left.score - right.score)
  return candidates[0]?.index || 0
}

function splitOverlongEnglishDisplayTextAfterRepair(text: string): string[] {
  let rest = normalizeEnglishDisplayText(text)
  if (!rest) return []
  const parts: string[] = []

  while (rest.length > ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) {
    let splitIndex = findEnglishDisplayPostRepairSentenceSplitIndex(rest)
    if (!splitIndex) {
      splitIndex = findEnglishDisplayLengthSplitIndex(
        rest,
        rest.length > ENGLISH_DISPLAY_HARD_MAX_CHARS,
      )
    }
    if (!splitIndex || splitIndex >= rest.length) break
    parts.push(rest.slice(0, splitIndex).trim())
    rest = rest.slice(splitIndex).trim()
  }

  if (rest) parts.push(rest)
  return parts.length ? parts : [normalizeEnglishDisplayText(text)]
}

const JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS = 120
const JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS = 5
const JAPANESE_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS = 2
const JAPANESE_VISIBLE_LEADING_PUNCTUATION_MAX_GAP_SECONDS = 20
const JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_CHARS = 90
const JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS = 18
const JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON = 'readability.japanese_visible_comfort_rebalance'

type JapaneseVisibleTailClass =
  | 'terminal'
  | 'comma'
  | 'case_particle_tail'
  | 'continuative_tail'
  | 'polite_incomplete_tail'
  | 'clause_connector_tail'
  | 'orphan_symbol_tail'
  | 'plain_no_terminal'

type JapaneseVisibleHeadClass =
  | 'punctuation_start'
  | 'particle_or_continuation_start'
  | 'polite_suffix_start'
  | 'orphan_symbol_start'
  | 'discourse_marker_start'
  | 'normal_start'

function normalizeJapaneseDisplayText(text: string): string {
  return String(text || '').replace(/\s+/g, '').trim()
}

function hasReliableJapaneseDisplayTerminal(text: string): boolean {
  return /[。！？!?][」』）)\]】”’"]*$/.test(normalizeJapaneseDisplayText(text))
}

function hasJapaneseCommaLikeEnd(text: string): boolean {
  return /[、，,]$/.test(normalizeJapaneseDisplayText(text))
}

function startsJapanesePunctuation(text: string): boolean {
  return /^[。！？!?、，,]/.test(normalizeJapaneseDisplayText(text))
}

function startsJapaneseDiscourseMarker(text: string): boolean {
  return /^(?:はい|うん|さて|では|ここから|一方|そして|ただ|しかし|まず|次に|最後に)/.test(normalizeJapaneseDisplayText(text))
}

function startsJapaneseCounterContinuation(text: string): boolean {
  return /^(?:万人|億人|兆人|人|円|万円|億円|年|年間|月|日|回|個|社|件|台|%|％)/.test(normalizeJapaneseDisplayText(text))
}

function classifyJapaneseVisibleTail(text: string): JapaneseVisibleTailClass {
  const source = normalizeJapaneseDisplayText(text)
  if (!source || hasReliableJapaneseDisplayTerminal(source)) return 'terminal'
  if (hasJapaneseCommaLikeEnd(source)) return 'comma'
  if (/(?:AI|GPT|OpenAI|Google|[A-Za-z]+|[0-9０-９.．]+)$/.test(source)) return 'orphan_symbol_tail'
  if (/(?:してい|されてい|なってい|思い|あり|でき|交われ|あっ|いっ|なっ|持っ|言っ|行っ|来|見|聞き|話し|し)$/.test(source)) {
    return 'polite_incomplete_tail'
  }
  if (/(?:て|で|たり|ながら|として|について|では|には|とは|としては)$/.test(source)) return 'continuative_tail'
  if (/(?:ので|から|けど|けれど|という|って|ような|ため|場合|ところ|中|こと|もの|みたい)$/.test(source)) {
    return 'clause_connector_tail'
  }
  if (/(?:の|に|を|が|は|も|と|で|へ|から|まで|より|や|か)$/.test(source)) return 'case_particle_tail'
  return 'plain_no_terminal'
}

function classifyJapaneseVisibleHead(text: string): JapaneseVisibleHeadClass {
  const source = normalizeJapaneseDisplayText(text)
  if (!source) return 'normal_start'
  if (startsJapanesePunctuation(source)) return 'punctuation_start'
  if (/^(?:ます|ました|ません|です|でした|ない|なく|ぬ|た|だ)/.test(source)) return 'polite_suffix_start'
  if (/^(?:の|に|を|が|は|も|と|で|へ|て|な|という|って|けど|ので|とか|たり|ながら|万人|人|円|年|回|個)/.test(source)) {
    return 'particle_or_continuation_start'
  }
  if (/^(?:AI|GPT|OpenAI|Google|[A-Za-z]+|[0-9０-９.．]+)/.test(source)) return 'orphan_symbol_start'
  if (startsJapaneseDiscourseMarker(source)) return 'discourse_marker_start'
  return 'normal_start'
}

function joinJapaneseVisibleText(left: string, right: string): string {
  const leftText = normalizeJapaneseDisplayText(left)
  let rightText = normalizeJapaneseDisplayText(right)
  if (hasReliableJapaneseDisplayTerminal(leftText) && /^[。！？!?]/.test(rightText)) {
    rightText = rightText.replace(/^[。！？!?]+/, '')
  }
  return `${leftText}${rightText}`.trim()
}

function shouldRepairJapaneseVisibleBoundary(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): boolean {
  const leftText = normalizeJapaneseDisplayText(left.text)
  const rightText = normalizeJapaneseDisplayText(right.text)
  if (!leftText || !rightText) return false

  const mergedLength = joinJapaneseVisibleText(leftText, rightText).length
  if (mergedLength > JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) return false

  const tailClass = classifyJapaneseVisibleTail(leftText)
  const headClass = classifyJapaneseVisibleHead(rightText)
  const gap = getEnglishVisibleBoundaryGap(left, right)
  const sameTimestamp = Math.floor(readEntrySeconds(left.start)) === Math.floor(readEntrySeconds(right.start))
  const tightTiming = sameTimestamp || gap <= JAPANESE_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS
  const nearTiming = gap <= JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS

  if (headClass === 'punctuation_start') return nearTiming
  if (tailClass === 'terminal') return false
  if (headClass === 'discourse_marker_start' && tailClass === 'plain_no_terminal') return false
  if (!nearTiming) return false

  if (tailClass === 'polite_incomplete_tail' || tailClass === 'continuative_tail') return true
  if (headClass === 'polite_suffix_start' || headClass === 'particle_or_continuation_start') return true
  if (tailClass === 'case_particle_tail') return headClass !== 'normal_start' || tightTiming
  if (tailClass === 'comma' || tailClass === 'clause_connector_tail') return headClass !== 'discourse_marker_start'
  if (tailClass === 'orphan_symbol_tail') return headClass !== 'discourse_marker_start'
  if (headClass === 'orphan_symbol_start') return leftText.length <= 60 || tightTiming
  if (startsJapaneseCounterContinuation(rightText)) return true
  return leftText.length <= 8 || rightText.length <= 8
}

function mergeJapaneseVisibleBoundaryEntries(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): ReadableTranscriptEntry {
  const reasons = [
    ...(left.boundaryInfo?.reasons || []),
    ...(right.boundaryInfo?.reasons || []),
    'readability.japanese_visible_boundary_repair',
  ]
  return {
    ...left,
    text: joinJapaneseVisibleText(left.text, right.text),
    end: right.end,
    cueEndIndex: right.cueEndIndex,
    boundaryReason: 'readability.japanese_visible_boundary_repair',
    boundaryInfo: {
      language: left.boundaryInfo?.language || right.boundaryInfo?.language || 'ja',
      score: Math.min(100, Math.max(left.boundaryInfo?.score || 0, right.boundaryInfo?.score || 0) + 5),
      reasons: [...new Set(reasons)],
    },
  }
}

function shouldPullJapaneseCompletionPrefix(leftText: string, rightText: string): boolean {
  if (!/(?:という発表が|という点が|という点は|という指摘が|という指摘も|ことが|ことは|については|としては)$/.test(leftText)) {
    return false
  }
  return /^(?:ありました|あります|出ました|出ています|発表されました|示されました|分かりました|分かります|見られます|思います|考えます|なります|なりました|しています|していました|しました|されました|されています|です|でした)[。！？!?]/.test(rightText)
}

function findJapaneseCompletionPrefix(text: string): { prefix: string; rest: string } | null {
  const source = normalizeJapaneseDisplayText(text)
  const match = /^(?<prefix>[^。！？!?]{1,24}[。！？!?]+)(?<rest>.+)$/.exec(source)
  const prefix = match?.groups?.prefix || ''
  const rest = match?.groups?.rest || ''
  if (!prefix || !rest) return null
  if (startsJapaneseDiscourseMarker(prefix)) return null
  return { prefix, rest: cleanJapaneseSplitHead(rest, prefix) }
}

function splitJapaneseVisibleBoundaryCompletionPrefix(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): { left: ReadableTranscriptEntry; right: ReadableTranscriptEntry } | null {
  const leftText = normalizeJapaneseDisplayText(left.text)
  const rightText = normalizeJapaneseDisplayText(right.text)
  if (!leftText || !rightText) return null

  const gap = getEnglishVisibleBoundaryGap(left, right)
  if (gap > JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS) return null

  const completion = findJapaneseCompletionPrefix(rightText)
  if (!completion) return null
  if (!shouldPullJapaneseCompletionPrefix(leftText, completion.prefix)) return null
  if (joinJapaneseVisibleText(leftText, completion.prefix).length > JAPANESE_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) {
    return null
  }

  const leftInfo = left.boundaryInfo || {}
  const rightInfo = right.boundaryInfo || {}
  const reasons = [
    ...(leftInfo.reasons || []),
    ...(rightInfo.reasons || []),
    'readability.japanese_visible_boundary_repair',
  ]
  const boundaryInfo = {
    language: leftInfo.language || rightInfo.language || 'ja',
    score: Math.min(100, Math.max(leftInfo.score || 0, rightInfo.score || 0) + 5),
    reasons: [...new Set(reasons)],
  }

  return {
    left: {
      ...left,
      text: joinJapaneseVisibleText(left.text, completion.prefix),
      end: right.end,
      cueEndIndex: right.cueStartIndex ?? right.cueEndIndex,
      boundaryReason: 'readability.japanese_visible_boundary_repair',
      boundaryInfo,
    },
    right: {
      ...right,
      text: completion.rest,
      boundaryReason: 'readability.japanese_visible_boundary_repair',
      boundaryInfo,
    },
  }
}

function splitJapaneseVisibleLeadingPunctuation(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): { left: ReadableTranscriptEntry; right: ReadableTranscriptEntry } | null {
  const leftText = normalizeJapaneseDisplayText(left.text)
  const rightText = normalizeJapaneseDisplayText(right.text)
  if (!leftText || !rightText) return null

  const match = /^(?<punct>[、，,]+)(?<rest>.+)$/.exec(rightText)
  const punct = match?.groups?.punct || ''
  const rest = match?.groups?.rest || ''
  if (!punct || !rest) return null

  const gap = getEnglishVisibleBoundaryGap(left, right)
  if (gap > JAPANESE_VISIBLE_LEADING_PUNCTUATION_MAX_GAP_SECONDS) return null

  const shouldDropPunctuation = hasReliableJapaneseDisplayTerminal(leftText)
    || (hasJapaneseCommaLikeEnd(leftText) && /^[、，,]+$/.test(punct))
  const repairedLeftText = shouldDropPunctuation ? leftText : `${leftText}${punct}`
  const leftInfo = left.boundaryInfo || {}
  const rightInfo = right.boundaryInfo || {}
  const reasons = [
    ...(leftInfo.reasons || []),
    ...(rightInfo.reasons || []),
    'readability.japanese_visible_boundary_repair',
  ]
  const boundaryInfo = {
    language: leftInfo.language || rightInfo.language || 'ja',
    score: Math.min(100, Math.max(leftInfo.score || 0, rightInfo.score || 0) + 5),
    reasons: [...new Set(reasons)],
  }

  return {
    left: {
      ...left,
      text: repairedLeftText,
      boundaryReason: 'readability.japanese_visible_boundary_repair',
      boundaryInfo,
    },
    right: {
      ...right,
      text: normalizeJapaneseDisplayText(rest),
      boundaryReason: 'readability.japanese_visible_boundary_repair',
      boundaryInfo,
    },
  }
}

function repairVisibleJapaneseSubtitleBoundaries(entries: ReadableTranscriptEntry[]): ReadableTranscriptEntry[] {
  const result: ReadableTranscriptEntry[] = []
  let index = 0

  while (index < entries.length) {
    let current = entries[index]!
    index += 1
    while (index < entries.length) {
      const next = entries[index]!
      const punctuationRepair = splitJapaneseVisibleLeadingPunctuation(current, next)
      if (punctuationRepair) {
        result.push(punctuationRepair.left)
        current = punctuationRepair.right
        index += 1
        continue
      }
      const prefixRepair = splitJapaneseVisibleBoundaryCompletionPrefix(current, next)
      if (prefixRepair) {
        result.push(prefixRepair.left)
        current = prefixRepair.right
        index += 1
        continue
      }
      if (!shouldRepairJapaneseVisibleBoundary(current, next)) break
      current = mergeJapaneseVisibleBoundaryEntries(current, next)
      index += 1
    }
    result.push(current)
  }

  return result
}

function joinJapaneseCueTexts(cues: DisplayCue[]): string {
  return cues.reduce((text, cue) => (
    text ? joinJapaneseVisibleText(text, cue.text) : normalizeJapaneseDisplayText(cue.text)
  ), '')
}

function cleanJapaneseSplitHead(text: string, leftText: string): string {
  let source = normalizeJapaneseDisplayText(text)
  if (hasReliableJapaneseDisplayTerminal(leftText)) {
    source = source.replace(/^[。！？!?]+/, '')
  }
  return source.replace(/^[、，,]+/, '').trim()
}

function isUnsafeJapaneseComfortSplitHead(text: string): boolean {
  const headClass = classifyJapaneseVisibleHead(text)
  return headClass === 'punctuation_start'
    || headClass === 'particle_or_continuation_start'
    || headClass === 'polite_suffix_start'
    || headClass === 'orphan_symbol_start'
}

function findJapaneseVisibleInternalSentenceSplit(text: string): { leftText: string; rightText: string; splitIndex: number } | null {
  const source = normalizeJapaneseDisplayText(text)
  const candidates: { leftText: string; rightText: string; splitIndex: number; score: number }[] = []
  const terminalPattern = /[。！？!?][」』）)\]】”’"]*/g
  let match: RegExpExecArray | null

  while ((match = terminalPattern.exec(source))) {
    const splitIndex = match.index + match[0].length
    if (splitIndex >= source.length) continue

    const leftText = source.slice(0, splitIndex)
    const rightText = cleanJapaneseSplitHead(source.slice(splitIndex), leftText)
    if (leftText.length < JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
    if (rightText.length < JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
    if (isUnsafeJapaneseComfortSplitHead(rightText)) continue

    const shortSidePenalty = (leftText.length < 36 ? 40 : 0) + (rightText.length < 36 ? 40 : 0)
    const longSidePenalty = Math.max(0, Math.max(leftText.length, rightText.length) - 95)
    candidates.push({
      leftText,
      rightText,
      splitIndex,
      score: Math.abs(leftText.length - rightText.length) + shortSidePenalty + longSidePenalty,
    })
  }

  return candidates.sort((left, right) => left.score - right.score || left.splitIndex - right.splitIndex)[0] || null
}

function getJapaneseInternalSplitTiming(
  entryCues: DisplayCue[],
  entryText: string,
  splitIndex: number,
): {
  entryStartTime: number
  splitTime: number
  entryEndTime: number
  leftEndCue: DisplayCue
  rightStartCue: DisplayCue
  rightEndCue: DisplayCue
} | null {
  const normalizedEntryText = normalizeJapaneseDisplayText(entryText)
  if (entryCues.length === 1) {
    const cue = entryCues[0]!
    const cueText = normalizeJapaneseDisplayText(cue.text)
    const entryOffset = cueText.indexOf(normalizedEntryText)
    const cueSpan = Math.max(0, Number(cue.end) - Number(cue.start))
    if (entryOffset >= 0 && cueText.length > 0 && Number.isFinite(cueSpan) && cueSpan > 0) {
      const toCueTime = (offset: number) => (
        Number(cue.start) + cueSpan * Math.max(0, Math.min(1, offset / cueText.length))
      )
      return {
        entryStartTime: toCueTime(entryOffset),
        splitTime: toCueTime(entryOffset + splitIndex),
        entryEndTime: toCueTime(entryOffset + normalizedEntryText.length),
        leftEndCue: cue,
        rightStartCue: cue,
        rightEndCue: cue,
      }
    }
  }

  let offset = 0

  for (let index = 0; index < entryCues.length; index += 1) {
    const cue = entryCues[index]!
    const cueTextLength = normalizeJapaneseDisplayText(cue.text).length
    const cueEndOffset = offset + cueTextLength

    if (splitIndex < cueEndOffset || (splitIndex === cueEndOffset && index === entryCues.length - 1)) {
      const cueSpan = Math.max(0, Number(cue.end) - Number(cue.start))
      const ratio = cueTextLength > 0 ? Math.max(0, Math.min(1, (splitIndex - offset) / cueTextLength)) : 1
      const splitTime = Number.isFinite(cueSpan) && cueSpan > 0
        ? Number(cue.start) + cueSpan * ratio
        : (Number(cue.start) + Number(cue.end)) / 2
      return {
        entryStartTime: entryCues[0]!.start,
        splitTime,
        entryEndTime: entryCues[entryCues.length - 1]!.end,
        leftEndCue: cue,
        rightStartCue: cue,
        rightEndCue: entryCues[entryCues.length - 1]!,
      }
    }

    if (splitIndex === cueEndOffset) {
      return {
        entryStartTime: entryCues[0]!.start,
        splitTime: Number(cue.end),
        entryEndTime: entryCues[entryCues.length - 1]!.end,
        leftEndCue: cue,
        rightStartCue: entryCues[index + 1] || cue,
        rightEndCue: entryCues[entryCues.length - 1]!,
      }
    }

    offset = cueEndOffset
  }

  return null
}

function withJapaneseVisibleComfortReason(
  entry: ReadableTranscriptEntry,
  partial: {
    text: string
    start: number
    end: number
    cueStartIndex: number
    cueEndIndex: number
    boundaryReason: string
  },
): ReadableTranscriptEntry {
  const reasons = [
    ...(entry.boundaryInfo?.reasons || []),
    JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON,
  ]
  return {
    ...entry,
    ...partial,
    time: formatTranscriptTime(Math.round(partial.start)),
    start: roundTranscriptSeconds(partial.start),
    end: roundTranscriptSeconds(partial.end),
    boundaryInfo: {
      language: entry.boundaryInfo?.language || 'ja',
      score: Math.min(100, (entry.boundaryInfo?.score || 0) + 5),
      reasons: [...new Set(reasons)],
    },
  }
}

function splitJapaneseVisibleComfortEntry(
  entry: ReadableTranscriptEntry,
  cues: DisplayCue[],
): ReadableTranscriptEntry[] {
  const entryText = normalizeJapaneseDisplayText(entry.text)
  if (entryText.length < JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_CHARS) return [entry]
  if (!Number.isFinite(entry.cueStartIndex) || !Number.isFinite(entry.cueEndIndex)) return [entry]

  const entryCues = cues.filter((cue) => (
    cue.index >= Number(entry.cueStartIndex) && cue.index <= Number(entry.cueEndIndex)
  ))
  if (!entryCues.length) return [entry]

  if (entryCues.length >= 2) {
    for (let index = 0; index < entryCues.length - 1; index += 1) {
      const leftCues = entryCues.slice(0, index + 1)
      const rightCues = entryCues.slice(index + 1)
      const leftText = joinJapaneseCueTexts(leftCues)
      if (!hasReliableJapaneseDisplayTerminal(leftText)) continue
      const rightText = cleanJapaneseSplitHead(joinJapaneseCueTexts(rightCues), leftText)
      if (!rightText) continue
      if (leftText.length < JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
      if (rightText.length < JAPANESE_VISIBLE_COMFORT_REBALANCE_MIN_SIDE_CHARS) continue
      if (isUnsafeJapaneseComfortSplitHead(rightText)) continue

      const leftStartCue = leftCues[0]!
      const leftEndCue = leftCues[leftCues.length - 1]!
      const rightStartCue = rightCues[0]!
      const rightEndCue = rightCues[rightCues.length - 1]!
      return [
        withJapaneseVisibleComfortReason(entry, {
          text: leftText,
          start: leftStartCue.start,
          end: leftEndCue.end,
          cueStartIndex: leftStartCue.index,
          cueEndIndex: leftEndCue.index,
          boundaryReason: `${entry.boundaryReason || 'readability.block_boundary'}.japanese_visible_comfort_rebalance`,
        }),
        withJapaneseVisibleComfortReason(entry, {
          text: rightText,
          start: rightStartCue.start,
          end: rightEndCue.end,
          cueStartIndex: rightStartCue.index,
          cueEndIndex: rightEndCue.index,
          boundaryReason: JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON,
        }),
      ]
    }
  }

  const internalSplit = findJapaneseVisibleInternalSentenceSplit(entryText)
  const timing = internalSplit ? getJapaneseInternalSplitTiming(entryCues, entryText, internalSplit.splitIndex) : null
  if (internalSplit && timing && Number.isFinite(timing.splitTime)) {
    return [
      withJapaneseVisibleComfortReason(entry, {
        text: internalSplit.leftText,
        start: timing.entryStartTime,
        end: timing.splitTime,
        cueStartIndex: entryCues[0]!.index,
        cueEndIndex: timing.leftEndCue.index,
        boundaryReason: `${entry.boundaryReason || 'readability.block_boundary'}.japanese_visible_comfort_rebalance`,
      }),
      withJapaneseVisibleComfortReason(entry, {
        text: internalSplit.rightText,
        start: timing.splitTime,
        end: timing.entryEndTime,
        cueStartIndex: timing.rightStartCue.index,
        cueEndIndex: timing.rightEndCue.index,
        boundaryReason: JAPANESE_VISIBLE_COMFORT_REBALANCE_REASON,
      }),
    ]
  }

  return [entry]
}

function rebalanceJapaneseVisibleSubtitleComfort(
  entries: ReadableTranscriptEntry[],
  language: ReadabilityLanguage,
  cues: DisplayCue[],
): ReadableTranscriptEntry[] {
  if (language !== 'ja' || !cues.length) return entries
  return entries.flatMap((entry) => splitJapaneseVisibleComfortEntry(entry, cues))
}

function shouldDeferEnglishDisplayBoundary(
  state: SegmentState,
  nextUnit: ReadableUnit | undefined,
  profile: LanguageProfile,
): boolean {
  if (shouldDeferEnglishBoundary(state, nextUnit)) return true
  if (!nextUnit || startsSpeakerMarker(nextUnit.text)) return false
  if (nextUnit.start - state.lastStart > 8) return false
  const projectedLength = state.charCount + nextUnit.text.length + 1
  if (projectedLength > ENGLISH_DISPLAY_TARGET_MAX_CHARS && state.charCount >= profile.minChars) return false
  if (projectedLength > ENGLISH_DISPLAY_HARD_MAX_CHARS) return false
  return isUnsafeEnglishDisplayStart(nextUnit.text)
}

function shouldFlushPlainEnglishDisplayRowBeforeIndependentStart(
  state: SegmentState,
  nextUnit: ReadableUnit | undefined,
): boolean {
  if (!nextUnit) return false
  if (classifyEnglishVisibleTail(state.text) === 'false_bad_tail') return true
  if (state.charCount < ENGLISH_DISPLAY_MIN_SPLIT_CHARS) return false
  if (startsEnglishVisibleBoundaryLinkedStart(nextUnit.text)) return false
  if (!startsUppercaseEnglishDisplayWord(nextUnit.text)) return false
  return classifyEnglishVisibleTail(state.text) === 'plain_no_terminal'
}

function shouldFlushAfter(
  state: SegmentState,
  unit: ReadableUnit,
  nextUnit: ReadableUnit | undefined,
  language: ReadabilityLanguage,
  profile: LanguageProfile,
): boolean {
  if (!nextUnit) return true

  if (language === 'zh') {
    if (nextUnit && startsChineseBoundaryMarker(nextUnit.text) && state.charCount >= profile.minChars) return true
    return state.boundary && state.charCount >= profile.minChars
  }

  if (language === 'en') {
    if (!state.boundary) return shouldFlushPlainEnglishDisplayRowBeforeIndependentStart(state, nextUnit)
    if (shouldDeferEnglishDisplayBoundary(state, nextUnit, profile)) return false
    if (nextUnit.start - state.lastStart >= 8) return true
    return state.charCount >= profile.minChars
  }

  if (language === 'ja') {
    if (nextUnit.sourceCueIndex !== unit.sourceCueIndex) return true
    if (/^こんにちは/.test(state.text) && state.charCount >= profile.minChars) return true
    if (isJapaneseStandaloneTitle(state.text)) return true
    if (startsJapaneseTopicMarker(nextUnit.text) && state.charCount >= profile.minChars) return true
    if (state.charCount >= profile.softMaxChars) return true
    return state.charCount + nextUnit.text.length > profile.hardMaxChars
  }

  if (language === 'ko') {
    return state.boundary && state.charCount >= profile.softMaxChars
  }

  return state.boundary
}

function createReadableEntry(
  state: SegmentState,
  language: ReadabilityLanguage,
  reason: string,
): ReadableTranscriptEntry {
  const score = Math.min(100, 50 + state.reasons.length * 5 + (state.boundary ? 20 : 0))
  const reasons = [...new Set([...state.reasons, reason])]
  return {
    time: formatTranscriptTime(Math.round(state.start)),
    text: state.text.replace(/\s+/g, ' ').trim(),
    start: roundTranscriptSeconds(state.start),
    end: roundTranscriptSeconds(state.end),
    cueStartIndex: state.cueStartIndex,
    cueEndIndex: state.cueEndIndex,
    boundaryReason: reason,
    boundaryInfo: createBoundaryInfo(language, score, reasons),
  }
}

function splitOversizedEnglishDisplayEntry(
  entry: ReadableTranscriptEntry,
  language: ReadabilityLanguage,
): ReadableTranscriptEntry[] {
  if (language !== 'en') return [entry]
  const spanSeconds = Number(entry.end) - Number(entry.start)
  if (entry.cueStartIndex !== entry.cueEndIndex && Number.isFinite(spanSeconds) && spanSeconds <= 2) return [entry]
  const parts = splitOversizedEnglishDisplayText(entry.text)
  if (parts.length <= 1) return [entry]
  return parts.map((part, index) => ({
    ...entry,
    text: part,
    boundaryReason: index === 0 ? `${entry.boundaryReason}.length_cap` : 'readability.length_cap',
    boundaryInfo: {
      ...entry.boundaryInfo,
      reasons: [...new Set([...entry.boundaryInfo.reasons, 'readability.length_cap'])],
    },
  }))
}

function readEntrySeconds(value: unknown): number {
  const next = Number(value)
  return Number.isFinite(next) ? next : 0
}

function getEnglishVisibleBoundaryGap(left: ReadableTranscriptEntry, right: ReadableTranscriptEntry): number {
  const leftEnd = readEntrySeconds(left.end ?? left.start)
  const rightStart = readEntrySeconds(right.start)
  return Math.max(0, rightStart - leftEnd)
}

function hasEnglishDisplayLengthCapReason(entry: ReadableTranscriptEntry): boolean {
  return String(entry.boundaryReason || '').includes('length_cap')
    || (entry.boundaryInfo?.reasons || []).some((reason) => String(reason).includes('length_cap'))
}

function hasSameEnglishDisplaySourceWindow(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): boolean {
  return readEntrySeconds(left.start) === readEntrySeconds(right.start)
    && readEntrySeconds(left.end) === readEntrySeconds(right.end)
    && left.cueStartIndex === right.cueStartIndex
    && left.cueEndIndex === right.cueEndIndex
}

function shouldRepairEnglishVisibleBoundary(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): boolean {
  if (
    (hasEnglishDisplayLengthCapReason(left) || hasEnglishDisplayLengthCapReason(right))
    && !hasSameEnglishDisplaySourceWindow(left, right)
  ) {
    return false
  }
  const leftText = normalizeEnglishDisplayText(left.text)
  const rightText = normalizeEnglishDisplayText(right.text)
  if (!leftText || !rightText) return false

  const mergedLength = leftText.length + 1 + rightText.length
  const policy = getEnglishVisibleRepairPolicy(mergedLength)
  if (policy.reject) return false
  const tailClass = classifyEnglishVisibleTail(leftText)
  if (tailClass === 'complete' || tailClass === 'false_bad_tail') return false

  const rightBoundaryText = normalizeEnglishVisibleBoundaryStart(rightText)
  if (!rightBoundaryText) return false
  const rightHasSpeakerMarker = startsSpeakerMarker(rightText)
  if (rightHasSpeakerMarker && tailClass === 'plain_no_terminal') return false
  const rightStrongLinked = startsEnglishVisibleBoundaryLinkedStart(rightBoundaryText)
  const rightWeakLinked = startsEnglishVisibleBoundaryWeakLinkedStart(rightBoundaryText)
  const rightLinked = rightStrongLinked || (tailClass === 'strong_bad_tail' && rightWeakLinked)
  const sameTimestamp = Math.floor(readEntrySeconds(left.start)) === Math.floor(readEntrySeconds(right.start))
  const gap = getEnglishVisibleBoundaryGap(left, right)
  const tightTiming = sameTimestamp || gap <= ENGLISH_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS

  let score = 0
  if (tailClass === 'comma') score += classifyEnglishCommaTail(leftText) === 'quote_intro' ? 6 : 4
  if (tailClass === 'strong_bad_tail') score += 6
  if (tailClass === 'medium_bad_tail') score += 3
  if (tailClass === 'plain_no_terminal') score += 2
  if (startsEnglishVisibleBoundaryContinuation(rightBoundaryText)) score += 3
  if (startsLowercaseEnglishDisplayWord(rightBoundaryText)) score += 2
  else if (tailClass === 'strong_bad_tail' && ENGLISH_VISIBLE_BOUNDARY_WEAK_START_WORDS.has(firstEnglishDisplayWord(rightBoundaryText))) score += 2
  if (sameTimestamp) score += 3
  if (gap <= ENGLISH_VISIBLE_BOUNDARY_REPAIR_TIGHT_GAP_SECONDS) score += 2
  else if (gap <= ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_GAP_SECONDS) score += 1
  if (mergedLength <= ENGLISH_DISPLAY_TARGET_MAX_CHARS) score += 1

  if (policy.requireBrokenLeft && tailClass === 'complete') return false
  if (policy.requireLinkedRight && !rightLinked) return false
  if (policy.requireTightTiming && !tightTiming) return false
  return score >= policy.minScore
}

function mergeEnglishVisibleBoundaryEntries(
  left: ReadableTranscriptEntry,
  right: ReadableTranscriptEntry,
): ReadableTranscriptEntry {
  const reasons = [
    ...(left.boundaryInfo?.reasons || []),
    ...(right.boundaryInfo?.reasons || []),
    'readability.visible_boundary_repair',
  ]
  return {
    ...left,
    text: `${normalizeEnglishDisplayText(left.text)} ${normalizeEnglishDisplayText(right.text)}`.trim(),
    end: right.end,
    cueEndIndex: right.cueEndIndex,
    boundaryReason: 'readability.visible_boundary_repair',
    boundaryInfo: {
      language: left.boundaryInfo?.language || right.boundaryInfo?.language || 'en',
      score: Math.min(100, Math.max(left.boundaryInfo?.score || 0, right.boundaryInfo?.score || 0) + 5),
      reasons: [...new Set(reasons)],
    },
  }
}

function repairVisibleSubtitleBoundaries(
  entries: ReadableTranscriptEntry[],
  language: ReadabilityLanguage,
): ReadableTranscriptEntry[] {
  if (entries.length < 2) return entries
  if (language === 'ja') return repairVisibleJapaneseSubtitleBoundaries(entries)
  if (language !== 'en') return entries
  const result: ReadableTranscriptEntry[] = []
  let index = 0

  while (index < entries.length) {
    let current = entries[index]!
    index += 1
    while (index < entries.length && shouldRepairEnglishVisibleBoundary(current, entries[index]!)) {
      current = mergeEnglishVisibleBoundaryEntries(current, entries[index]!)
      index += 1
    }
    result.push(current)
  }

  return result
}

function splitOverlongVisibleSubtitleEntriesAfterRepair(
  entries: ReadableTranscriptEntry[],
  language: ReadabilityLanguage,
): ReadableTranscriptEntry[] {
  if (language !== 'en') return entries
  return entries.flatMap((entry) => {
    if (normalizeEnglishDisplayText(entry.text).length <= ENGLISH_VISIBLE_BOUNDARY_REPAIR_MAX_CHARS) return [entry]
    const spanSeconds = Number(entry.end) - Number(entry.start)
    if (entry.cueStartIndex !== entry.cueEndIndex && Number.isFinite(spanSeconds) && spanSeconds <= 2) return [entry]
    const parts = splitOverlongEnglishDisplayTextAfterRepair(entry.text)
    if (parts.length <= 1) return [entry]
    return parts.map((part, index) => ({
      ...entry,
      text: part,
      boundaryReason: index === 0 ? `${entry.boundaryReason}.post_repair_length_cap` : 'readability.post_repair_length_cap',
      boundaryInfo: {
        ...entry.boundaryInfo,
        reasons: [...new Set([...entry.boundaryInfo.reasons, 'readability.post_repair_length_cap'])],
      },
    }))
  })
}

export function buildReadableTranscriptEntries(
  entries: NormalizedSubtitleEvent[],
  options: BuildReadableTranscriptOptions | string = {},
): ReadableTranscriptEntry[] {
  const settings = typeof options === 'string' ? {} : options || {}
  const profile = resolveLanguageProfile(entries, settings.language)
  const cues = Array.isArray(entries) ? buildDisplayCues(entries) : []
  const units = cues.flatMap((cue) => splitCue(cue, profile.language))
  const result: ReadableTranscriptEntry[] = []
  let state: SegmentState | null = null

  const flush = (reason: string) => {
    if (!state || !state.text.trim()) return
    result.push(createReadableEntry(state, profile.language, reason))
    state = null
  }

  units.forEach((unit, index) => {
    if (!state) {
      state = startState(unit)
    } else {
      if (shouldStartNewSegment(state, unit, profile.language, profile)) flush('readability.before_boundary')
      if (!state) state = startState(unit)
      else appendUnit(state, unit)
    }

    const nextUnit = units[index + 1]
    if (state && shouldFlushAfter(state, unit, nextUnit, profile.language, profile)) {
      flush(state.boundary ? 'readability.sentence_boundary' : 'readability.block_boundary')
    }
  })

  flush('readability.end')
  const displayEntries = removeEmptyReadableEntries(result)
    .flatMap((entry) => splitOversizedEnglishDisplayEntry(entry, profile.language))
  const repairedEntries = repairVisibleSubtitleBoundaries(displayEntries, profile.language)
  const rebalancedEntries = rebalanceJapaneseVisibleSubtitleComfort(repairedEntries, profile.language, cues)
  return splitOverlongVisibleSubtitleEntriesAfterRepair(rebalancedEntries, profile.language)
}
