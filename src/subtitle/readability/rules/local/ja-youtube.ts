import type { ReadabilityRule } from '../../types.ts'

export const jaYoutubeRules: ReadabilityRule[] = [
  {
    id: 'ja.boundary.punctuation',
    type: 'boundaryBoost',
    origin: 'local',
    source: 'glarity-local',
    languages: ['ja'],
    reason: 'Japanese punctuation provides strong candidate boundaries, then readability grouping decides final segments.',
    weight: 70,
    pattern: /[。！？?]$/,
  },
]
