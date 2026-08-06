import type { ReadabilityRule } from '../../types.ts'

export const enPysbdSeedRules: ReadabilityRule[] = [
  {
    id: 'en.protect.abbreviation.title',
    type: 'protect',
    origin: 'mature',
    source: 'pySBD-inspired',
    languages: ['en'],
    reason: 'Protect common English title abbreviations such as Dr. and Mr.',
    weight: 100,
    pattern: /\b(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|vs|etc)\.$/i,
  },
  {
    id: 'en.protect.initialism',
    type: 'protect',
    origin: 'mature',
    source: 'pySBD-inspired',
    languages: ['en'],
    reason: 'Protect compact initialisms such as U.S. from false sentence boundaries.',
    weight: 90,
    pattern: /(?:\b[A-Z]\.){2,}$/,
  },
]
