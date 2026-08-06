import type { ReadabilityRule } from '../../types.ts'

export const koYoutubeRules: ReadabilityRule[] = [
  {
    id: 'ko.boundary.punctuation',
    type: 'boundaryBoost',
    origin: 'local',
    source: 'glarity-local',
    languages: ['ko'],
    reason: 'Korean punctuation is a strong boundary, but short news cues are merged to readable blocks.',
    weight: 70,
    pattern: /[.!?。！？]$/,
  },
]
