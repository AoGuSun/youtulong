import type { ReadabilityRule } from '../types.ts'

export const commonRules: ReadabilityRule[] = [
  {
    id: 'common.protect.url',
    type: 'protect',
    origin: 'common',
    source: 'glarity-local',
    languages: ['zh', 'en', 'ja', 'ko', 'generic'],
    reason: 'Avoid splitting inside URLs and host names.',
    weight: 100,
    pattern: /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.[a-z]{2,}\b/i,
  },
  {
    id: 'common.protect.number',
    type: 'protect',
    origin: 'common',
    source: 'glarity-local',
    languages: ['zh', 'en', 'ja', 'ko', 'generic'],
    reason: 'Avoid splitting decimals, versions, and ratio-like numeric tokens.',
    weight: 90,
    pattern: /\b\d+(?:[./:]\d+)+\b/,
  },
  {
    id: 'common.boundary.speaker',
    type: 'boundaryBoost',
    origin: 'common',
    source: 'glarity-local',
    languages: ['zh', 'en', 'ja', 'ko', 'generic'],
    reason: 'Speaker markers often begin a new readable subtitle block.',
    weight: 60,
    pattern: /^\s*>>/,
  },
]
