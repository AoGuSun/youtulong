import type { ReadabilityRule } from '../../types.ts'

export const enPragmaticSeedRules: ReadabilityRule[] = [
  {
    id: 'en.boundary.terminal-punctuation',
    type: 'boundaryBoost',
    origin: 'mature',
    source: 'pragmatic-inspired',
    languages: ['en'],
    reason: 'Use terminal punctuation as a candidate boundary after protection rules.',
    weight: 70,
    pattern: /[.!?]$/,
  },
]
