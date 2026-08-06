import type { ChunkedTranscriptEntry, NormalizedSubtitleEvent } from '../content-service.ts'

export type { ChunkedTranscriptEntry, NormalizedSubtitleEvent }

export type ReadabilityLanguage = 'zh' | 'en' | 'ja' | 'ko' | 'generic'

export type RuleOrigin = 'common' | 'mature' | 'local'
export type RuleSource = 'pySBD-inspired' | 'pragmatic-inspired' | 'glarity-local'
export type RuleType = 'protect' | 'boundaryBoost' | 'boundaryPenalty' | 'qualityTag'

export type ReadabilityRule = {
  id: string
  type: RuleType
  origin: RuleOrigin
  source: RuleSource
  languages: ReadabilityLanguage[]
  reason: string
  weight: number
  pattern?: RegExp
}

export type BoundaryInfo = {
  score: number
  reasons: string[]
  language: ReadabilityLanguage
}

export type ReadableTranscriptEntry = ChunkedTranscriptEntry & {
  boundaryInfo: BoundaryInfo
}

export type BuildReadableTranscriptOptions = {
  language?: string
  sampleId?: string
}

export type LanguageProfile = {
  language: ReadabilityLanguage
  minChars: number
  softMaxChars: number
  hardMaxChars: number
  rules: ReadabilityRule[]
}
